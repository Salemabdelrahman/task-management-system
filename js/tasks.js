/**
 * ========================================
 * Tasks Management Page Script
 * ========================================
 */

// Global variables
let allTasks = [];
let filteredTasks = [];
let allUsers = [];
let currentPage = 1;
const itemsPerPage = 10;

// تنزيل ملف من تفاصيل المهمة عبر الرابط العام (storage) كـ blob
async function downloadTaskFile(taskId, fileName, fileUrl, displayName = 'file') {
    try {
        if (!fileUrl) throw new Error('No file URL');
        // طبع الرابط لسهولة التشخيص
        // معالجة الروابط النسبية مثل "/storage/..." بإضافة الدومين الأساسي للواجهة الخلفية
        let finalUrl = fileUrl;
        // إصلاح روابط backend الخاطئة مثل '/api/storage/...'
        if (/\/api\/storage\//.test(finalUrl)) {
            finalUrl = finalUrl.replace('/api/storage/', '/storage/');
        }
        // إزالة تكرار '/api/api/' إن وجد عرضياً
        finalUrl = finalUrl.replace('/api/api/', '/api/');

        // بناء رابط كامل مناسب حسب نوع الإدخال
        if (finalUrl.startsWith('/')) {
            finalUrl = `${window.location.origin}${finalUrl}`;
        } else if (!/^https?:\/\//i.test(finalUrl)) {
            finalUrl = `${window.location.origin}/${finalUrl}`.replace(/\/+/g, '/');
        }

        let res;
        try {
            res = await fetch(finalUrl, { mode: 'cors' });
            if (!res.ok) {
                throw new Error(`Failed to fetch file: ${res.status}`);
            }
        } catch (err) {
            console.warn('Direct fetch failed, opening in new tab:', err);
            window.open(finalUrl, '_blank');
            return;
        }

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = displayName || fileName || 'file';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
    } catch (e) {
        console.error('Task file download error:', e);
        showToast('خطأ في تنزيل الملف', 'error');
    }
}
// جعل الدالة متاحة للاستخدام من الـ HTML inline handlers
window.downloadTaskFile = downloadTaskFile;

// دالة تنزيل عامة: تقبل fileId أو fileUrl وتحمّل الـ blob وتنفذ تنزيل
async function downloadFileResource({ fileId, fileUrl, filename }) {
  try {
    showLoading();

    let resp;
    if (fileId) {
      // الأفضل استخدام Endpoint المصادَق لتنزيل الملف عبر الـ API
      // إصلاح مشكلة تنزيل الملفات من تفاصيل المهام
      // استخدام مسار مباشر للملفات بدلاً من API_ENDPOINTS.FILE_DOWNLOAD
      const apiUrl = `${API_CONFIG.BASE_URL}/files/download/${fileId}`;
      resp = await axios.get(apiUrl, { responseType: 'blob' });
    } else if (fileUrl) {
      // في حال لا يوجد id، جرّب الرابط المباشر
      try {
        resp = await axios.get(fileUrl, { responseType: 'blob' });
      } catch (err) {
        console.warn('Direct file fetch failed, opening in new tab:', err);
        // محاولة أخيرة: فتح الرابط مباشرةً (قد يتخطى قيود CORS)
        window.open(fileUrl, '_blank');
        return;
      }
    } else {
      throw new Error('No fileId or fileUrl provided for download');
    }

    const blob = resp.data;
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'file';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 300);
  } catch (err) {
    console.error('downloadFileResource error', err);
    showToast && showToast('حدث خطأ أثناء تنزيل الملف', 'error');
  } finally {
    hideLoading();
  }
}
window.downloadFileResource = downloadFileResource;

