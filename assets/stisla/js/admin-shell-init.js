// Shared Admin Shell Initializer (Topbar Profile, Logout, Notification Badge)
// Runs alongside each page's own module without touching Supabase backend logic.

import { supabase } from '../../../supabase-client.js';
import { initLogout } from '../../../auth.js';
import { initNotificationBadge } from '../../../notification-badge.js';

document.addEventListener('DOMContentLoaded', async () => {
  initLogout('dashboard-logout-btn');
  initLogout('sidebar-logout-btn');

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || !session.user) return;

    const user = session.user;
    initNotificationBadge(user.id);

    const userEmail = document.getElementById('user-email');
    const topbarUserName = document.getElementById('topbar-user-name');
    const topbarUserHead = document.getElementById('topbarUserHead');
    const userAvatarImg = document.getElementById('user-avatar-img');
    const userAvatarFallback = document.getElementById('user-avatar-fallback');

    if (userEmail) userEmail.textContent = user.email || '';

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, photo_url')
      .eq('id', user.id)
      .maybeSingle();

    const displayName = (profile && profile.full_name) ? profile.full_name : 'Admin';
    const initials = displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || 'A';

    if (topbarUserName) topbarUserName.textContent = displayName;
    if (topbarUserHead) topbarUserHead.textContent = displayName;
    if (userAvatarFallback) userAvatarFallback.textContent = initials;

    if (profile && profile.photo_url && userAvatarImg) {
      userAvatarImg.src = profile.photo_url;
      userAvatarImg.classList.remove('avatar__image--hidden');
    }
  } catch (err) {
    console.warn('Admin shell topbar init warning:', err.message);
  }
});
