/**
 * ========================================
 * Files Library Page Script
 * ========================================
 */

let allFiles = [];
let filteredFiles = [];

document.addEventListener('DOMContentLoaded', async function() {
    // التحقق من تسجيل الدخول
    if (!auth.requireAuth()) return;
    
    const user = auth.getCurrentUser();
    
    // تحديث معلومات المستخدم
    updateUserInfo(user);
    
    // إخفاء إدارة الموظفين لغير الـ Admin
    setupPermissions(user);
    
    // تحميل البيانات
    await loadFiles();
    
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
 * إعداد الصلاحيات
 */
function setupPermissions(user) {
    if (user.role !== USER_ROLES.ADMIN) {
        const usersMenuItem = document.getElementById('usersMenuItem');
        if (usersMenuItem) usersMenuItem.style.display = 'none';
    }
}

/**
 * تحميل الملفات
 */
async function loadFiles() {
    try {
        showLoading();
        
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.FILES}`);
        const payload = response.data && Array.isArray(response.data.data) ? response.data.data : response.data;
        allFiles = Array.isArray(payload) ? payload : [];
        filteredFiles = [...allFiles];
        
        updateStats();
        displayFiles();
        
    } catch (error) {
        console.error('Error loading files:', error);
        showToast('حدث خطأ أثناء تحميل الملفات', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * تحديث الإحصائيات
 */
function updateStats() {
    // إجمالي الملفات
    document.getElementById('totalFiles').textContent = allFiles.length;
    
    // الحجم الإجمالي
    const totalSize = allFiles.reduce((sum, file) => sum + (file.size || 0), 0);
    document.getElementById('totalSize').textContent = formatFileSize(totalSize);
    
    // ملفات اليوم
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayFiles = allFiles.filter(file => {
        const fileDate = new Date(file.createdAt || file.created_at);
        fileDate.setHours(0, 0, 0, 0);
        return fileDate.getTime() === today.getTime();
    });
    document.getElementById('todayFiles').textContent = todayFiles.length;
}

/**
 * عرض الملفات
 */
function displayFiles() {
    const container = document.getElementById('filesList');
    const loadingState = document.getElementById('loadingState');
    const emptyState = document.getElementById('emptyState');
    
    loadingState.classList.add('d-none');
    
    if (filteredFiles.length === 0) {
        container.innerHTML = '';
        emptyState.classList.remove('d-none');
        return;
    }
    
    emptyState.classList.add('d-none');
    
    let html = '';
    
    filteredFiles.forEach(file => {
        const displayName = file.originalName || file.name || file.filename;
        const fileIcon = getFileIcon(displayName);
        const fileColor = getFileColor(displayName);
        
        // إذا كان الملف يحوي رابط عام، ضعه في data-file-url لتستخدمه بدون توكن
        const dataFileUrlAttr = file.url ? `data-file-url="${escapeHtml(file.url)}"` : '';
        const fileId = (file._id || file.id) || '';
        const fileNameAttr = escapeHtml(displayName);
        
        html += `
            <div class="col-12 col-md-6 col-lg-4">
                <div class="card h-100 hover-shadow">
                    <div class="card-body">
                        <div class="d-flex align-items-start gap-3 mb-3">
                            <div class="bg-${fileColor} bg-opacity-10 text-${fileColor} rounded d-flex align-items-center justify-content-center" style="width: 50px; height: 50px;">
                                <i class="fas ${fileIcon} fa-lg"></i>
                            </div>
                            <div class="flex-grow-1" style="min-width: 0;">
                                <h6 class="mb-1 text-truncate" title="${escapeHtml(displayName)}">
                                    ${escapeHtml(truncateText(displayName, 30))}
                                </h6>
                                ${file.task?.title ? `<span class="badge bg-light text-dark border small"><i class=\"fas fa-tasks me-1\"></i>${escapeHtml(truncateText(file.task.title, 24))}</span>` : ''}
                                <div class="mt-1"><small class="text-muted">${formatFileSize(file.size)}</small></div>
                            </div>
                        </div>
                        
                        ${file.description ? `
                            <p class="text-muted small mb-3">${escapeHtml(truncateText(file.description, 60))}</p>
                        ` : ''}
                        
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <small class="text-muted">
                                <i class="fas fa-user me-1"></i>
                                ${escapeHtml(file.uploadedBy?.name || 'غير معروف')}
                            </small>
                            <small class="text-muted">
                                ${formatDate(file.createdAt || file.created_at)}
                            </small>
                        </div>
                        
                        <div class="d-flex gap-2">
                            <!-- زر تنزيل محسن: يمرر id أو url واسم الملف -->
                            <button
                              type="button"
                              class="btn btn-sm btn-outline-primary flex-fill download-file-btn"
                              data-file-id="${fileId}"
                              ${dataFileUrlAttr}
                              data-file-name="${fileNameAttr}"
                            >
                                <i class="fas fa-download me-1"></i>
                                تحميل
                            </button>

                            <button class="btn btn-sm btn-outline-danger delete-file-btn" data-file-id="${file._id || file.id}">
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
    document.querySelectorAll('.delete-file-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const fileId = this.getAttribute('data-file-id');
            deleteFile(fileId);
        });
    });
}

