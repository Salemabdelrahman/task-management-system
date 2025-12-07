/**
 * ========================================
 * Utility Functions
 * ========================================
 * وظائف مساعدة عامة للاستخدام في جميع الصفحات
 */

/**
 * تنسيق التاريخ
 */
function formatDate(dateString, includeTime = false) {
    if (!dateString) return '-';
    
    const date = new Date(dateString);
    
    if (isNaN(date.getTime())) return '-';
    
    const options = {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    };
    
    if (includeTime) {
        options.hour = '2-digit';
        options.minute = '2-digit';
    }
    
    return date.toLocaleString('ar-EG', options);
}

/**
 * حساب الأيام المتبقية
 */
function getDaysRemaining(dueDate) {
    if (!dueDate) return null;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);
    
    const timeDiff = due.getTime() - today.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
    
    return daysDiff;
}

/**
 * الحصول على نص حالة المهمة
 */
function getStatusText(status) {
    return STATUS_TEXT[status] || status;
}

/**
 * الحصول على نص الأولوية
 */
function getPriorityText(priority) {
    return PRIORITY_TEXT[priority] || priority;
}

/**
 * الحصول على نص الدور
 */
function getRoleText(role) {
    return ROLE_TEXT[role] || role;
}

/**
 * الحصول على لون حالة المهمة
 */
function getTaskStatusColor(task) {
    const daysRemaining = getDaysRemaining(task.dueDate);
    
    if (task.status === TASK_STATUS.DONE) {
        return 'status-done';
    }
    if (task.status === TASK_STATUS.PENDING_APPROVAL) {
        return 'status-pending_approval';
    }
    if (task.status === TASK_STATUS.REJECTED) {
        return 'status-rejected';
    }
    if (task.status === TASK_STATUS.IN_PROGRESS) {
        return 'status-in_progress';
    }
    
    // للمهام المسندة - حسب الوقت المتبقي
    if (daysRemaining !== null) {
        if (daysRemaining < 0) return 'status-overdue';
        if (daysRemaining === 0) return 'status-overdue';
    }
    
    return 'status-assigned';
}

/**
 * الحصول على لون الأولوية
 */
function getPriorityColor(priority) {
    const colors = {
        [TASK_PRIORITY.LOW]: 'priority-low',
        [TASK_PRIORITY.MEDIUM]: 'priority-medium',
        [TASK_PRIORITY.HIGH]: 'priority-high',
        [TASK_PRIORITY.URGENT]: 'priority-urgent'
    };
    return colors[priority] || 'priority-medium';
}

/**
 * الحصول على أسماء المكلفين
 */
function getAssigneeNames(assignees) {
    if (!assignees || !Array.isArray(assignees) || assignees.length === 0) {
        return 'غير مسند';
    }
    
    return assignees.map(a => a.name || a.email).join(', ');
}

/**
 * تنسيق حجم الملف
 */
function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Escape HTML لمنع XSS
 */
function escapeHtml(text) {
    if (!text) return '';
    
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    
    return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * عرض Toast Notification
 */
function showToast(message, type = 'success') {
    const toastContainer = document.getElementById('toastContainer') || createToastContainer();
    
    const toastId = 'toast-' + Date.now();
    const iconMap = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };
    
    const bgMap = {
        success: 'bg-success',
        error: 'bg-danger',
        warning: 'bg-warning',
        info: 'bg-info'
    };
    
    const toast = document.createElement('div');
    toast.id = toastId;
    toast.className = `toast align-items-center text-white ${bgMap[type]} border-0`;
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">
                <i class="fas ${iconMap[type]} me-2"></i>
                ${escapeHtml(message)}
            </div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    
    toastContainer.appendChild(toast);
    
    const bsToast = new bootstrap.Toast(toast, { delay: 3000 });
    bsToast.show();
    
    toast.addEventListener('hidden.bs.toast', () => {
        toast.remove();
    });
}

/**
 * إنشاء Toast Container
 */
function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container position-fixed top-0 end-0 p-3';
    container.style.zIndex = '9999';
    document.body.appendChild(container);
    return container;
}

/**
 * عرض Loading Overlay
 */
function showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.classList.remove('d-none');
    }
}

/**
 * إخفاء Loading Overlay
 */
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.classList.add('d-none');
    }
}

/**
 * تأكيد الحذف
 */
function confirmDelete(message) {
    return confirm(message || MESSAGES.CONFIRM.DELETE_TASK);
}

