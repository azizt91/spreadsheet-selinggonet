// profile.js (Supabase Version - Stisla v3 Meridian UI, Supabase logic untouched)
import { supabase } from './supabase-client.js';
import { requireRole } from './auth.js';
import { showSuccess, showError, showWarning, showInfo, stislaConfirm } from './assets/stisla/js/alerts.js';

document.addEventListener('DOMContentLoaded', async () => {
    let currentAdminData = null;
    let currentUser = null;

    const profileAvatar = document.getElementById('profileAvatar');
    const adminName = document.getElementById('adminName');
    const adminEmail = document.getElementById('adminEmail');
    const saveBtn = document.getElementById('save-btn');
    const cancelBtn = document.getElementById('cancel-btn');
    const editNama = document.getElementById('edit-nama');
    const editUser = document.getElementById('edit-user');
    const editPassword = document.getElementById('edit-password');
    const logoutBtn = document.getElementById('logout-btn');

    try {
        const user = await requireRole('ADMIN');
        if (!user) return;
        currentUser = user;
    } catch (error) {
        console.error('Authentication error:', error);
        return;
    }

    async function loadUserProfile() {
        showSkeletonLoading();
        try {
            if (!currentUser) throw new Error('User not authenticated.');

            const { data: profile, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', currentUser.id)
                .single();

            if (error) throw new Error(error.message);
            if (!profile) throw new Error('Profil tidak ditemukan');

            currentAdminData = profile;
            populateViewMode(currentAdminData);
            populateEditMode(currentAdminData);
        } catch (error) {
            console.error('Error loading profile:', error);
            adminName.textContent = 'Gagal Memuat';
            adminEmail.textContent = 'Silakan coba lagi';
        } finally {
            hideSkeletonLoading();
        }
    }

    async function handlePhotoUpload(event) {
        const file = event.target.files[0];
        if (!file || !currentUser) return;

        showInfo('Mengunggah foto...');

        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${currentUser.id}-${Date.now()}.${fileExt}`;
            const filePath = `${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(filePath, file, {
                    cacheControl: '3600',
                    upsert: true
                });
            if (uploadError) throw uploadError;

            const { data } = supabase.storage
                .from('avatars')
                .getPublicUrl(filePath);
            if (!data.publicUrl) throw new Error('Tidak bisa mendapatkan URL publik.');

            const { error: updateError } = await supabase
                .from('profiles')
                .update({ photo_url: data.publicUrl })
                .eq('id', currentUser.id);
            if (updateError) throw updateError;

            showSuccess('Foto profil berhasil diperbarui!');
            await loadUserProfile();
        } catch (error) {
            console.error('Error uploading photo:', error);
            showError(`Gagal mengunggah foto: ${error.message}`);
        }
    }

    async function saveChanges() {
        if (!currentAdminData || !currentUser) {
            showError('Data admin tidak lengkap untuk disimpan.');
            return;
        }

        const newNama = editNama.value.trim();
        const newPassword = editPassword.value.trim();
        const newEmail = editUser.value.trim();

        if (!newNama || !newEmail) {
            showWarning('Nama Lengkap dan Email tidak boleh kosong.');
            return;
        }

        if (newPassword && newPassword.length < 6) {
            showWarning('Password baru harus minimal 6 karakter.');
            return;
        }

        saveBtn.textContent = 'Menyimpan...';
        saveBtn.disabled = true;

        try {
            const { error: profileError } = await supabase
                .from('profiles')
                .update({ full_name: newNama })
                .eq('id', currentUser.id);
            if (profileError) throw profileError;

            const authUpdateData = {};
            if (newEmail && newEmail !== currentUser.email) {
                authUpdateData.email = newEmail;
            }
            if (newPassword) {
                authUpdateData.password = newPassword;
            }

            if (Object.keys(authUpdateData).length > 0) {
                const { error: authError } = await supabase.auth.updateUser(authUpdateData);
                if (authError) {
                    await supabase
                        .from('profiles')
                        .update({ full_name: currentAdminData.full_name })
                        .eq('id', currentUser.id);
                    throw new Error(`Gagal memperbarui email/password: ${authError.message}`);
                }
            }

            showSuccess('Profil berhasil diperbarui!');
            await loadUserProfile();
        } catch (error) {
            console.error('Error saving profile:', error);
            showError(`Gagal menyimpan: ${error.message}`);
        } finally {
            saveBtn.textContent = 'Simpan Perubahan';
            saveBtn.disabled = false;
        }
    }

    function populateViewMode(data) {
        adminName.textContent = data.full_name || 'Nama Admin';
        adminEmail.textContent = currentUser?.email || 'email@example.com';

        const photoUrl = data.photo_url;
        if (photoUrl && photoUrl.startsWith('http')) {
            profileAvatar.style.backgroundImage = `url("${photoUrl}")`;
            profileAvatar.style.backgroundColor = 'transparent';
            profileAvatar.innerHTML = '';
        } else {
            const initials = (data.full_name || 'A').charAt(0).toUpperCase();
            profileAvatar.style.backgroundImage = 'none';
            profileAvatar.style.backgroundColor = 'var(--color-primary)';
            profileAvatar.innerHTML = `<span style="color: #fff; font-size: 2.25rem; font-weight: 700;">${initials}</span>`;
        }
    }

    function populateEditMode(data) {
        editNama.value = data.full_name || '';
        editUser.value = currentUser?.email || '';
        editPassword.value = '';
    }

    function showSkeletonLoading() {
        adminName.textContent = 'Memuat...';
        adminEmail.textContent = '...';
        profileAvatar.classList.add('selinggo-skeleton');
        profileAvatar.innerHTML = '';
    }

    function hideSkeletonLoading() {
        profileAvatar.classList.remove('selinggo-skeleton');
    }

    async function handleLogout() {
        if (await stislaConfirm('Yakin ingin keluar dari aplikasi?', { title: 'Konfirmasi Keluar', confirmText: 'Ya, Keluar', variant: 'danger' })) {
            try {
                const { error } = await supabase.auth.signOut();
                if (error) console.error('Logout error:', error);
                window.location.href = 'index.html';
            } catch (error) {
                console.error('Logout error:', error);
                window.location.href = 'index.html';
            }
        }
    }

    cancelBtn.addEventListener('click', () => {
        if (currentAdminData) {
            populateEditMode(currentAdminData);
        }
    });
    saveBtn.addEventListener('click', saveChanges);
    if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);

    const avatarContainer = document.getElementById('avatarContainer');
    const avatarUploadInput = document.getElementById('avatarUpload');
    if (avatarContainer && avatarUploadInput) {
        avatarContainer.addEventListener('click', () => avatarUploadInput.click());
        avatarUploadInput.addEventListener('change', handlePhotoUpload);
    }

    await loadUserProfile();
});