/**
 * الحصول على أيقونة الملف
 */
function getFileIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    
    const icons = {
        // Images
        'jpg': 'fa-image',
        'jpeg': 'fa-image',
        'png': 'fa-image',
        'gif': 'fa-image',
        'svg': 'fa-image',
        'webp': 'fa-image',
        
        // Documents
        'pdf': 'fa-file-pdf',
        'doc': 'fa-file-word',
        'docx': 'fa-file-word',
        'xls': 'fa-file-excel',
        'xlsx': 'fa-file-excel',
        'ppt': 'fa-file-powerpoint',
        'pptx': 'fa-file-powerpoint',
        
        // Text
        'txt': 'fa-file-alt',
        'csv': 'fa-file-csv',
        
        // Archives
        'zip': 'fa-file-archive',
        'rar': 'fa-file-archive',
        '7z': 'fa-file-archive',
        
        // Code
        'html': 'fa-file-code',
        'css': 'fa-file-code',
        'js': 'fa-file-code',
        'json': 'fa-file-code',
        'php': 'fa-file-code',
        
        // Video
        'mp4': 'fa-file-video',
        'avi': 'fa-file-video',
        'mov': 'fa-file-video',
        
        // Audio
        'mp3': 'fa-file-audio',
        'wav': 'fa-file-audio',
    };
    
    return icons[ext] || 'fa-file';
}

/**
 * الحصول على لون الملف
 */
function getFileColor(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    
    const colors = {
        // Images
        'jpg': 'success', 'jpeg': 'success', 'png': 'success', 'gif': 'success', 'svg': 'success',
        
        // Documents
        'pdf': 'danger',
        'doc': 'primary', 'docx': 'primary',
        'xls': 'success', 'xlsx': 'success',
        'ppt': 'warning', 'pptx': 'warning',
        
        // Archives
        'zip': 'secondary', 'rar': 'secondary',
        
        // Code
        'html': 'info', 'css': 'info', 'js': 'info',
    };
    
    return colors[ext] || 'secondary';
}

/**
 * تطبيق الفلاتر
 */
function applyFilters() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const typeFilter = document.getElementById('typeFilter').value;
    
    filteredFiles = allFiles.filter(file => {
        const filename = file.originalName || file.name || file.filename || '';
        
        // Search
        if (searchTerm) {
            const searchFields = [
                filename,
                file.description || ''
            ].join(' ').toLowerCase();
            
            if (!searchFields.includes(searchTerm)) {
                return false;
            }
        }
        
        // Type
        if (typeFilter) {
            const ext = filename.split('.').pop().toLowerCase();
            
            if (typeFilter === 'image') {
                if (!['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext)) {
                    return false;
                }
            } else if (typeFilter === 'document') {
                if (!['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt'].includes(ext)) {
                    return false;
                }
            } else if (typeFilter === 'pdf') {
                if (ext !== 'pdf') {
                    return false;
                }
            } else if (typeFilter === 'other') {
                if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'pdf'].includes(ext)) {
                    return false;
                }
            }
        }
        
        return true;
    });
    
    displayFiles();
}

/**
 * مسح الفلاتر
 */
function clearFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('typeFilter').value = '';
    applyFilters();
}

/**
 * رفع ملف
 */
