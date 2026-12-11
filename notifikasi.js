import { supabase } from './supabase-client.js';
import { requireRole } from './auth.js';
import { showSuccess, showError, showInfo, stislaConfirm } from './assets/stisla/js/alerts.js';

document.addEventListener('DOMContentLoaded', async () => {
    // Pastikan hanya admin yang bisa mengakses halaman ini
    const user = await requireRole('ADMIN');
    if (!user) return;

    const notificationList = document.getElementById('notification-list');
    const clearButton = document.getElementById('clear-notifications');
    const markAllReadButton = document.getElementById('mark-all-read');

    // Helper function untuk mark as read (Supabase untouched)
    async function markAsRead(notificationId, userId) {
        try {
            const { error } = await supabase.from('notification_reads').upsert({
                notification_id: notificationId,
                user_id: userId
            }, {
                onConflict: 'notification_id,user_id',
                ignoreDuplicates: true
            });

            if (error) {
                console.error('Gagal menandai notifikasi:', error);
                return false;
            }
            return true;
        } catch (error) {
            console.error('Error marking notification as read:', error);
            return false;
        }
    }

    // Helper function untuk delete notification (Supabase untouched)
    async function deleteNotification(notificationId) {
        try {
            await supabase
                .from('notification_reads')
                .delete()
                .eq('notification_id', notificationId);

            const { error } = await supabase
                .from('notifications')
                .delete()
                .eq('id', notificationId);

            if (error) {
                console.error('Gagal menghapus notifikasi:', error);
                showError('Gagal menghapus notifikasi: ' + error.message);
                return false;
            }
            return true;
        } catch (error) {
            console.error('Error deleting notification:', error);
            showError('Error menghapus notifikasi: ' + error.message);
            return false;
        }
    }

    async function renderNotifications() {
        notificationList.innerHTML = `
            <div class="card">
                <div class="card__body flex items-center justify-center gap-3 py-10">
                    <div class="selinggo-spinner"></div>
                    <span class="text-sm text-muted-foreground">Memuat notifikasi...</span>
                </div>
            </div>
        `;

        try {
            const { data: notifications, error } = await supabase.rpc('get_user_notifications', {
                user_id_param: user.id
            });

            if (error) throw error;

            notificationList.innerHTML = '';

            if (!notifications || notifications.length === 0) {
                notificationList.innerHTML = `
                    <div class="card">
                        <div class="card__body selinggo-empty">
                            <span class="icon-box icon-box--neutral icon-box--lg">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18.75 9.71v-.705C18.75 5.136 15.726 2 12 2S5.25 5.136 5.25 9.005v.705a4.4 4.4 0 0 1-.692 2.375L3.45 13.81c-1.011 1.575-.239 3.716 1.52 4.214a25.8 25.8 0 0 0 14.06 0c1.759-.498 2.531-2.639 1.52-4.213l-1.108-1.725a4.4 4.4 0 0 1-.693-2.375Z"/><path stroke-linecap="round" d="M7.5 19c.655 1.748 2.422 3 4.5 3s3.845-1.252 4.5-3"/></g></svg>
                            </span>
                            <h3 class="selinggo-empty__title">Tidak ada notifikasi</h3>
                            <p class="selinggo-empty__desc">Semua pemberitahuan sistem dan pembayaran pelanggan akan tampil di sini.</p>
                        </div>
                    </div>
                `;
                return;
            }

            notifications.forEach((notif) => {
                const item = document.createElement('div');
                item.className = `selinggo-list-item ${!notif.is_read ? 'selinggo-list-item--unread' : ''}`;
                item.dataset.id = notif.id;
                item.dataset.url = notif.url || '#';
                item.dataset.isRead = notif.is_read;

                item.innerHTML = `
                    <div class="flex items-start gap-3 flex-1 min-w-0">
                        <span class="icon-box ${notif.is_read ? 'icon-box--neutral' : 'icon-box--primary'} shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18.75 9.71v-.705C18.75 5.136 15.726 2 12 2S5.25 5.136 5.25 9.005v.705a4.4 4.4 0 0 1-.692 2.375L3.45 13.81c-1.011 1.575-.239 3.716 1.52 4.214a25.8 25.8 0 0 0 14.06 0c1.759-.498 2.531-2.639 1.52-4.213l-1.108-1.725a4.4 4.4 0 0 1-.693-2.375Z"/><path stroke-linecap="round" d="M7.5 19c.655 1.748 2.422 3 4.5 3s3.845-1.252 4.5-3"/></g></svg>
                        </span>
                        <div class="flex-1 min-w-0 cursor-pointer notification-content">
                            <div class="flex items-center flex-wrap gap-2">
                                <span class="font-semibold text-sm">${notif.title}</span>
                                ${!notif.is_read ? '<span class="badge badge--soft badge--primary">Baru</span>' : '<span class="badge badge--soft badge--neutral">Dibaca</span>'}
                            </div>
                            <p class="text-sm text-muted-foreground mt-1">${notif.body}</p>
                            <p class="text-xs text-muted-foreground mt-2">${new Date(notif.created_at).toLocaleString('id-ID')}</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        ${!notif.is_read ? `
                            <button type="button" class="mark-read-btn button button--soft button--primary button--icon-only button--sm" title="Tandai sudah dibaca" aria-label="Tandai sudah dibaca">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m5 13l4 4L19 7"/></svg>
                            </button>
                        ` : ''}
                        <button type="button" class="delete-btn button button--soft button--danger button--icon-only button--sm" title="Hapus notifikasi" aria-label="Hapus notifikasi">
                            <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5" d="M20.5 6h-17m15.333 2.5l-.46 6.9c-.177 2.654-.265 3.981-1.13 4.79c-.865.81-2.195.81-4.856.81h-.774c-2.66 0-3.99 0-4.856-.81c-.865-.809-.953-2.136-1.13-4.79l-.46-6.9M9.5 11l.5 5m4.5-5l-.5 5"/></svg>
                        </button>
                    </div>
                `;

                const content = item.querySelector('.notification-content');
                content.addEventListener('click', async () => {
                    if (item.dataset.isRead === 'false') {
                        await markAsRead(item.dataset.id, user.id);
                    }
                    if (item.dataset.url !== '#') {
                        window.location.href = item.dataset.url;
                    }
                });

                const markReadBtn = item.querySelector('.mark-read-btn');
                if (markReadBtn) {
                    markReadBtn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        await markAsRead(item.dataset.id, user.id);
                        renderNotifications();
                    });
                }

                const deleteBtn = item.querySelector('.delete-btn');
                deleteBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    if (await stislaConfirm('Hapus notifikasi ini?', { title: 'Hapus Notifikasi', confirmText: 'Ya, Hapus', variant: 'danger' })) {
                        await deleteNotification(item.dataset.id);
                        renderNotifications();
                    }
                });

                notificationList.appendChild(item);
            });
        } catch (error) {
            notificationList.innerHTML = `
                <div class="selinggo-callout selinggo-callout--danger">
                    Gagal memuat notifikasi: ${error.message}
                </div>
            `;
            console.error(error);
        }
    }

    markAllReadButton.addEventListener('click', async () => {
        if (await stislaConfirm('Tandai semua notifikasi sebagai sudah dibaca?', { title: 'Tandai Semua Dibaca', confirmText: 'Ya, Tandai', variant: 'primary' })) {
            try {
                const { data: unreadNotifications, error: fetchError } = await supabase.rpc('get_user_notifications', {
                    user_id_param: user.id
                });

                if (fetchError) throw fetchError;

                const unreadIds = unreadNotifications
                    .filter((notif) => !notif.is_read)
                    .map((notif) => notif.id);

                if (unreadIds.length > 0) {
                    const readRecords = unreadIds.map((notificationId) => ({
                        notification_id: notificationId,
                        user_id: user.id
                    }));

                    const { error: insertError } = await supabase
                        .from('notification_reads')
                        .upsert(readRecords, {
                            onConflict: 'notification_id,user_id',
                            ignoreDuplicates: true
                        });

                    if (insertError) throw insertError;

                    renderNotifications();
                    showSuccess('Semua notifikasi telah ditandai sebagai sudah dibaca.');
                } else {
                    showInfo('Tidak ada notifikasi yang belum dibaca.');
                }
            } catch (error) {
                console.error('Error marking all as read:', error);
                showError('Gagal menandai semua sebagai dibaca: ' + error.message);
            }
        }
    });

    clearButton.addEventListener('click', async () => {
        if (await stislaConfirm('PERHATIAN: Ini akan menghapus SEMUA notifikasi Anda secara permanen. Lanjutkan?', { title: 'Hapus Semua Notifikasi', confirmText: 'Ya, Hapus Semua', variant: 'danger' })) {
            try {
                const { data: userNotifications, error: fetchError } = await supabase.rpc('get_user_notifications', {
                    user_id_param: user.id
                });

                if (fetchError) throw fetchError;

                if (userNotifications.length > 0) {
                    const notificationIds = userNotifications.map((notif) => notif.id);

                    await supabase
                        .from('notification_reads')
                        .delete()
                        .in('notification_id', notificationIds);

                    const { error: deleteError } = await supabase
                        .from('notifications')
                        .delete()
                        .or(`recipient_user_id.eq.${user.id},and(recipient_role.eq.ADMIN,recipient_user_id.is.null)`);

                    if (deleteError) throw deleteError;

                    renderNotifications();
                    showSuccess('Semua notifikasi telah dihapus.');
                } else {
                    showInfo('Tidak ada notifikasi untuk dihapus.');
                }
            } catch (error) {
                console.error('Error deleting all notifications:', error);
                showError('Gagal menghapus semua notifikasi: ' + error.message);
            }
        }
    });

    renderNotifications();
});
