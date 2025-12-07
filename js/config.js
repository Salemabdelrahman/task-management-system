/**
 * ========================================
 * Configuration File
 * ========================================
 * يحتوي على جميع الإعدادات الأساسية للتطبيق
 */

// Demo Mode flag (for GitHub Pages or static hosting)
const DEMO_MODE = true;

// API Configuration
// const API_CONFIG = {
//     // Base URL للـ Laravel Backend
//     // للتطوير المحلي:
//     BASE_URL: 'http://localhost:8000/api/v1',
    
//     // للإنتاج (Production) - حدّث قبل الرفع:
//     // BASE_URL: 'https://anjz1.com/api/v1',  // إذا استخدمت subdirectory
//     // أو
//     // BASE_URL: 'https://api.anjz1.com/api/v1',  // إذا استخدمت subdomain
    
//     // Timeout للـ requests (بالميلي ثانية)
//     TIMEOUT: 30000,
    
//     // Headers افتراضية
//     HEADERS: {
//         'Content-Type': 'application/json',
//         'Accept': 'application/json',
//     }
// };

const API_CONFIG = {
    // في وضع الديمو، نخليها فارغة لمنع أي اتصال خارجي
    BASE_URL: (typeof DEMO_MODE !== 'undefined' && DEMO_MODE) ? '' : 'https://anjz1.com/api/api/v1',
    TIMEOUT: 30000,
    HEADERS: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    }
};


// Storage Keys
const STORAGE_KEYS = {
    AUTH_TOKEN: 'auth_token',
    USER_DATA: 'user_data',
    REMEMBER_ME: 'remember_me',
    THEME: 'theme_preference'
};

// User Roles
const USER_ROLES = {
    ADMIN: 'admin',
    USER: 'user',
    VIEWER: 'viewer'
};

// Task Status
const TASK_STATUS = {
    TODO: 'todo',
    ASSIGNED: 'assigned',
    IN_PROGRESS: 'in_progress',
    PENDING_APPROVAL: 'pending_approval',
    DONE: 'done',
    REJECTED: 'rejected',
    OVERDUE: 'overdue'
};

// Task Priority
const TASK_PRIORITY = {
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high',
    URGENT: 'urgent'
};

// Status Text (Arabic)
const STATUS_TEXT = {
    [TASK_STATUS.TODO]: 'مطلوبة',
    [TASK_STATUS.ASSIGNED]: 'مسندة',
    [TASK_STATUS.IN_PROGRESS]: 'تحت الإجراء',
    [TASK_STATUS.PENDING_APPROVAL]: 'في انتظار الموافقة',
    [TASK_STATUS.DONE]: 'مكتملة',
    [TASK_STATUS.REJECTED]: 'مرفوضة',
    [TASK_STATUS.OVERDUE]: 'متأخرة'
};

// Priority Text (Arabic)
const PRIORITY_TEXT = {
    [TASK_PRIORITY.LOW]: 'منخفضة',
    [TASK_PRIORITY.MEDIUM]: 'متوسطة',
    [TASK_PRIORITY.HIGH]: 'عالية',
    [TASK_PRIORITY.URGENT]: 'عاجلة'
};

// Role Text (Arabic)
const ROLE_TEXT = {
    [USER_ROLES.ADMIN]: 'مدير',
    [USER_ROLES.USER]: 'موظف',
    [USER_ROLES.VIEWER]: 'مشاهد'
};

// App Settings
const APP_SETTINGS = {
    APP_NAME: 'نظام إدارة المهام',
    VERSION: '1.0.0',
    ITEMS_PER_PAGE: 10,
    MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
    ALLOWED_FILE_TYPES: ['image/*', 'application/pdf', '.doc', '.docx', '.xls', '.xlsx'],
    DATE_FORMAT: 'YYYY-MM-DD',
    DATETIME_FORMAT: 'YYYY-MM-DD HH:mm:ss'
};

// API Endpoints
const API_ENDPOINTS = {
    // Auth
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
    REGISTER: '/auth/register',
    
    // Users
    USERS: '/users',
    USER_BY_ID: (id) => `/users/${id}`,
    
    // Tasks
    TASKS: '/tasks',
    TASK_BY_ID: (id) => `/tasks/${id}`,
    TASK_COMMENTS: (id) => `/tasks/${id}/comments`,
    TASK_ASSIGN: (id) => `/tasks/${id}/assign`,
    TASK_UNASSIGN: (id) => `/tasks/${id}/unassign`,
    TASK_SUBMIT: (id) => `/tasks/${id}/submit`,
    
    // Files
    FILES: '/files',
    FILE_UPLOAD: '/files/upload',
    FILE_BY_ID: (id) => `/files/${id}`,
    FILE_DOWNLOAD: (id) => `/files/${id}`,
    
    // Notifications
    NOTIFICATIONS: '/notifications',
    NOTIFICATION_BY_ID: (id) => `/notifications/${id}`,
    
    // Reports
    REPORTS_TASKS_BY_STATUS: '/reports/tasks-by-status',
    REPORTS_TASKS_BY_USER: '/reports/tasks-by-user',
    REPORTS_FILES_COUNT: '/reports/files-count',
    REPORTS_RECENT_ACTIVITY: '/reports/recent-activity'
};

// Messages
const MESSAGES = {
    SUCCESS: {
        LOGIN: 'تم تسجيل الدخول بنجاح',
        LOGOUT: 'تم تسجيل الخروج بنجاح',
        TASK_CREATED: 'تم إنشاء المهمة بنجاح',
        TASK_UPDATED: 'تم تحديث المهمة بنجاح',
        TASK_DELETED: 'تم حذف المهمة بنجاح',
        USER_CREATED: 'تم إضافة الموظف بنجاح',
        USER_UPDATED: 'تم تحديث بيانات الموظف بنجاح',
        USER_DELETED: 'تم حذف الموظف بنجاح',
        FILE_UPLOADED: 'تم رفع الملف بنجاح',
        FILE_DELETED: 'تم حذف الملف بنجاح',
        COMMENT_ADDED: 'تم إضافة التعليق بنجاح'
    },
    ERROR: {
        GENERIC: 'حدث خطأ ما، يرجى المحاولة مرة أخرى',
        NETWORK: 'خطأ في الاتصال بالخادم',
        UNAUTHORIZED: 'غير مصرح لك بالوصول',
        VALIDATION: 'يرجى التحقق من البيانات المدخلة',
        NOT_FOUND: 'العنصر المطلوب غير موجود',
        SERVER: 'خطأ في الخادم',
        TIMEOUT: 'انتهت مهلة الطلب'
    },
    CONFIRM: {
        DELETE_TASK: 'هل أنت متأكد من حذف هذه المهمة؟',
        DELETE_USER: 'هل أنت متأكد من حذف هذا الموظف؟',
        DELETE_FILE: 'هل أنت متأكد من حذف هذا الملف؟',
        LOGOUT: 'هل أنت متأكد من تسجيل الخروج؟'
    }
};

// Export للاستخدام في ملفات أخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        DEMO_MODE,
        API_CONFIG,
        STORAGE_KEYS,
        USER_ROLES,
        TASK_STATUS,
        TASK_PRIORITY,
        STATUS_TEXT,
        PRIORITY_TEXT,
        ROLE_TEXT,
        APP_SETTINGS,
        API_ENDPOINTS,
        MESSAGES
    };
}
