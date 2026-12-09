// login.js (Supabase version)
import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const errorMessage = document.getElementById('error-message');

    // Check if a user is already logged in and redirect them
    supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
            handleRedirect(session.user);
        } 
    });

    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const submitButton = event.target.querySelector('button[type="submit"]');
        errorMessage.textContent = '';
        errorMessage.classList.add('hidden');

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        setButtonLoading(submitButton, true);

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: email,
                password: password,
            });

            if (error) {
                throw new Error(error.message);
            }

            if (data.user) {
                await handleRedirect(data.user);
            }

        } catch (error) {
            errorMessage.textContent = 'Email atau password salah. Silakan coba lagi.';
            errorMessage.classList.remove('hidden');
        } finally {
            setButtonLoading(submitButton, false);
        }
    });

    async function handleRedirect(user) {
        console.log("DEBUG: Attempting to fetch profile for user ID:", user.id);

        try {
            // TEMPORARY DEBUGGING: Fetch profile without .single() to see what happens
            const { data: profiles, error } = await supabase
                .from('profiles')
                .select('*') // Select all columns for more info
                .eq('id', user.id);

            console.log("DEBUG: Query result data:", profiles);
            console.log("DEBUG: Query error object:", error);

            if (error) {
                throw new Error(`Supabase query failed: ${error.message}`);
            }

            if (!profiles || profiles.length === 0) {
                throw new Error('KRITIS: Login berhasil, tapi tidak ada profil yang cocok di database untuk pengguna ini.');
            }
            
            if (profiles.length > 1) {
                 throw new Error('KRITIS: Ditemukan lebih dari satu profil untuk ID pengguna yang sama. Data tidak konsisten.');
            }

            const profile = profiles[0];
            console.log("DEBUG: Found profile:", profile);

            // Redirect based on the role from the profiles table
            if (profile.role === 'ADMIN') {
                window.location.href = 'dashboard.html';
            } else if (profile.role === 'USER') {
                window.location.href = 'pelanggan_dashboard.html';
            } else {
                errorMessage.textContent = 'Peran pengguna tidak dikenali.';
                errorMessage.classList.remove('hidden');
            }
        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.classList.remove('hidden');
            console.error("DEBUG: Error during handleRedirect:", error);
            // If fetching profile fails, sign the user out to be safe
            await supabase.auth.signOut();
        }
    }

    function setButtonLoading(button, loading) {
        const span = button.querySelector('span');
        if (!span) return;

        if (loading) {
            button.disabled = true;
            span.textContent = 'Memproses...';
            button.style.opacity = '0.75';
        } else {
            button.disabled = false;
            span.innerHTML = `
                Masuk
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 12h16m0 0l-6-6m6 6l-6 6" />
                </svg>
            `;
            button.style.opacity = '';
        }
    }
});
