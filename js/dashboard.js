/**
 * ========================================
 * Dashboard Page Script
 * ========================================
 * معالجة صفحة لوحة التحكم
 */

document.addEventListener('DOMContentLoaded', async function() {
    // التحقق من تسجيل الدخول
    if (!auth.requireAuth()) return;

    const user = auth.getCurrentUser();
    
    // تحديث معلومات المستخدم في الـ UI
    updateUserInfo(user);
    
    // إخفاء/إظهار عناصر حسب الصلاحيات
    setupPermissions(user);
    
    // تحميل البيانات
    await loadDashboardData();
    
    // تحميل الإشعارات فوراً
    if (typeof loadNotifications === 'function') {
        loadNotifications();
    }
    
    // إعداد Event Listeners
    setupEventListeners();
});

/**
 * تحديث معلومات المستخدم في الـ UI
 */
function updateUserInfo(user) {
    // الاسم والدور
    document.getElementById('userName').textContent = user.name || 'المستخدم';
    document.getElementById('userRole').textContent = getRoleText(user.role);
    document.getElementById('userInitial').textContent = (user.name || 'U').charAt(0).toUpperCase();
    
    // الصلاحيات
    const permissionsDiv = document.getElementById('userPermissions');
    let permissionsHTML = '';
    
    if (user.role === USER_ROLES.ADMIN) {
        permissionsHTML = `
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> إدارة كاملة للنظام</div>
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> إضافة وحذف الموظفين</div>
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> إنشاء وإدارة المهام</div>
            <div><i class="fas fa-check text-success me-1"></i> عرض جميع الإحصائيات</div>
        `;
    } else if (user.role === USER_ROLES.USER) {
        permissionsHTML = `
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> عرض المهام المسندة</div>
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> تحديث حالة المهام</div>
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> إضافة تعليقات</div>
            <div><i class="fas fa-check text-success me-1"></i> رفع الملفات</div>
        `;
    } else if (user.role === USER_ROLES.VIEWER) {
        permissionsHTML = `
            <div class="mb-1"><i class="fas fa-eye text-warning me-1"></i> عرض الإحصائيات فقط</div>
            <div><i class="fas fa-times text-danger me-1"></i> لا يمكن التعديل</div>
        `;
        
        // إظهار Banner للـ Viewer
        document.getElementById('viewerBanner').classList.remove('d-none');
    }
    
    permissionsDiv.innerHTML = permissionsHTML;
}

/**
 * إعداد الصلاحيات
 */
function setupPermissions(user) {
    // إخفاء عناصر القائمة للـ Viewer
    if (user.role === USER_ROLES.VIEWER) {
        const menuItems = ['tasksMenuItem', 'usersMenuItem', 'filesMenuItem'];
        menuItems.forEach(id => {
            const element = document.getElementById(id);
            if (element) element.style.display = 'none';
        });
        
        // إخفاء زر "عرض الكل"
        const viewAllBtn = document.getElementById('viewAllTasksBtn');
        if (viewAllBtn) viewAllBtn.style.display = 'none';
    }
    
    // إخفاء إدارة الموظفين لغير الـ Admin
    if (user.role !== USER_ROLES.ADMIN) {
        const usersMenuItem = document.getElementById('usersMenuItem');
        if (usersMenuItem) usersMenuItem.style.display = 'none';
    }
}

/**
 * تحميل بيانات Dashboard
 */
async function loadDashboardData() {
    showLoading();
    
    try {
        // تحميل البيانات بشكل متوازي
        const [tasksData, usersData, filesData, notificationsData] = await Promise.all([
            fetchTasks(),
            fetchUsers(),
            fetchFiles(),
            fetchNotifications()
        ]);
        
        // حساب الإحصائيات
        const stats = calculateStatistics(tasksData, usersData, filesData, notificationsData);
        
        // تحديث الـ UI
        updateStatistics(stats);
        updateRecentTasks(tasksData.slice(0, 5));
        updateNotifications(notificationsData);
        
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showToast('حدث خطأ أثناء تحميل البيانات', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * جلب المهام
 */
async function fetchTasks() {
    try {
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASKS}`);
        return Array.isArray(response.data) ? response.data : [];
    } catch (error) {
        console.error('Error fetching tasks:', error);
        return [];
    }
}

/**
 * جلب المستخدمين
 */
async function fetchUsers() {
    try {
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.USERS}`);
        return Array.isArray(response.data) ? response.data : [];
    } catch (error) {
        console.error('Error fetching users:', error);
        return [];
    }
}

/**
 * جلب الملفات
 */
async function fetchFiles() {
    try {
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.FILES}`);
        return Array.isArray(response.data) ? response.data : [];
    } catch (error) {
        console.error('Error fetching files:', error);
        return [];
    }
}

/**
 * جلب الإشعارات
 */
async function fetchNotifications() {
    try {
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.NOTIFICATIONS}?unreadOnly=true`);
        const items = response?.data?.data || [];
        return Array.isArray(items) ? items : [];
    } catch (error) {
        console.error('Error fetching notifications:', error);
        return [];
    }
}