async function uploadFile() {
    const fileInput = document.getElementById('fileInput');
    const fileName = document.getElementById('fileName').value.trim();
    const fileDescription = document.getElementById('fileDescription').value.trim();
    
    if (!fileInput.files || fileInput.files.length === 0) {
        showToast('يرجى اختيار ملف', 'warning');
        return;
    }
    
    const file = fileInput.files[0];
    
    // التحقق من الحجم (10 MB)
    if (file.size > APP_SETTINGS.MAX_FILE_SIZE) {
        showToast('حجم الملف يجب أن يكون أقل من 10 MB', 'warning');
        return;
    }
    
    try {
        const uploadBtn = document.getElementById('uploadBtn');
        const progressBar = document.getElementById('uploadProgress');
        const progressBarInner = progressBar.querySelector('.progress-bar');
        const progressText = document.getElementById('progressText');
        
        uploadBtn.disabled = true;
        progressBar.classList.remove('d-none');
        
        const formData = new FormData();
        formData.append('file', file);
        if (fileName) formData.append('name', fileName);
        if (fileDescription) formData.append('description', fileDescription);
        
        const response = await axios.post(
            `${API_CONFIG.BASE_URL}${API_ENDPOINTS.FILE_UPLOAD}`,
            formData,
            {
                headers: {
                    'Content-Type': 'multipart/form-data'
                },
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    progressBarInner.style.width = percentCompleted + '%';
                    progressText.textContent = percentCompleted + '%';
                }
            }
        );
        
        showToast(MESSAGES.SUCCESS.FILE_UPLOADED, 'success');
        
        // إعادة تحميل البيانات
        await loadFiles();
        
        // إغلاق Modal وإعادة تعيين النموذج
        bootstrap.Modal.getInstance(document.getElementById('uploadModal')).hide();
        document.getElementById('uploadForm').reset();
        progressBar.classList.add('d-none');
        progressBarInner.style.width = '0%';
        uploadBtn.disabled = false;
        
    } catch (error) {
        console.error('Error uploading file:', error);
        showToast('حدث خطأ أثناء رفع الملف', 'error');
        
        document.getElementById('uploadBtn').disabled = false;
        document.getElementById('uploadProgress').classList.add('d-none');
    }
}

/**
 * حذف ملف
 */
async function deleteFile(fileId) {
    const file = allFiles.find(f => (f._id || f.id) === fileId);
    if (!file) return;
    
    const displayName = file.originalName || file.name || file.filename;
    if (!confirmDelete(`هل أنت متأكد من حذف الملف "${displayName}"؟`)) {
        return;
    }
    
    try {
        showLoading();
        
        await axios.delete(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.FILE_BY_ID(fileId)}`);
        
        showToast(MESSAGES.SUCCESS.FILE_DELETED, 'success');
        
        // إعادة تحميل البيانات
        await loadFiles();
        
    } catch (error) {
        console.error('Error deleting file:', error);
        showToast('حدث خطأ أثناء حذف الملف', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * دالة تنزيل عامة: تقبل fileId أو fileUrl وتحمّل الـ blob وتنفذ تنزيل
 */
async function downloadFileResource({ fileId, fileUrl, filename }) {
  try {
    showLoading();

    let resp;
    if (fileId) {
      // الأفضل استخدام Endpoint المصادَق لتنزيل الملف عبر الـ API
      const apiUrl = `${API_CONFIG.BASE_URL}${API_ENDPOINTS.FILE_DOWNLOAD(fileId)}`;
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
    
    // Type Filter
    document.getElementById('typeFilter').addEventListener('change', applyFilters);
    
    // Clear Filters
    document.getElementById('clearFiltersBtn').addEventListener('click', clearFilters);
    
    // Upload File Button
    document.getElementById('uploadFileBtn').addEventListener('click', function() {
        const modal = new bootstrap.Modal(document.getElementById('uploadModal'));
        modal.show();
    });
    
    // Upload Button
    document.getElementById('uploadBtn').addEventListener('click', uploadFile);
    
    // تنزيل الملف (التعامل العام عبر الزر الجديد)
    document.addEventListener('click', function(e) {
      const dlBtn = e.target.closest && e.target.closest('.download-file-btn');
      if (!dlBtn) return;

      const fileId = dlBtn.getAttribute('data-file-id');
      const fileUrl = dlBtn.getAttribute('data-file-url');
      const fileName = dlBtn.getAttribute('data-file-name');

      // إذا كان لدينا معرف الملف، استخدم API مباشرة وتجاهل أي URL عام
      if (fileId) {
        return downloadFileResource({
          fileId: fileId,
          fileUrl: null,
          filename: fileName || null
        });
      }
      // وإلا استخدم الرابط العام كخيار ثانٍ
      downloadFileResource({
        fileId: null,
        fileUrl: fileUrl || null,
        filename: fileName || null
      });
  });
    
    async function downloadFile(apiUrl, filename) {
      try {
        const resp = await axios.get(apiUrl, { responseType: 'blob' });
        const url = window.URL.createObjectURL(resp.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename || 'file';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      } catch (err) {
        showToast && showToast('خطأ عند تحميل الملف', 'danger');
        console.error('downloadFile error', err);
      }
    }
    window.downloadFile = downloadFile;
}