document.addEventListener('DOMContentLoaded', async function() {
    // فتح تفاصيل مهمة مباشرة عند وجود taskId في الرابط
    const urlParams = new URLSearchParams(window.location.search);
    const qTaskId = urlParams.get('taskId');
    if (qTaskId) {
        try { await viewTaskDetails(qTaskId); } catch (e) { console.warn(e); }

    }
    // التحقق من تسجيل الدخول
    if (!auth.requireAuth()) return;

    const user = auth.getCurrentUser();
    
    // تحديث معلومات المستخدم
    updateUserInfo(user);
    
    // إعداد الصلاحيات
    setupPermissions(user);
    
    // تحميل البيانات
    await loadData();
    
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
    
    // الصلاحيات
    const permissionsDiv = document.getElementById('userPermissions');
    let permissionsHTML = '';
    
    if (user.role === USER_ROLES.ADMIN) {
        permissionsHTML = `
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> إدارة كاملة للنظام</div>
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> إضافة وحذف المهام</div>
            <div><i class="fas fa-check text-success me-1"></i> تعيين المهام للموظفين</div>
        `;
    } else if (user.role === USER_ROLES.USER) {
        permissionsHTML = `
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> عرض المهام المسندة</div>
            <div class="mb-1"><i class="fas fa-check text-success me-1"></i> تحديث حالة المهام</div>
            <div><i class="fas fa-check text-success me-1"></i> إضافة تعليقات</div>
        `;
    }
    
    permissionsDiv.innerHTML = permissionsHTML;
}

/**
 * إعداد الصلاحيات
 */
function setupPermissions(user) {
    // إظهار زر إضافة مهمة للـ Admin فقط
    if (user.role === USER_ROLES.ADMIN) {
        document.getElementById('addTaskBtn').style.display = 'block';
    }
    
    // إخفاء إدارة الموظفين لغير الـ Admin
    if (user.role !== USER_ROLES.ADMIN) {
        const usersMenuItem = document.getElementById('usersMenuItem');
        if (usersMenuItem) usersMenuItem.style.display = 'none';
    }
}

/**
 * تحميل البيانات
 */
async function loadData() {
    try {
        showLoading();
        
        // تحميل المهام والمستخدمين
        const [tasksData, usersData] = await Promise.all([
            fetchTasks(),
            fetchUsers()
        ]);
        
        allTasks = tasksData;
        allUsers = usersData;
        filteredTasks = [...allTasks];
        
        // عرض المهام
        displayTasks();
        
        // ملء قائمة المستخدمين في Modal
        populateUsersSelect();
        
    } catch (error) {
        console.error('Error loading data:', error);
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
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.USERS}`, {
            // تجاهل أخطاء 403 - الموظف ليس لديه صلاحية
            validateStatus: (status) => status < 500
        });
        
        if (response.status === 403) {
            // الموظف ليس لديه صلاحية - هذا طبيعي
            return [];
        }
        
        return Array.isArray(response.data) ? response.data : [];
    } catch (error) {
        // فقط أخطاء 500+ ستصل هنا
        console.error('Error fetching users:', error);
        return [];
    }
}

/**
 * عرض المهام
 */
function displayTasks() {
    const container = document.getElementById('tasksList');
    const loadingState = document.getElementById('loadingState');
    const emptyState = document.getElementById('emptyState');
    
    // إخفاء Loading
    loadingState.classList.add('d-none');
    
    // التحقق من وجود مهام
    if (filteredTasks.length === 0) {
        container.innerHTML = '';
        emptyState.classList.remove('d-none');
        document.getElementById('paginationContainer').classList.add('d-none');
        return;
    }
    
    emptyState.classList.add('d-none');
    
    // Pagination
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const tasksToDisplay = filteredTasks.slice(startIndex, endIndex);
    
    // عرض المهام
    let html = '';
    
    tasksToDisplay.forEach(task => {
        const statusColor = getTaskStatusColor(task);
        const priorityColor = getPriorityColor(task.priority);
        const assigneeNames = getAssigneeNames(task.assignees);
        const daysRemaining = getDaysRemaining(task.dueDate);
        
        let daysText = '';
        let daysClass = '';
        
        if (daysRemaining !== null) {
            if (daysRemaining < 0) {
                daysText = `متأخرة بـ ${Math.abs(daysRemaining)} يوم`;
                daysClass = 'text-danger fw-bold';
            } else if (daysRemaining === 0) {
                daysText = 'تنتهي اليوم';
                daysClass = 'text-danger fw-bold';
            } else if (daysRemaining === 1) {
                daysText = 'تنتهي غداً';
                daysClass = 'text-warning fw-bold';
            } else if (daysRemaining <= 7) {
                daysText = `باقي ${daysRemaining} أيام`;
                daysClass = 'text-warning';
            } else {
                daysText = `باقي ${daysRemaining} يوم`;
                daysClass = 'text-muted';
            }
        }
        
        html += `
            <div class="task-card ${statusColor} mb-3" data-task-id="${task._id || task.id}">
                <div class="row align-items-center">
                    <div class="col-12 col-lg-8">
                        <div class="d-flex align-items-start gap-2 mb-2">
                            <h5 class="mb-0 flex-grow-1">${escapeHtml(task.title)}</h5>
                            ${task.priority === TASK_PRIORITY.URGENT ? '<span class="badge priority-urgent animate-pulse">🔥 عاجلة</span>' : ''}
                        </div>
                        
                        ${task.description ? `<p class="text-muted mb-2 small">${escapeHtml(truncateText(task.description, 100))}</p>` : ''}
                        
                        <div class="d-flex flex-wrap gap-3 small">
                            <span class="text-muted">
                                <i class="fas fa-user me-1"></i>
                                ${escapeHtml(assigneeNames)}
                            </span>
                            ${(!task.submitted && !['done','rejected','submitted'].includes(task.status.toLowerCase())) ? `
                            <span class="text-muted">
                                <i class="fas fa-calendar me-1"></i>
                                ${formatDate(task.dueDate, true)}
                            </span>
                            ${daysText ? `<span class="${daysClass}"><i class="fas fa-clock me-1"></i>${daysText}</span>` : ''}
                            ` : ''}
                        </div>
                    </div>
                    
                    <div class="col-12 col-lg-4 mt-3 mt-lg-0">
                        <div class="d-flex flex-column gap-2 align-items-lg-end">
                            <div class="d-flex gap-2 flex-wrap">
                                <span class="badge ${priorityColor}">${getPriorityText(task.priority)}</span>
                                <span class="badge bg-secondary">${getStatusText(task.status)}</span>
                            </div>
                            <button class="btn btn-sm btn-outline-primary view-task-btn" data-task-id="${task._id || task.id}">
                                <i class="fas fa-eye me-1"></i>
                                عرض التفاصيل
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
    
    // إعداد Pagination
    setupPagination();
    
    // إضافة Event Listeners للمهام
    document.querySelectorAll('.view-task-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const taskId = this.getAttribute('data-task-id');
            viewTaskDetails(taskId);
        });
    });
}