/**
 * Debounce Function
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * التحقق من صحة البريد الإلكتروني
 */
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * التحقق من صحة رقم الهاتف
 */
function isValidPhone(phone) {
    const phoneRegex = /^[0-9]{10,15}$/;
    return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''));
}

/**
 * نسخ النص للحافظة
 */
async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        showToast('تم النسخ بنجاح', 'success');
        return true;
    } catch (err) {
        console.error('Failed to copy:', err);
        showToast('فشل النسخ', 'error');
        return false;
    }
}

/**
 * تحميل ملف
 */
function downloadFile(url, filename) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

/**
 * الحصول على Query Parameters
 */
function getQueryParams() {
    const params = {};
    const searchParams = new URLSearchParams(window.location.search);
    for (const [key, value] of searchParams) {
        params[key] = value;
    }
    return params;
}

/**
 * تحديث URL بدون Reload
 */
function updateURL(params) {
    const url = new URL(window.location);
    Object.keys(params).forEach(key => {
        if (params[key]) {
            url.searchParams.set(key, params[key]);
        } else {
            url.searchParams.delete(key);
        }
    });
    window.history.pushState({}, '', url);
}

/**
 * Truncate Text
 */
function truncateText(text, maxLength) {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

/**
 * Generate Random ID
 */
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Group Array by Key
 */
function groupBy(array, key) {
    return array.reduce((result, item) => {
        const group = item[key];
        if (!result[group]) {
            result[group] = [];
        }
        result[group].push(item);
        return result;
    }, {});
}

/**
 * Sort Array by Key
 */
function sortBy(array, key, order = 'asc') {
    return array.sort((a, b) => {
        const aVal = a[key];
        const bVal = b[key];
        
        if (order === 'asc') {
            return aVal > bVal ? 1 : -1;
        } else {
            return aVal < bVal ? 1 : -1;
        }
    });
}

/**
 * Filter Array
 */
function filterArray(array, filters) {
    return array.filter(item => {
        return Object.keys(filters).every(key => {
            if (!filters[key]) return true;
            return item[key] === filters[key];
        });
    });
}

/**
 * Search in Array
 */
function searchArray(array, searchTerm, keys) {
    if (!searchTerm) return array;
    
    const term = searchTerm.toLowerCase();
    
    return array.filter(item => {
        return keys.some(key => {
            const value = item[key];
            if (!value) return false;
            return value.toString().toLowerCase().includes(term);
        });
    });
}

/**
 * حساب النسبة المئوية
 */
function calculatePercentage(value, total) {
    if (!total || total === 0) return 0;
    return Math.round((value / total) * 100);
}

/**
 * الحصول على اللون حسب النسبة
 */
function getColorByPercentage(percentage) {
    if (percentage >= 80) return 'success';
    if (percentage >= 50) return 'warning';
    return 'danger';
}

/**
 * تحويل Object إلى FormData
 */
function objectToFormData(obj) {
    const formData = new FormData();
    
    Object.keys(obj).forEach(key => {
        if (obj[key] !== null && obj[key] !== undefined) {
            if (obj[key] instanceof File) {
                formData.append(key, obj[key]);
            } else if (Array.isArray(obj[key])) {
                obj[key].forEach(item => {
                    formData.append(`${key}[]`, item);
                });
            } else {
                formData.append(key, obj[key]);
            }
        }
    });
    
    return formData;
}

/**
 * Retry Function
 */
async function retry(fn, retries = 3, delay = 1000) {
    try {
        return await fn();
    } catch (error) {
        if (retries <= 0) throw error;
        
        await new Promise(resolve => setTimeout(resolve, delay));
        return retry(fn, retries - 1, delay);
    }
}

// Export للاستخدام في ملفات أخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        formatDate,
        getDaysRemaining,
        getStatusText,
        getPriorityText,
        getRoleText,
        getTaskStatusColor,
        getPriorityColor,
        getAssigneeNames,
        formatFileSize,
        escapeHtml,
        showToast,
        showLoading,
        hideLoading,
        confirmDelete,
        debounce,
        isValidEmail,
        isValidPhone,
        copyToClipboard,
        downloadFile,
        getQueryParams,
        updateURL,
        truncateText,
        generateId,
        groupBy,
        sortBy,
        filterArray,
        searchArray,
        calculatePercentage,
        getColorByPercentage,
        objectToFormData,
        retry
    };
}
