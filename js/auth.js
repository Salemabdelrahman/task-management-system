/**
 * ========================================
 * Authentication Module (Frontend)
 * ========================================
 * يحتوي على جميع وظائف المصادقة والتحقق
 */

class AuthManager {
    constructor() {
        this.token = this.getToken();
        this.user = this.getUser();
        this.setupAxiosInterceptors();
    }

    /**
     * إعداد Axios Interceptors
     */
    setupAxiosInterceptors() {
        // Request Interceptor - إضافة Token لكل request
        axios.interceptors.request.use(
            (config) => {
                const token = this.getToken();
                if (token) {
                    config.headers.Authorization = `Bearer ${token}`;
                }
                return config;
            },
            (error) => {
                return Promise.reject(error);
            }
        );

        // Response Interceptor - معالجة الأخطاء
        axios.interceptors.response.use(
            (response) => response,
            (error) => {
                if (error && error.response) {
                    switch (error.response.status) {
                        case 401:
                            this.logout();
                            window.location.href = 'index.html';
                            break;
                        case 403:
                            this.showError('ليس لديك صلاحية للقيام بهذا الإجراء');
                            break;
                        case 404:
                            this.showError(MESSAGES.ERROR.NOT_FOUND);
                            break;
                        case 422:
                            this.showError(MESSAGES.ERROR.VALIDATION);
                            break;
                        case 500:
                            this.showError(MESSAGES.ERROR.SERVER);
                            break;
                        default:
                            this.showError(MESSAGES.ERROR.GENERIC);
                    }
                } else if (error && error.request) {
                    this.showError(MESSAGES.ERROR.NETWORK);
                } else if (error) {
                    this.showError(error.message || MESSAGES.ERROR.GENERIC);
                }
                return Promise.reject(error);
            }
        );
    }

    /**
     * تسجيل الدخول
     */
    async login(email, password, rememberMe = false) {
        try {
            // DEMO_MODE: نفّذ تسجيل دخول محلي بدون أي طلب شبكة
            const DEMO = (typeof window !== 'undefined' && typeof window.DEMO_MODE !== 'undefined') ? window.DEMO_MODE : (typeof DEMO_MODE !== 'undefined' && DEMO_MODE);
            if (DEMO) {
                // حسابات ديمو افتراضية متطابقة مع mock-api.js
                const demoUsers = [
                    { id: 'u-admin', name: 'مدير النظام', email: 'admin@example.com', role: USER_ROLES.ADMIN },
                    { id: 'u-user1', name: 'موظف تجريبي', email: 'user@example.com', role: USER_ROLES.USER },
                    { id: 'u-view', name: 'مشاهد', email: 'viewer@example.com', role: USER_ROLES.VIEWER },
                ];
                const user = demoUsers.find(u => u.email === email);

                if (!user) {
                    throw new Error('بيانات الدخول غير صحيحة في وضع الديمو');
                }
                const token = 'demo-token-' + user.id + '-' + Math.random().toString(36).slice(2);

                // مزامنة التوكن مع mock-api.js عبر demo_tokens
                try {
                    const LS_TOKENS_KEY = 'demo_tokens';
                    let map = {};
                    const raw = localStorage.getItem(LS_TOKENS_KEY);
                    if (raw) {
                        try {
                            map = JSON.parse(raw) || {};
                        } catch (e) {
                            map = {};
                        }
                    }
                    map[token] = user.id;
                    localStorage.setItem(LS_TOKENS_KEY, JSON.stringify(map));
                } catch (e) {
                    console.error('Failed to sync demo token with mock API map', e);
                }

                this.setToken(token);
                this.setUser(user);

                if (rememberMe) {
                    localStorage.setItem(STORAGE_KEYS.REMEMBER_ME, 'true');
                } else {
                    localStorage.removeItem(STORAGE_KEYS.REMEMBER_ME);
                }

                return { success: true, user };
            }
            const response = await axios.post(
                `${API_CONFIG.BASE_URL}${API_ENDPOINTS.LOGIN}`,
                { email, password },
                { timeout: API_CONFIG.TIMEOUT }
            );

            const { token, user } = response.data;

            this.setToken(token);
            this.setUser(user);
            
            if (rememberMe) {
                localStorage.setItem(STORAGE_KEYS.REMEMBER_ME, 'true');
            } else {
                localStorage.removeItem(STORAGE_KEYS.REMEMBER_ME);
            }

            return { success: true, user };
        } catch (error) {
            console.error('Login error:', error);
            throw error;
        }
    }