/**
 * إعداد Pagination
 */
function setupPagination() {
    const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
    const paginationContainer = document.getElementById('paginationContainer');
    const pagination = document.getElementById('pagination');
    
    if (totalPages <= 1) {
        paginationContainer.classList.add('d-none');
        return;
    }
    
    paginationContainer.classList.remove('d-none');
    
    let html = '';
    
    // Previous
    html += `
        <li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
            <a class="page-link" href="#" data-page="${currentPage - 1}">السابق</a>
        </li>
    `;
    
    // Pages
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
            html += `
                <li class="page-item ${i === currentPage ? 'active' : ''}">
                    <a class="page-link" href="#" data-page="${i}">${i}</a>
                </li>
            `;
        } else if (i === currentPage - 3 || i === currentPage + 3) {
            html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
        }
    }
    
    // Next
    html += `
        <li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
            <a class="page-link" href="#" data-page="${currentPage + 1}">التالي</a>
        </li>
    `;
    
    pagination.innerHTML = html;
    
    // Event Listeners
    pagination.querySelectorAll('a.page-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const page = parseInt(this.getAttribute('data-page'));
            if (page > 0 && page <= totalPages) {
                currentPage = page;
                displayTasks();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    });
}

/**
 * تطبيق الفلاتر
 */
function applyFilters() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;
    const priorityFilter = document.getElementById('priorityFilter').value;
    
    filteredTasks = allTasks.filter(task => {
        // Search
        if (searchTerm) {
            const searchFields = [
                task.title,
                task.description,
                getAssigneeNames(task.assignees)
            ].join(' ').toLowerCase();
            
            if (!searchFields.includes(searchTerm)) {
                return false;
            }
        }
        
        // Status
        if (statusFilter && task.status !== statusFilter) {
            return false;
        }
        
        // Priority
        if (priorityFilter && task.priority !== priorityFilter) {
            return false;
        }
        
        return true;
    });
    
    currentPage = 1;
    displayTasks();
}

/**
 * مسح الفلاتر
 */
function clearFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('statusFilter').value = '';
    document.getElementById('priorityFilter').value = '';
    applyFilters();
}

/**
 * ملء قائمة المستخدمين
 */
function populateUsersSelect() {
    const select = document.getElementById('taskAssignees');
    select.innerHTML = allUsers.map(user => 
        `<option value="${user._id || user.id}">${escapeHtml(user.name)} (${escapeHtml(user.email)})</option>`
    ).join('');
}

/**
 * عرض تفاصيل المهمة
 */