/**
 * حساب الإحصائيات
 */
function calculateStatistics(tasks, users, files, notifications) {
    const stats = {
        totalTasks: tasks.length,
        completedTasks: 0,
        inProgressTasks: 0,
        assignedTasks: 0,
        todoTasks: 0,
        pendingApprovalTasks: 0,
        rejectedTasks: 0,
        overdueTasks: 0,
        totalAssigneesInProgress: 0,
        totalUsers: users.length,
        totalFiles: files.length,
        unreadNotifications: notifications.length,
        completionRate: 0
    };
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    tasks.forEach(task => {
        // حساب حسب الحالة
        if (task.status === TASK_STATUS.DONE) {
            stats.completedTasks++;
        } else if (task.status === TASK_STATUS.IN_PROGRESS) {
            stats.inProgressTasks++;
            
            // حساب عدد المنفذين في المهام تحت الإجراء
            if (task.assignees && Array.isArray(task.assignees)) {
                stats.totalAssigneesInProgress += task.assignees.length;
            }
        } else if (task.status === TASK_STATUS.ASSIGNED) {
            stats.assignedTasks++;
        } else if (task.status === TASK_STATUS.TODO) {
            stats.todoTasks++;
        } else if (task.status === TASK_STATUS.PENDING_APPROVAL) {
            stats.pendingApprovalTasks++;
        } else if (task.status === TASK_STATUS.REJECTED) {
            stats.rejectedTasks++;
        }
        
        // حساب المتأخرة
        if (task.dueDate && task.status !== TASK_STATUS.DONE && task.status !== TASK_STATUS.REJECTED) {
            const dueDate = new Date(task.dueDate);
            dueDate.setHours(0, 0, 0, 0);
            
            if (dueDate < today) {
                stats.overdueTasks++;
            }
        }
    });
    
    // حساب معدل الإنجاز
    if (stats.totalTasks > 0) {
        stats.completionRate = Math.round((stats.completedTasks / stats.totalTasks) * 100);
    }
    
    return stats;
}

/**
 * تحديث الإحصائيات في الـ UI
 */
function updateStatistics(stats) {
    // الإحصائيات الرئيسية
    document.getElementById('totalAssigneesInProgress').textContent = stats.totalAssigneesInProgress;
    document.getElementById('totalTasks').textContent = stats.totalTasks;
    document.getElementById('completedTasks').textContent = stats.completedTasks;
    document.getElementById('completionRate').textContent = stats.completionRate;
    document.getElementById('inProgressTasks').textContent = stats.inProgressTasks;
    document.getElementById('overdueTasks').textContent = stats.overdueTasks;
    
    // نتائج المهام
    document.getElementById('assignedTasks').textContent = stats.assignedTasks;
    document.getElementById('inProgressTasksBreakdown').textContent = stats.inProgressTasks;
    document.getElementById('completedTasksBreakdown').textContent = stats.completedTasks;
    document.getElementById('pendingApprovalTasks').textContent = stats.pendingApprovalTasks;
    document.getElementById('rejectedTasks').textContent = stats.rejectedTasks;
    document.getElementById('overdueTasksBreakdown').textContent = stats.overdueTasks;
    document.getElementById('todoTasks').textContent = stats.todoTasks;
    document.getElementById('totalAssigneesBreakdown').textContent = stats.totalAssigneesInProgress;
    
    // إحصائيات إضافية
    document.getElementById('totalUsers').textContent = stats.totalUsers;
    document.getElementById('totalFiles').textContent = stats.totalFiles;
    document.getElementById('unreadNotifications').textContent = stats.unreadNotifications;
}