    /**
     * تسجيل الخروج
     */
    async logout() {
        try {
            const DEMO = (typeof window !== 'undefined' && typeof window.DEMO_MODE !== 'undefined') ? window.DEMO_MODE : (typeof DEMO_MODE !== 'undefined' && DEMO_MODE);
            if (DEMO) {
                // بدون شبكة
                return;
            }
            if (this.token) {
                await axios.post(
                    `${API_CONFIG.BASE_URL}${API_ENDPOINTS.LOGOUT}`,
                    {},
                    { timeout: 5000 }
                ).catch(() => {});
            }
        } finally {
            this.clearAuth();
        }
    }

    /**
     * التحقق من تسجيل الدخول
     */
    isAuthenticated() {
        return !!this.token && !!this.user;
    }

    /**
     * الحصول على المستخدم الحالي
     */
    getCurrentUser() {
        return this.user;
    }

    /**
     * التحقق من الصلاحيات
     */
    hasRole(role) {
        return this.user && this.user.role === role;
    }

    /**
     * التحقق من صلاحية Admin
     */
    isAdmin() {
        return this.hasRole(USER_ROLES.ADMIN);
    }

    /**
     * التحقق من صلاحية User
     */
    isUser() {
        return this.hasRole(USER_ROLES.USER);
    }

    /**
     * التحقق من صلاحية Viewer
     */
    isViewer() {
        return this.hasRole(USER_ROLES.VIEWER);
    }

    /**
     * حفظ Token
     */
    setToken(token) {
        this.token = token;
        localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
    }

    /**
     * الحصول على Token
     */
    getToken() {
        if (!this.token) {
            this.token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
        }
        return this.token;
    }

    /**
     * حفظ بيانات المستخدم
     */
    setUser(user) {
        this.user = user;
        localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(user));
    }

    /**
     * الحصول على بيانات المستخدم
     */
    getUser() {
        if (!this.user) {
            const userData = localStorage.getItem(STORAGE_KEYS.USER_DATA);
            if (userData) {
                try {
                    this.user = JSON.parse(userData);
                } catch (e) {
                    console.error('Error parsing user data:', e);
                    this.user = null;
                }
            }
        }
        return this.user;
    }

    /**
     * مسح بيانات المصادقة
     */
    clearAuth() {
        this.token = null;
        this.user = null;
        localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER_DATA);
    }

    /**
     * التحقق من الجلسة
     */
    async checkSession() {
        if (!this.isAuthenticated()) {
            return false;
        }

        try {
            const DEMO = (typeof window !== 'undefined' && typeof window.DEMO_MODE !== 'undefined') ? window.DEMO_MODE : (typeof DEMO_MODE !== 'undefined' && DEMO_MODE);
            if (DEMO) {
                // اعتبر الجلسة صالحة واعد نفس المستخدم المخزن
                const user = this.getUser();
                if (user) return true;
                return false;
            }
            const response = await axios.get(
                `${API_CONFIG.BASE_URL}${API_ENDPOINTS.ME}`,
                { timeout: 5000 }
            );
            this.setUser(response.data);
            return true;
        } catch (error) {
            console.error('Session check failed:', error);
            this.clearAuth();
            return false;
        }
    }

    /**
     * حماية الصفحات - redirect إذا لم يكن مسجل دخول
     */
    requireAuth() {
        if (!this.isAuthenticated()) {
            window.location.href = 'index.html';
            return false;
        }
        return true;
    }

    /**
     * منع الوصول للصفحات إذا كان مسجل دخول
     */
    requireGuest() {
        if (this.isAuthenticated()) {
            window.location.href = 'dashboard.html';
            return false;
        }
        return true;
    }

    /**
     * عرض رسالة خطأ
     */
    showError(message) {
        console.error(message);
    }

    /**
     * تحديث بيانات المستخدم
     */
    updateUser(userData) {
        if (this.user) {
            this.user = { ...this.user, ...userData };
            this.setUser(this.user);
        }
    }
}

// إنشاء instance واحد
const auth = new AuthManager();

// Export للاستخدام في ملفات أخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = auth;
}