async function viewTaskDetails(taskId) {
    try {
        showLoading();

        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_BY_ID(taskId)}`);
        // تأكد إننا نفك أي wrapper يأتي من الـ API
        const task = response.data?.data || response.data;

        const modalElement = document.getElementById('taskDetailsModal');
        // تهيئة المودال بدون خيارات منع الإغلاق
        const modal = new bootstrap.Modal(modalElement);
        const title = document.getElementById('taskDetailsTitle');
        const body = document.getElementById('taskDetailsBody');

        // احفظ الـ id في data attribute للـ modal بشكل آمن
        const realId = task._id || task.id || (task.data && (task.data._id || task.data.id));
        if (realId) {
            modalElement.setAttribute('data-task-id', realId);
        } else {
            // لو مفيش id فاضهر رسالة وخروج
            console.error('viewTaskDetails: task id not found in response', task);
            showToast('خطأ: لم يتم العثور على معرف المهمة', 'error');
            return;
        }

        title.innerHTML = `<i class="fas fa-tasks me-2"></i>${escapeHtml(task.title)}`;

        const user = auth.getCurrentUser();
        const isAdmin = user.role === USER_ROLES.ADMIN;
        const isAssignee = task.assignees && task.assignees.some(a => a._id === user.id || a.id === user.id);
        const isSubmitted = task.submitted || false;
        
        // Can edit if admin OR (assignee AND task not submitted)
        const canEdit = isAdmin || (isAssignee && !isSubmitted);

        body.innerHTML = generateTaskDetailsHTML(task, canEdit, isAdmin, isAssignee, isSubmitted);

        modal.show();

        // أزل أي listeners قديمة ثم أضف الجديدة بعد أن يظهر الـ modal
        setTimeout(() => {
            setupTaskDetailsListeners(task, canEdit);
        }, 100);

    } catch (error) {
        console.error('Error loading task details:', error);
        showToast('حدث خطأ أثناء تحميل تفاصيل المهمة', 'error');
    } finally {
        hideLoading();
    }
}



/**
 * توليد HTML لتفاصيل المهمة
 */
function generateTaskDetailsHTML(task, canEdit, isAdmin, isAssignee, isSubmitted) {
    const statusColor = getTaskStatusColor(task);
    const priorityColor = getPriorityColor(task.priority);
    const assigneeNames = getAssigneeNames(task.assignees);
    const daysRemaining = getDaysRemaining(task.dueDate);
    
    let html = `
        <div class="row">
            <div class="col-lg-8">
                <!-- Task Info -->
                <div class="card mb-3">
                    <div class="card-body">
                        <h6 class="card-title mb-3">معلومات المهمة</h6>
                        
                        ${isSubmitted ? `
                        <div class="alert alert-info mb-3">
                            <i class="fas fa-lock me-2"></i>
                            <strong>المهمة مُرسلة ومغلقة</strong>
                            ${isAdmin ? '<br><small>يمكنك كمدير إعادة فتحها بتغيير الحالة إلى "تحت الإجراء"</small>' : '<br><small>لا يمكن التعديل. المدير فقط يمكنه إعادة فتحها.</small>'}
                        </div>
                        ` : ''}
                        
                        <div class="mb-3">
                            <strong>الوصف:</strong>
                            <p class="mt-1">${task.description ? escapeHtml(task.description) : '<span class="text-muted">لا يوجد وصف</span>'}</p>
                        </div>
                        
                        <div class="row">
                            <div class="col-md-6 mb-2">
                                <strong>الحالة:</strong>
                                <span class="badge ${statusColor} ms-2">${getStatusText(task.status)}</span>
                            </div>
                            <div class="col-md-6 mb-2">
                                <strong>الأولوية:</strong>
                                <span class="badge ${priorityColor} ms-2">${getPriorityText(task.priority)}</span>
                            </div>
                            ${(['done','rejected','submitted'].includes(task.status.toLowerCase()) || isSubmitted) ? '' : `
                            <div class="col-md-6 mb-2">
                                <strong>تاريخ الانتهاء:</strong>
                                <span class="ms-2">${formatDate(task.dueDate, true)}</span>
                            </div>
                            `}
                            ${(['done','rejected','submitted'].includes(task.status.toLowerCase()) || isSubmitted) ? '' : `
                            <div class="col-md-6 mb-2">
                                <strong>الوقت المتبقي:</strong>
                                <span class="ms-2">${daysRemaining !== null ? (daysRemaining >= 0 ? `${daysRemaining} يوم` : `متأخرة ${Math.abs(daysRemaining)} يوم`) : '-'}</span>
                            </div>
                            `}
                            <div class="col-12 mb-2">
                                <strong>المكلفون:</strong>
                                <span class="ms-2">${escapeHtml(assigneeNames)}</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                ${canEdit ? `
                <!-- Update Status -->
                <div class="card mb-3">
                    <div class="card-body">
                        <h6 class="card-title mb-3">تحديث الحالة</h6>
                        <div class="row">
                            <div class="col-md-8 mb-2">
                                <select class="form-select" id="updateStatus">
                                    <option value="in_progress" ${task.status === 'in_progress' ? 'selected' : ''}>تحت الإجراء</option>
                                    <option value="done" ${task.status === 'done' ? 'selected' : ''}>تم التنفيذ</option>
                                    <option value="rejected" ${task.status === 'rejected' ? 'selected' : ''}>اعتذار</option>
                                </select>
                            </div>
                            <div class="col-md-4 mb-2">
                                <button class="btn btn-primary w-100" id="updateStatusBtn">
                                    <i class="fas fa-save me-1"></i>
                                    تحديث
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                ` : ''}
                
                <!-- Comments -->
                <div class="card">
                    <div class="card-body">
                        <h6 class="card-title mb-3">التعليقات</h6>
                        <div id="commentsList" class="mb-3">
                            ${task.comments && task.comments.length > 0 ? 
                                task.comments.map(comment => `
                                    <div class="border-bottom pb-2 mb-2">
                                        <div class="d-flex justify-content-between">
                                            <strong>${escapeHtml(comment.author || comment.user?.name || 'مستخدم')}</strong>
                                            <small class="text-muted">${formatDate(comment.timestamp || comment.createdAt || comment.created_at, true)}</small>
                                        </div>
                                        <p class="mb-0 mt-1">${escapeHtml(comment.text || comment.comment)}</p>
                                    </div>
                                `).join('') 
                                : '<p class="text-muted">لا توجد تعليقات</p>'
                            }
                        </div>
                        
                        ${canEdit ? `
                        <div class="input-group">
                            <input type="text" class="form-control" id="newComment" placeholder="أضف تعليق...">
                            <button class="btn btn-primary" id="addCommentBtn">
                                <i class="fas fa-paper-plane"></i>
                            </button>
                        </div>
                        ` : ''}
                    </div>
                </div>
            </div>
            
            <div class="col-lg-4">
                <!-- Actions -->
                ${canEdit && auth.isAdmin() ? `
                <div class="card mb-3">
                    <div class="card-body">
                        <h6 class="card-title mb-3">إجراءات</h6>
                        <button class="btn btn-danger w-100" id="deleteTaskBtn">
                            <i class="fas fa-trash me-2"></i>
                            حذف المهمة
                        </button>
                    </div>
                </div>
                ` : ''}
                
                <!-- Files -->
                <div class="card">
                    <div class="card-body">
                        <h6 class="card-title mb-3">الملفات المرفقة</h6>
                        <div id="taskFiles" class="mb-3">
                            ${task.files && task.files.length > 0 ?
                                task.files.map(file => `
                                    <div class="d-flex justify-content-between align-items-center mb-2 p-2 border rounded file-item" data-file-id="${file.id}">
                                        <div>
                                            <i class="fas fa-file me-2"></i>
                                            <small>${escapeHtml(file.name || file.filename)}</small>
                                        </div>
                                        <div>
                                            <button class="btn btn-sm btn-outline-primary me-1" onclick="downloadFileResource({ fileId: '${(file.id)}', filename: '${(file.name || file.filename || 'file') }' })">
                                                <i class="fas fa-download"></i>
                                            </button>
                                            ${canEdit ? `
                                            <button class="btn btn-sm btn-outline-danger delete-file-btn" data-file-id="${file.id}">
                                                <i class="fas fa-trash"></i>
                                            </button>
                                            ` : ''}
                                        </div>
                                    </div>
                                `).join('')
                                : '<p class="text-muted small">لا توجد ملفات مرفقة</p>'
                            }
                        </div>
                        
                        ${canEdit ? `
                        <div>
                            <input type="file" class="form-control form-control-sm" id="taskFileInput" multiple>
                            <button class="btn btn-sm btn-primary w-100 mt-2" id="uploadFileBtn">
                                <i class="fas fa-upload me-1"></i>
                                رفع ملف
                            </button>
                        </div>
                        ` : ''}
                    </div>
                </div>
                
                <!-- Submit Task Button (for employees only) -->
                ${isAssignee && !isAdmin && !isSubmitted ? `
                <div class="card mt-3">
                    <div class="card-body">
                        <h6 class="card-title mb-3">إرسال المهمة</h6>
                        <button class="btn btn-success w-100" id="submitTaskBtn" ${task.status !== 'done' ? 'disabled' : ''}>
                            <i class="fas fa-paper-plane me-1"></i>
                            إرسال المهمة وإغلاقها
                        </button>
                        ${task.status !== 'done' ? `
                        <div class="alert alert-info mt-3 mb-0">
                            <i class="fas fa-info-circle me-2"></i>
                            يجب تحويل حالة المهمة إلى <strong>"تم التنفيذ"</strong> أولاً قبل إرسالها.
                        </div>
                        ` : `
                        <div class="alert alert-warning mt-3 mb-0">
                            <i class="fas fa-exclamation-triangle me-2"></i>
                            <strong>تنبيه:</strong> بعد الإرسال لن تتمكن من التعديل (إضافة تعليق، رفع ملف، تغيير الحالة) حتى يعيد المدير فتح المهمة بتغيير الحالة إلى "تحت الإجراء".
                        </div>
                        `}
                    </div>
                </div>
                ` : ''}
            </div>
        </div>
    `;
    
    return html;
}

/**
 * إعداد Event Listeners لتفاصيل المهمة
 */
function setupTaskDetailsListeners(taskParam, canEdit) {
    // فك الـ wrapper لو موجود
    let task = taskParam && taskParam.data ? taskParam.data : taskParam;
    console.log('Setting up task details listeners for task:', task);

    if (!canEdit) return;

    const modalElement = document.getElementById('taskDetailsModal');

    // تأكد إن الـ modal فيه معرف المهمة (كـ fallback)
    const modalTaskId = modalElement.getAttribute('data-task-id');
    const resolvedTaskId = task?._id || task?.id || modalTaskId;

    if (!resolvedTaskId) {
        console.error('Task ID is undefined (after unwrap):', taskParam);
        showToast('خطأ: لم يتم العثور على معرف المهمة', 'error');
        return;
    }

    // ---------- HELPERS: remove old listeners by cloning node ----------
    function replaceListener(id) {
        const old = document.getElementById(id);
        if (!old) return null;
        const newEl = old.cloneNode(true);
        old.parentNode.replaceChild(newEl, old);
        return newEl;
    }

    // Update Status
    const updateStatusBtn = replaceListener('updateStatusBtn') || document.getElementById('updateStatusBtn');
    if (updateStatusBtn) {
        updateStatusBtn.addEventListener('click', async function(e) {
            e.preventDefault();
            e.stopPropagation();
            const newStatus = document.getElementById('updateStatus').value;
            await updateTaskStatus(resolvedTaskId, newStatus);
        });
    }

    // Add Comment
    const addCommentBtn = replaceListener('addCommentBtn') || document.getElementById('addCommentBtn');
    if (addCommentBtn) {
        addCommentBtn.addEventListener('click', async function() {
            const commentInput = document.getElementById('newComment');
            const text = commentInput.value.trim();
            if (text) {
                await addComment(resolvedTaskId, text);
                commentInput.value = '';
            }
        });

        // Enter key (نفس الطريقة: أزل القديم وأضف جديد)
        const newCommentInput = document.getElementById('newComment');
        if (newCommentInput) {
            newCommentInput.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    addCommentBtn.click();
                }
            });
        }
    }

    // Delete Task
    const deleteTaskBtn = replaceListener('deleteTaskBtn') || document.getElementById('deleteTaskBtn');
    if (deleteTaskBtn) {
        deleteTaskBtn.addEventListener('click', async function() {
            if (confirmDelete(MESSAGES.CONFIRM.DELETE_TASK)) {
                await deleteTask(resolvedTaskId);
            }
        });
    }
    
    // Upload File
    const uploadFileBtn = replaceListener('uploadFileBtn') || document.getElementById('uploadFileBtn');
    if (uploadFileBtn) {
        uploadFileBtn.addEventListener('click', async function() {
            const fileInput = document.getElementById('taskFileInput');
            if (fileInput && fileInput.files.length > 0) {
                await uploadTaskFiles(resolvedTaskId, fileInput.files);
                fileInput.value = ''; // Clear input
            } else {
                showToast('الرجاء اختيار ملف', 'warning');
            }
        });
    }
    
    // Delete File buttons
    const deleteFileBtns = document.querySelectorAll('.delete-file-btn');
    deleteFileBtns.forEach(btn => {
        btn.addEventListener('click', async function() {
            const fileId = this.getAttribute('data-file-id');
            if (confirmDelete('هل أنت متأكد من حذف هذا الملف؟')) {
                await deleteTaskFile(resolvedTaskId, fileId);
            }
        });
    });
    
    // Submit Task button (for employees)
    const submitTaskBtn = replaceListener('submitTaskBtn') || document.getElementById('submitTaskBtn');
    if (submitTaskBtn) {
        submitTaskBtn.addEventListener('click', async function() {
            if (confirm('هل أنت متأكد من إرسال المهمة وإغلاقها؟\n\nبعد الإرسال لن تتمكن من التعديل حتى يعيد المدير فتح المهمة.')) {
                try {
                    await apiSubmitTask(resolvedTaskId);
                    showToast('تم إرسال المهمة بنجاح', 'success');
                    // تحديث واجهة المستخدم
                    if (typeof loadData === 'function') {
                        await loadData();
                    }
                    await viewTaskDetails(resolvedTaskId);
                } catch (error) {
                    console.error('Error submitting task:', error);
                    showToast('حدث خطأ أثناء إرسال المهمة', 'error');
                }
            }
        });
    }
}




/**
 * رفع ملفات للمهمة
 */
async function uploadTaskFiles(taskId, files) {
    try {
        showLoading();
        
        const formData = new FormData();
        
        // Append files - use 'files[]' for multiple files
        if (files.length > 0) {
            for (let i = 0; i < files.length; i++) {
                formData.append('files[]', files[i]);
            }
        }
        
        const response = await axios.post(
            `${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_BY_ID(taskId)}/files`, 
            formData, 
            {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            }
        );
        
        showToast('تم رفع الملفات بنجاح', 'success');
        
        // تحديث الإشعارات
        if (typeof loadNotifications === 'function') {
            loadNotifications();
        }
        
        // إعادة تحميل تفاصيل المهمة
        await viewTaskDetails(taskId);
        
    } catch (error) {
        console.error('Error uploading files:', error);
        console.error('Error details:', error.response?.data);
        showToast(error.response?.data?.message || 'حدث خطأ أثناء رفع الملفات', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * حذف ملف من المهمة
 */
async function deleteTaskFile(taskId, fileId) {
    try {
        showLoading();
        
        await axios.delete(
            `${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_BY_ID(taskId)}/files`,
            {
                data: { fileId: fileId }
            }
        );
        
        showToast('تم حذف الملف بنجاح', 'success');
        
        // إعادة تحميل تفاصيل المهمة
        await viewTaskDetails(taskId);
        
    } catch (error) {
        console.error('Error deleting file:', error);
        showToast(error.response?.data?.message || 'حدث خطأ أثناء حذف الملف', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * إرسال المهمة (للموظف)
 */
async function submitTask(taskId) {
    try {
        showLoading();
        await axios.post(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_BY_ID(taskId)}/submit`);
        showToast('تم إرسال المهمة وإغلاقها بنجاح', 'success');
        
        if (typeof loadNotifications === 'function') {
            loadNotifications();
        }
        
        // إذا نجح الإرسال، نقوم بتحديث واجهة المستخدم
        if (typeof loadData === 'function') {
            await loadData();
        }
        await viewTaskDetails(taskId);
    } catch (error) {
        console.error('Error submitting task:', error);
        showToast(error.response?.data?.message || 'حدث خطأ أثناء إرسال المهمة', 'error');
    } finally {
        hideLoading();
    }
}