/**
 * تحديث المهام الأخيرة
 */
function updateRecentTasks(tasks) {
    const container = document.getElementById('recentTasksList');
    
    if (!tasks || tasks.length === 0) {
        container.innerHTML = '<p class="text-center text-muted py-4">لا توجد مهام حالياً</p>';
        return;
    }
    
    let html = '';
    
    tasks.forEach(task => {
        const daysRemaining = getDaysRemaining(task.dueDate);
        const assigneeNames = getAssigneeNames(task.assignees);
        const statusColor = getTaskStatusColor(task);
        const priorityColor = getPriorityColor(task.priority);
        
        let daysText = '';
        let daysClass = '';
        
        if (daysRemaining !== null) {
            if (daysRemaining < 0) {
                daysText = `متأخرة بـ ${Math.abs(daysRemaining)} يوم`;
                daysClass = 'text-danger';
            } else if (daysRemaining === 0) {
                daysText = 'تنتهي اليوم';
                daysClass = 'text-danger';
            } else if (daysRemaining === 1) {
                daysText = 'تنتهي غداً';
                daysClass = 'text-warning';
            } else {
                daysText = `باقي ${daysRemaining} يوم`;
                daysClass = daysRemaining <= 7 ? 'text-warning' : 'text-muted';
            }
        }
        
        html += `
            <div class="task-card ${statusColor} mb-3">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="flex-grow-1">
                        <div class="d-flex align-items-center gap-2 mb-2">
                            <h6 class="mb-0">${escapeHtml(task.title)}</h6>
                            ${task.priority === TASK_PRIORITY.URGENT ? '<span class="badge priority-urgent">🔥 عاجلة</span>' : ''}
                        </div>
                        <p class="text-muted small mb-2">
                            <i class="fas fa-user me-1"></i> ${escapeHtml(assigneeNames)}
                        </p>
                        <div class="d-flex gap-3 small text-muted">
                            ${(!task.submitted && task.status !== TASK_STATUS.DONE && task.status !== TASK_STATUS.REJECTED && task.status !== 'submitted') ? `
                            <span>
                                <i class="fas fa-calendar me-1"></i>
                                ${formatDate(task.dueDate, true)}
                            </span>
                            ${daysText ? `<span class="${daysClass}"><i class="fas fa-clock me-1"></i>${daysText}</span>` : ''}
                            ` : ''}
                        </div>
                    </div>
                    <div class="text-end">
                        <span class="badge ${priorityColor} mb-2">${getPriorityText(task.priority)}</span>
                        <br>
                        <span class="badge bg-secondary">${getStatusText(task.status)}</span>
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

/**
 * تحديث الإشعارات
 */
function updateNotifications(notifications) {
    // Prevent dashboard from overriding the global notifications dropdown/badge.
    // Global behavior is handled by frontend/js/notifications.js
    const count = Array.isArray(notifications) ? notifications.length : 0;
    const statEl = document.getElementById('unreadNotifications');
    if (statEl) statEl.textContent = count;
}

/**
 * إعداد Event Listeners
 */
function setupEventListeners() {
    // زر تسجيل الخروج
    document.getElementById('logoutBtn').addEventListener('click', async function(e) {
        e.preventDefault();
        
        if (confirm(MESSAGES.CONFIRM.LOGOUT)) {
            showLoading();
            await auth.logout();
            showToast(MESSAGES.SUCCESS.LOGOUT, 'success');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 500);
        }
    });
    
    // Toggle Sidebar للموبايل
    const toggleBtn = document.getElementById('toggleSidebar');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', function() {
            document.getElementById('sidebar').classList.toggle('show');
        });
    }
    
    // إغلاق Sidebar عند النقر خارجه (موبايل)
    document.addEventListener('click', function(e) {
        const sidebar = document.getElementById('sidebar');
        const toggleBtn = document.getElementById('toggleSidebar');
        
        if (window.innerWidth <= 768 && 
            sidebar.classList.contains('show') && 
            !sidebar.contains(e.target) && 
            !toggleBtn.contains(e.target)) {
            sidebar.classList.remove('show');
        }
    });
    
    // تم إيقاف التحديث التلقائي للوحة التحكم بناءً على طلبك
    // setInterval(() => {
    //     loadDashboardData();
    // }, 30000);
}
