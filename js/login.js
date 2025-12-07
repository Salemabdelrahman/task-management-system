/**
 * ========================================
 * Login Page Script
 * ========================================
 * معالجة صفحة تسجيل الدخول
 */

document.addEventListener('DOMContentLoaded', function() {
    // التحقق: إذا كان مسجل دخول، redirect للـ dashboard
    auth.requireGuest();

    // عناصر الصفحة
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const rememberMeCheckbox = document.getElementById('rememberMe');
    const togglePasswordBtn = document.getElementById('togglePassword');
    const toggleIcon = document.getElementById('toggleIcon');
    const loginBtn = document.getElementById('loginBtn');
    const loginBtnText = document.getElementById('loginBtnText');
    const loginBtnLoading = document.getElementById('loginBtnLoading');
    const errorAlert = document.getElementById('errorAlert');
    const errorMessage = document.getElementById('errorMessage');
    const forgotPasswordLink = document.getElementById('forgotPasswordLink');

    /**
     * Toggle Password Visibility
     */
    togglePasswordBtn.addEventListener('click', function() {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        
        // تغيير الأيقونة
        if (type === 'text') {
            toggleIcon.classList.remove('fa-eye');
            toggleIcon.classList.add('fa-eye-slash');
        } else {
            toggleIcon.classList.remove('fa-eye-slash');
            toggleIcon.classList.add('fa-eye');
        }
    });

    /**
     * Form Submission
     */
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();

        // إخفاء رسائل الخطأ السابقة
        hideError();

        // التحقق من البيانات
        if (!validateForm()) {
            return;
        }

        // الحصول على البيانات
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const rememberMe = rememberMeCheckbox.checked;

        // تعطيل الزر وعرض Loading
        setLoading(true);

        try {
            // محاولة تسجيل الدخول
            const result = await auth.login(email, password, rememberMe);

            if (result.success) {
                // نجح تسجيل الدخول
                showSuccess(MESSAGES.SUCCESS.LOGIN);
                
                // الانتقال للـ Dashboard بعد ثانية
                setTimeout(() => {
                    window.location.href = 'dashboard.html';
                }, 1000);
            }
        } catch (error) {
            // فشل تسجيل الدخول
            console.error('Login failed:', error);
            
            let errorMsg = MESSAGES.ERROR.GENERIC;
            
            if (error.response) {
                if (error.response.status === 401) {
                    errorMsg = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
                } else if (error.response.data && error.response.data.message) {
                    errorMsg = error.response.data.message;
                }
            } else if (error.request) {
                errorMsg = MESSAGES.ERROR.NETWORK;
            }
            
            showError(errorMsg);
            setLoading(false);
        }
    });

    /**
     * Forgot Password Link
     */
    forgotPasswordLink.addEventListener('click', function(e) {
        e.preventDefault();
        alert('ميزة استعادة كلمة المرور قيد التطوير');
    });

    /**
     * Quick Login Buttons (للتجربة)
     */
    document.addEventListener('click', function(e) {
        if (e.target.closest('.demo-accounts')) {
            const text = e.target.textContent;
            
            if (text.includes('admin@example.com')) {
                emailInput.value = 'admin@example.com';
                passwordInput.value = 'admin';
            } else if (text.includes('ahmed@example.com')) {
                emailInput.value = 'ahmed@example.com';
                passwordInput.value = 'password';
            } else if (text.includes('viewer@example.com')) {
                emailInput.value = 'viewer@example.com';
                passwordInput.value = 'viewer';
            }
        }
    });

    /**
     * التحقق من صحة النموذج
     */
    function validateForm() {
        let isValid = true;

        // التحقق من البريد الإلكتروني
        if (!emailInput.value.trim()) {
            emailInput.classList.add('is-invalid');
            isValid = false;
        } else if (!isValidEmail(emailInput.value.trim())) {
            emailInput.classList.add('is-invalid');
            isValid = false;
        } else {
            emailInput.classList.remove('is-invalid');
            emailInput.classList.add('is-valid');
        }

        // التحقق من كلمة المرور
        if (!passwordInput.value) {
            passwordInput.classList.add('is-invalid');
            isValid = false;
        } else {
            passwordInput.classList.remove('is-invalid');
            passwordInput.classList.add('is-valid');
        }

        return isValid;
    }

    /**
     * التحقق من صحة البريد الإلكتروني
     */
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * عرض/إخفاء Loading
     */
    function setLoading(loading) {
        if (loading) {
            loginBtn.disabled = true;
            loginBtnText.classList.add('d-none');
            loginBtnLoading.classList.remove('d-none');
        } else {
            loginBtn.disabled = false;
            loginBtnText.classList.remove('d-none');
            loginBtnLoading.classList.add('d-none');
        }
    }

    /**
     * عرض رسالة خطأ
     */
    function showError(message) {
        errorMessage.textContent = message;
        errorAlert.classList.remove('d-none');
        
        // Scroll للأعلى
        errorAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    /**
     * إخفاء رسالة الخطأ
     */
    function hideError() {
        errorAlert.classList.add('d-none');
    }

    /**
     * عرض رسالة نجاح
     */
    function showSuccess(message) {
        // يمكن استخدام مكتبة Toast هنا
        console.log('Success:', message);
        
        // عرض alert بسيط
        const successAlert = document.createElement('div');
        successAlert.className = 'alert alert-success position-fixed top-0 start-50 translate-middle-x mt-3';
        successAlert.style.zIndex = '9999';
        successAlert.innerHTML = `
            <i class="fas fa-check-circle me-2"></i>
            ${message}
        `;
        document.body.appendChild(successAlert);
        
        setTimeout(() => {
            successAlert.remove();
        }, 3000);
    }

    /**
     * إزالة validation classes عند الكتابة
     */
    emailInput.addEventListener('input', function() {
        this.classList.remove('is-invalid', 'is-valid');
    });

    passwordInput.addEventListener('input', function() {
        this.classList.remove('is-invalid', 'is-valid');
    });

    /**
     * Enter key في حقل البريد ينقل للباسورد
     */
    emailInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            passwordInput.focus();
        }
    });

    // Focus على حقل البريد عند تحميل الصفحة
    emailInput.focus();
});