/**
 * تحديث حالة المهمة
 */
async function updateTaskStatus(taskId, newStatus) {
    try {
        showLoading();
        
        if (!taskId) {
            // حاول قراءة id من الـ modal كـ fallback
            const modalElement = document.getElementById('taskDetailsModal');
            taskId = taskId || modalElement.getAttribute('data-task-id');
        }

        if (!taskId) {
            console.error('updateTaskStatus: missing taskId');
            showToast('خطأ: معرف المهمة غير موجود', 'error');
            return;
        }

        await axios.put(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_BY_ID(taskId)}`, {
            status: newStatus
        });

        showToast(MESSAGES.SUCCESS.TASK_UPDATED, 'success');

        // تحديث الإشعارات
        if (typeof loadNotifications === 'function') {
            loadNotifications();
        }

        // إعادة تحميل البيانات داخل تفاصيل المهمة بدون إغلاق المودال
        await viewTaskDetails(taskId);
        
        // تحديث البيانات في الصفحة إذا كانت الدالة موجودة
        try {
            if (typeof loadData === 'function') {
                await loadData();
            }
        } catch (innerError) {
            console.log('No loadData function available, skipping refresh');
        }

    } catch (error) {
        console.error('Error updating task status:', error);
        showToast('حدث خطأ أثناء تحديث الحالة', 'error');
    } finally {
        hideLoading();
    }
}


/**
 * إضافة تعليق
 */
async function addComment(taskId, text) {
    try {
        await axios.post(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_COMMENTS(taskId)}`, {
            text: text
        });
        
        showToast(MESSAGES.SUCCESS.COMMENT_ADDED, 'success');
        
        // تحديث الإشعارات
        if (typeof loadNotifications === 'function') {
            loadNotifications();
        }
        
        // إعادة تحميل تفاصيل المهمة
        await viewTaskDetails(taskId);
        
    } catch (error) {
        console.error('Error adding comment:', error);
        showToast('حدث خطأ أثناء إضافة التعليق', 'error');
    }
}

