/**
 * ========================================
 * Users Management Page Script
 * ========================================
 */

let allUsers = [];
let filteredUsers = [];
let editingUserId = null;

document.addEventListener('DOMContentLoaded', async function() {
    // التحقق من تسجيل الدخول والصلاحيات
    if (!auth.requireAuth()) return;
    
    const user = auth.getCurrentUser();
    
    // التحقق من صلاحية Admin
    if (!auth.isAdmin()) {
        showToast('ليس لديك صلاحية للوصول لهذه الصفحة', 'error');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 2000);
        return;
    }
    
    // تحديث معلومات المستخدم
    updateUserInfo(user);
    
    // تحميل البيانات
    await loadUsers();
    
    // إعداد Event Listeners
    setupEventListeners();
});

/**
 * تحديث معلومات المستخدم
 */
function updateUserInfo(user) {
    document.getElementById('userName').textContent = user.name || 'المستخدم';
    document.getElementById('userRole').textContent = getRoleText(user.role);
    document.getElementById('userInitial').textContent = (user.name || 'U').charAt(0).toUpperCase();
}

/**
 * تحميل الموظفين
 */
async function loadUsers() {
    try {
        showLoading();
        
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.USERS}`);
        allUsers = Array.isArray(response.data) ? response.data : [];
        filteredUsers = [...allUsers];
        
        displayUsers();
        
    } catch (error) {
        console.error('Error loading users:', error);
        showToast('حدث خطأ أثناء تحميل الموظفين', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * عرض الموظفين
 */
function displayUsers() {
    const container = document.getElementById('usersList');
    const loadingState = document.getElementById('loadingState');
    const emptyState = document.getElementById('emptyState');
    
    loadingState.classList.add('d-none');
    
    if (filteredUsers.length === 0) {
        container.innerHTML = '';
        emptyState.classList.remove('d-none');
        return;
    }
    
    emptyState.classList.add('d-none');
    
    let html = '';
    
    filteredUsers.forEach(user => {
        const roleColor = getRoleColor(user.role);
        const roleIcon = getRoleIcon(user.role);
        
        html += `
            <div class="col-12 col-md-6 col-lg-4">
                <div class="card h-100 hover-shadow">
                    <div class="card-body">
                        <div class="d-flex align-items-start justify-content-between mb-3">
                            <div class="d-flex align-items-center gap-3">
                                <div class="bg-${roleColor} text-white rounded-circle d-flex align-items-center justify-content-center" style="width: 50px; height: 50px;">
                                    <i class="fas ${roleIcon} fa-lg"></i>
                                </div>
                                <div>
                                    <h6 class="mb-0">${escapeHtml(user.name)}</h6>
                                    <small class="text-muted">${escapeHtml(user.email)}</small>
                                </div>
                            </div>
                        </div>
                        
                        <div class="mb-3">
                            <span class="badge bg-${roleColor}">
                                <i class="fas ${roleIcon} me-1"></i>
                                ${getRoleText(user.role)}
                            </span>
                        </div>
                        
                        <div class="d-flex gap-2">
                            <button class="btn btn-sm btn-outline-primary flex-fill edit-user-btn" data-user-id="${user._id || user.id}">
                                <i class="fas fa-edit me-1"></i>
                                تعديل
                            </button>
                            <button class="btn btn-sm btn-outline-danger delete-user-btn" data-user-id="${user._id || user.id}">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
    
    // إضافة Event Listeners
    document.querySelectorAll('.edit-user-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const userId = this.getAttribute('data-user-id');
            editUser(userId);
        });
    });
    
    document.querySelectorAll('.delete-user-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const userId = this.getAttribute('data-user-id');
            deleteUser(userId);
        });
    });
}

/**
 * الحصول على لون الدور
 */
function getRoleColor(role) {
    const colors = {
        [USER_ROLES.ADMIN]: 'danger',
        [USER_ROLES.USER]: 'primary',
        [USER_ROLES.VIEWER]: 'warning'
    };
    return colors[role] || 'secondary';
}

/**
 * الحصول على أيقونة الدور
 */
function getRoleIcon(role) {
    const icons = {
        [USER_ROLES.ADMIN]: 'fa-user-shield',
        [USER_ROLES.USER]: 'fa-user',
        [USER_ROLES.VIEWER]: 'fa-eye'
    };
    return icons[role] || 'fa-user';
}

/**
 * تطبيق الفلاتر
 */
function applyFilters() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const roleFilter = document.getElementById('roleFilter').value;
    
    filteredUsers = allUsers.filter(user => {
        // Search
        if (searchTerm) {
            const searchFields = [
                user.name,
                user.email
            ].join(' ').toLowerCase();
            
            if (!searchFields.includes(searchTerm)) {
                return false;
            }
        }
        
        // Role
        if (roleFilter && user.role !== roleFilter) {
            return false;
        }
        
        return true;
    });
    
    displayUsers();
}

/**
 * مسح الفلاتر
 */
function clearFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('roleFilter').value = '';
    applyFilters();
}

/**
 * فتح Modal لإضافة موظف
 */
