/**
 * Notifications Handler - Shared across all pages
 * يتم تحميله تلقائياً في جميع الصفحات
 */

// تحميل الإشعارات عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', function() {
    if (auth && auth.isAuthenticated()) {
        loadNotifications();
        // تم إيقاف التحديث التلقائي بناءً على طلبك
        // setInterval(loadNotifications, 10000);
    }
});

/**
 * تحميل الإشعارات
 */
async function loadNotifications() {
    try {
        const response = await axios.get(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.NOTIFICATIONS}`);
        const notifications = response.data.data || [];
        updateNotificationsBadge(notifications);
    } catch (error) {
        console.error('Error loading notifications:', error);
        // Don't show error to user for notification loading failures
    }
}

/**
 * تحديث badge الإشعارات
 */
function updateNotificationsBadge(notifications) {
    const badge = document.getElementById('notificationsBadge');
    const list = document.getElementById('notificationsList');
    if (!badge) return;

    const unread = notifications.filter(n => !n.read_at);
    const read = notifications.filter(n => !!n.read_at);

    // Badge shows only unread count
    const unreadCount = unread.length;
    badge.textContent = String(unreadCount);
    if (unreadCount > 0) {
        badge.classList.remove('d-none');
    } else {
        badge.classList.add('d-none');
    }

    // Render dropdown: unread first, then recent read
    if (list) {
        let html = '';

        const renderItem = (notification, isUnread) => `
            <li>
                <a class="dropdown-item notification-item ${isUnread ? 'fw-semibold' : 'text-muted'} ${isUnread ? '' : 'bg-light'}" href="#"
                   data-notification-id="${notification.id}"
                   data-redirect-url="${notification.redirect_url || '#'}"
                   ${isUnread ? `onclick="handleNotificationClick(event, '${notification.id}', '${notification.redirect_url || '#'}'); return false;"` : ''}
                >
                    <div class="d-flex align-items-start gap-2">
                        <i class="fas fa-${getNotificationIcon(notification.type)} ${isUnread ? 'text-primary' : 'text-secondary'} mt-1"></i>
                        <div class="flex-grow-1">
                            <p class="mb-1 small ${isUnread ? 'fw-semibold' : ''}">${escapeHtml(notification.title || 'إشعار')}</p>
                            <p class="mb-1 small ${isUnread ? '' : 'text-muted'}">${escapeHtml(notification.message)}</p>
                            <small class="text-muted">${formatNotificationDate(notification.created_at)}</small>
                        </div>
                    </div>
                </a>
            </li>`;

        // Unread (up to 5)
        unread.slice(0, 5).forEach(n => { html += renderItem(n, true); });

        // If there are more unread, show counter
        if (unread.length > 5) {
            html += `
                <li><hr class="dropdown-divider"></li>
                <li>
                    <div class="dropdown-item text-center text-primary small">
                        ${unread.length - 5} إشعار غير مقروء إضافي
                    </div>
                </li>`;
        }

        // Separator then last 5 read items
        if (read.length > 0) {
            html += `<li><hr class="dropdown-divider"></li>`;
            read.slice(0, 5).forEach(n => { html += renderItem(n, false); });
        }

        // Footer: mark all as read button
        html += `
            <li><hr class="dropdown-divider"></li>
            <li>
                <button class="dropdown-item text-center text-success small" onclick="markAllAsRead()">
                    <i class="fas fa-check-double me-1"></i>
                    تعليم الكل كمقروء
                </button>
            </li>`;

        list.innerHTML = html || '<div class="text-center text-muted py-3 small">لا توجد إشعارات</div>';
    }
}

/**
 * الحصول على أيقونة الإشعار حسب النوع
 */
function getNotificationIcon(type) {
    const icons = {
        'comment': 'comment',
        'status': 'sync-alt',
        'file': 'file-upload',
        'task': 'tasks',
        'default': 'bell'
    };
    return icons[type] || icons.default;
}

/**
 * تنسيق تاريخ الإشعار
 */
function formatNotificationDate(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'الآن';
    if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
    if (diffHours < 24) return `منذ ${diffHours} ساعة`;
    if (diffDays < 7) return `منذ ${diffDays} يوم`;
    
    return date.toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

/**
 * تعليم إشعار كمقروء
 */
async function markAsRead(notificationId) {
    try {
        await axios.put(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.NOTIFICATIONS}/${notificationId}`, {
            read: true
        });

        // بعد التحديث، أعد تحميل الإشعارات لتحديث العداد والقائمة
        await loadNotifications();
    } catch (error) {
        console.error('Error marking notification as read:', error);
    }
}


/**
 * تعليم جميع الإشعارات كمقروءة
 */
async function markAllAsRead() {
    try {
        await axios.put(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.NOTIFICATIONS}/mark-all-read`);
        
        // إعادة تحميل الإشعارات
        await loadNotifications();
        
        showToast('تم تعليم جميع الإشعارات كمقروءة', 'success');
    } catch (error) {
        console.error('Error marking all notifications as read:', error);
        showToast('حدث خطأ أثناء تحديث الإشعارات', 'error');
    }
}

let notificationsOpened = false;

document.getElementById('notificationsDropdown')?.addEventListener('click', () => {
    // افتح القائمة فقط بدون أي تغيير على حالة الإشعارات
    if (!notificationsOpened) {
        notificationsOpened = true;
    }
});


async function handleNotificationClick(event, notificationId, redirectUrl) {
    event.preventDefault();
    try {
        await markAsRead(notificationId);
        await loadNotifications();
        if (redirectUrl && redirectUrl !== '#') {
            window.location.href = redirectUrl; // 👈 توجيه المستخدم
        }
    } catch (error) {
        console.error('Error handling notification click:', error);
    }
}


/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
        .toString()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