/**
 * حذف المهمة
 */
async function deleteTask(taskId) {
    console.log('Deleting task with ID:', taskId);
    try {
        showLoading();
        
        await axios.delete(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_BY_ID(taskId)}`);
        
        showToast(MESSAGES.SUCCESS.TASK_DELETED, 'success');
        
        // إعادة تحميل البيانات
        await loadData();
        
        // إغلاق Modal
        bootstrap.Modal.getInstance(document.getElementById('taskDetailsModal')).hide();
        
    } catch (error) {
        console.error('Error deleting task:', error);
        showToast('حدث خطأ أثناء حذف المهمة', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * إنشاء مهمة جديدة (نسخة محسّنة)
 */
async function createTask() {
    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const priority = document.getElementById('taskPriority').value;
    const dueDate = document.getElementById('taskDueDate').value;
    const assignees = Array.from(document.getElementById('taskAssignees').selectedOptions).map(opt => opt.value);
    
    if (!title || !dueDate) {
        showToast('يرجى ملء جميع الحقول المطلوبة', 'warning');
        return;
    }
    
    try {
        showLoading();
        
        // إنشاء المهمة في السيرفر
        const response = await axios.post(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASKS}`, {
            title,
            description,
            priority,
            dueDate: new Date(dueDate).toISOString(),
            assignees
        });
        
        showToast(MESSAGES.SUCCESS.TASK_CREATED, 'success');
        
        // إغلاق الـ Modal وإعادة تعيين النموذج أولاً
        const modalInstance = bootstrap.Modal.getInstance(document.getElementById('createTaskModal'));
        if (modalInstance) modalInstance.hide();
        document.getElementById('createTaskForm').reset();
        
        // تحديث المهام محليًا فورًا (عرض فوري)
        const newTask = response.data || {
            title,
            description,
            priority,
            dueDate,
            assignees,
            status: 'todo',
            comments: [],
        };
        
        allTasks.unshift(newTask);
        filteredTasks = [...allTasks];
        displayTasks();
        
        // تحميل البيانات من السيرفر في الخلفية لتحديث فعلي
        loadData();
        
    } catch (error) {
        console.error('Error creating task:', error);
        showToast('حدث خطأ أثناء إنشاء المهمة', 'error');
    } finally {
        hideLoading();
    }
}