function openAddUserModal() {
    editingUserId = null;
    
    document.getElementById('userModalTitle').innerHTML = `
        <i class="fas fa-user-plus text-primary me-2"></i>
        إضافة موظف جديد
    `;
    
    document.getElementById('userForm').reset();
    document.getElementById('userId').value = '';
    document.getElementById('userPassword').required = true;
    document.getElementById('passwordRequired').style.display = 'inline';
    
    const modal = new bootstrap.Modal(document.getElementById('userModal'));
    modal.show();
}

/**
 * تعديل موظف
 */
function editUser(userId) {
    const user = allUsers.find(u => (u._id || u.id) === userId);
    if (!user) return;
    
    editingUserId = userId;
    
    document.getElementById('userModalTitle').innerHTML = `
        <i class="fas fa-user-edit text-primary me-2"></i>
        تعديل بيانات الموظف
    `;
    
    document.getElementById('userId').value = userId;
    document.getElementById('userNameInput').value = user.name;
    document.getElementById('userEmail').value = user.email;
    document.getElementById('userRoleSelect').value = user.role;
    document.getElementById('userPassword').value = '';
    document.getElementById('userPassword').required = false;
    document.getElementById('passwordRequired').style.display = 'none';
    
    const modal = new bootstrap.Modal(document.getElementById('userModal'));
    modal.show();
}

/**
 * حفظ الموظف
 */
async function saveUser() {
    const name = document.getElementById('userNameInput').value.trim();
    const email = document.getElementById('userEmail').value.trim();
    const password = document.getElementById('userPassword').value;
    const role = document.getElementById('userRoleSelect').value;
    
    // Validation
    if (!name || !email || !role) {
        showToast('يرجى ملء جميع الحقول المطلوبة', 'warning');
        return;
    }
    
    if (!isValidEmail(email)) {
        showToast('يرجى إدخال بريد إلكتروني صحيح', 'warning');
        return;
    }
    
    if (!editingUserId && !password) {
        showToast('كلمة المرور مطلوبة', 'warning');
        return;
    }
    
    if (password && password.length < 6) {
        showToast('كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'warning');
        return;
    }
    
    try {
        showLoading();
        
        const data = {
            name,
            email,
            role
        };
        
        if (password) {
            data.password = password;
        }
        
        if (editingUserId) {
            // تعديل
            await axios.put(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.USER_BY_ID(editingUserId)}`, data);
            showToast(MESSAGES.SUCCESS.USER_UPDATED, 'success');
        } else {
            // إضافة
            await axios.post(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.USERS}`, data);
            showToast(MESSAGES.SUCCESS.USER_CREATED, 'success');
        }
        
        // إعادة تحميل البيانات
        await loadUsers();
        
        // إغلاق Modal
        bootstrap.Modal.getInstance(document.getElementById('userModal')).hide();
        
    } catch (error) {
        console.error('Error saving user:', error);
        
        let errorMsg = 'حدث خطأ أثناء حفظ البيانات';
        if (error.response && error.response.data && error.response.data.message) {
            errorMsg = error.response.data.message;
        }
        
        showToast(errorMsg, 'error');
    } finally {
        hideLoading();
    }
}

/**
 * حذف موظف
 */
async function deleteUser(userId) {
    const user = allUsers.find(u => (u._id || u.id) === userId);
    if (!user) return;
    
    // التحقق من عدم حذف نفسه
    const currentUser = auth.getCurrentUser();
    if ((user._id || user.id) === currentUser.id) {
        showToast('لا يمكنك حذف حسابك الخاص', 'warning');
        return;
    }
    
    if (!confirmDelete(`هل أنت متأكد من حذف الموظف "${user.name}"؟`)) {
        return;
    }
    
    try {
        showLoading();
        
        await axios.delete(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.USER_BY_ID(userId)}`);
        
        showToast(MESSAGES.SUCCESS.USER_DELETED, 'success');
        
        // إعادة تحميل البيانات
        await loadUsers();
        
    } catch (error) {
        console.error('Error deleting user:', error);
        showToast('حدث خطأ أثناء حذف الموظف', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * إعداد Event Listeners
 */
function setupEventListeners() {
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', async function(e) {
        e.preventDefault();
        if (confirm(MESSAGES.CONFIRM.LOGOUT)) {
            showLoading();
            await auth.logout();
            window.location.href = 'index.html';
        }
    });
    
    // Toggle Sidebar
    const toggleBtn = document.getElementById('toggleSidebar');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', function() {
            document.getElementById('sidebar').classList.toggle('show');
        });
    }
    
    // Search with debounce
    document.getElementById('searchInput').addEventListener('input', debounce(applyFilters, 300));
    
    // Role Filter
    document.getElementById('roleFilter').addEventListener('change', applyFilters);
    
    // Clear Filters
    document.getElementById('clearFiltersBtn').addEventListener('click', clearFilters);
    
    // Add User Button
    document.getElementById('addUserBtn').addEventListener('click', openAddUserModal);
    
    // Save User Button
    document.getElementById('saveUserBtn').addEventListener('click', saveUser);
    
    // Enter key in form
    document.getElementById('userForm').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveUser();
        }
    });
}