const taskModalEl = document.getElementById('taskModal');
let taskModalInstance = null;
if (taskModalEl) {
    taskModalInstance = new bootstrap.Modal(taskModalEl, { backdrop: 'static', keyboard: false });
    window.taskModalInstance = taskModalInstance;
}

async function onUpdateTask(e, taskId, payload) {
    if (e) { e.preventDefault(); e.stopPropagation && e.stopPropagation(); }
    try {
        await apiUpdateTask(taskId, payload); // تأكد من وجود الدالة
        if (typeof viewTaskDetails === 'function') await viewTaskDetails(taskId);
        if (typeof loadData === 'function') {
            try { await loadData(); } catch (err) { console.warn(err); }
        }
        showToast && showToast('تم التحديث', 'success');
    } catch (err) {
        showToast && showToast('فشل التحديث', 'danger');
        console.error(err);
    }
}

/**
 * إرسال المهمة (للموظف) - API call
 */
async function apiSubmitTask(taskId) {
    return await axios.post(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.TASK_SUBMIT(taskId)}`);
}

/**
 * إرسال المهمة (للموظف)
 */
async function submitTask(taskId, payload) {
  try {
    await apiSubmitTask(taskId, payload);
    showToast && showToast('تم الإرسال', 'success');
    try {
      if (typeof loadData === 'function') await loadData();
    } catch (err) {
      console.warn('loadData failed after submit', err); // لا تعرض Toast خطأ
    }
    if (typeof viewTaskDetails === 'function') await viewTaskDetails(taskId);
  } catch (err) {
    showToast && showToast('فشل الإرسال', 'danger');
    console.error(err);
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
    
    // Filters
    document.getElementById('statusFilter').addEventListener('change', applyFilters);
    document.getElementById('priorityFilter').addEventListener('change', applyFilters);
    document.getElementById('clearFiltersBtn').addEventListener('click', clearFilters);
    
    // Add Task Button
    const addTaskBtn = document.getElementById('addTaskBtn');
    if (addTaskBtn) {
        addTaskBtn.addEventListener('click', function() {
            const modal = new bootstrap.Modal(document.getElementById('createTaskModal'));
            modal.show();
        });
    }
    
    // Save Task Button
    document.getElementById('saveTaskBtn').addEventListener('click', createTask);
}

// --- New Global Function ---
function shouldShowDeadline(task) {
  const hideStatuses = ['submitted', 'done', 'rejected'];
  return !(task && hideStatuses.includes((task.status || '').toString()));
}
window.shouldShowDeadline = shouldShowDeadline;
