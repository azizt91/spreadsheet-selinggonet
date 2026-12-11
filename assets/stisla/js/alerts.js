/**
 * Shared Stisla v3 Meridian Alert, Toast & Confirm Dialog Module
 * Uses native Stisla classes: .toast-region, .toast, .dialog, .icon-box, .button.
 * Automatically injects lightweight fallback styles on non-Stisla pages (e.g. customer portal).
 */

const VARIANT_META = {
    success: {
        title: 'Berhasil',
        toastClass: 'toast--success',
        iconBoxClass: 'icon-box--success',
        buttonClass: 'button--success',
        icon: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9.5"/><path stroke-linecap="round" stroke-linejoin="round" d="m8.5 12.5l2.2 2.2l4.8-5.2"/></g></svg>`
    },
    danger: {
        title: 'Gagal',
        toastClass: 'toast--danger',
        iconBoxClass: 'icon-box--danger',
        buttonClass: 'button--danger',
        icon: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9.5"/><path stroke-linecap="round" d="M12 7.75v5.25"/><circle cx="12" cy="16.25" r=".75" fill="currentColor" stroke="none"/></g></svg>`
    },
    warning: {
        title: 'Peringatan',
        toastClass: 'toast--warning',
        iconBoxClass: 'icon-box--warning',
        buttonClass: 'button--warning',
        icon: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.75"><path stroke-linejoin="round" d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path stroke-linecap="round" d="M12 9v4.5"/><circle cx="12" cy="16.75" r=".75" fill="currentColor" stroke="none"/></g></svg>`
    },
    info: {
        title: 'Informasi',
        toastClass: 'toast--info',
        iconBoxClass: 'icon-box--info',
        buttonClass: 'button--primary',
        icon: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9.5"/><path stroke-linecap="round" d="M12 11v5.5"/><circle cx="12" cy="8" r=".75" fill="currentColor" stroke="none"/></g></svg>`
    },
    primary: {
        title: 'Konfirmasi',
        toastClass: 'toast--primary',
        iconBoxClass: 'icon-box--primary',
        buttonClass: 'button--primary',
        icon: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9.5"/><path stroke-linecap="round" d="M9.75 9.5a2.25 2.25 0 1 1 3.3 2c-.7.38-1.05.84-1.05 1.75"/><circle cx="12" cy="16.5" r=".75" fill="currentColor" stroke="none"/></g></svg>`
    }
};

const CLOSE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" d="M18 6L6 18M6 6l12 12"/></svg>`;

function normalizeVariant(variant) {
    if (!variant) return 'info';
    const v = String(variant).toLowerCase();
    if (v === 'error' || v === 'danger') return 'danger';
    if (v === 'success') return 'success';
    if (v === 'warning' || v === 'warn') return 'warning';
    if (v === 'primary') return 'primary';
    return 'info';
}

function cleanMessage(message) {
    return String(message ?? '')
        .replace(/^\s*(?:✅|❌|⚠️|⚠|✓|ℹ️|🎉|🗑️)\s*/u, '')
        .trim();
}

function inferVariantFromMessage(message) {
    const raw = String(message ?? '').trim();
    const lower = raw.toLowerCase();
    if (raw.startsWith('✅') || raw.startsWith('✓') || lower.includes('berhasil')) return 'success';
    if (raw.startsWith('❌') || lower.includes('gagal') || lower.includes('error') || lower.includes('tidak valid') || lower.includes('tidak boleh') || lower.includes('tidak ditemukan') || lower.includes('ditolak')) return 'danger';
    if (raw.startsWith('⚠') || lower.includes('peringatan') || lower.includes('maksimal') || lower.includes('minimal') || lower.includes('kosong') || lower.includes('harus')) return 'warning';
    return 'info';
}

function ensureFallbackStyles() {
    if (document.getElementById('selinggo-alert-fallback')) return;
    if (document.querySelector('link[href*="assets/stisla/css/style.css"]')) return;

    const style = document.createElement('style');
    style.id = 'selinggo-alert-fallback';
    style.textContent = `
        .toast-region { position: fixed; top: 1rem; right: 1rem; z-index: 9999; display: flex; flex-direction: column; gap: 0.75rem; width: calc(100% - 2rem); max-width: 24rem; pointer-events: none; font-family: Inter, system-ui, -apple-system, sans-serif; }
        .toast { pointer-events: auto; display: grid; grid-template-columns: auto 1fr auto; align-items: start; column-gap: 0.75rem; padding: 0.9rem 1rem; border-radius: 0.75rem; background: #ffffff; color: #111827; border: 1px solid #e5e7eb; box-shadow: 0 12px 30px -10px rgba(0,0,0,0.22); }
        .toast__icon { width: 1.25rem; height: 1.25rem; display: inline-flex; align-items: center; justify-content: center; margin-top: 0.1rem; }
        .toast__icon svg { width: 100%; height: 100%; }
        .toast--success .toast__icon { color: #16a34a; }
        .toast--danger .toast__icon { color: #dc2626; }
        .toast--warning .toast__icon { color: #d97706; }
        .toast--info .toast__icon { color: #2563eb; }
        .toast--primary .toast__icon { color: #5324e0; }
        .toast__content { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
        .toast__header { font-size: 0.875rem; font-weight: 600; line-height: 1.25; }
        .toast__body { font-size: 0.8125rem; line-height: 1.45; color: #4b5563; white-space: pre-line; word-break: break-word; }
        .toast__close { width: 1.5rem; height: 1.5rem; border: 0; background: transparent; color: #6b7280; border-radius: 9999px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
        .toast__close:hover { background: #f3f4f6; color: #111827; }
        .dialog { position: fixed; inset: 0; z-index: 10000; display: none; align-items: center; justify-content: center; padding: 1rem; font-family: Inter, system-ui, -apple-system, sans-serif; }
        .dialog[data-state="open"] { display: flex; }
        .dialog__backdrop { position: absolute; inset: 0; background: rgba(15, 23, 42, 0.55); backdrop-filter: blur(4px); }
        .dialog__panel { position: relative; width: 100%; max-width: 26rem; margin: auto; }
        .dialog__content { background: #ffffff; color: #111827; border: 1px solid #e5e7eb; border-radius: 0.875rem; box-shadow: 0 20px 40px -12px rgba(0,0,0,0.28); overflow: hidden; }
        .dialog__header { padding: 1.25rem 1.25rem 0; display: flex; align-items: center; gap: 0.75rem; }
        .dialog__title { margin: 0; font-size: 1rem; font-weight: 600; line-height: 1.3; }
        .dialog__body { padding: 0.875rem 1.25rem 1.25rem; font-size: 0.875rem; line-height: 1.55; color: #4b5563; white-space: pre-line; word-break: break-word; }
        .dialog__footer { display: flex; justify-content: flex-end; gap: 0.5rem; padding: 0.875rem 1.25rem; background: #f9fafb; border-top: 1px solid #e5e7eb; }
        .dialog .icon-box { width: 2.25rem; height: 2.25rem; border-radius: 0.625rem; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .dialog .icon-box svg { width: 1.25rem; height: 1.25rem; }
        .dialog .icon-box--success { background: #dcfce7; color: #16a34a; }
        .dialog .icon-box--danger { background: #fee2e2; color: #dc2626; }
        .dialog .icon-box--warning { background: #fef3c7; color: #d97706; }
        .dialog .icon-box--info { background: #dbeafe; color: #2563eb; }
        .dialog .icon-box--primary { background: #ede9fe; color: #5324e0; }
        .dialog .button { display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; padding: 0.5rem 0.95rem; border-radius: 0.5rem; font-size: 0.8125rem; font-weight: 500; cursor: pointer; border: 1px solid transparent; }
        .dialog .button--outline { background: #ffffff; color: #374151; border-color: #d1d5db; }
        .dialog .button--outline:hover { background: #f3f4f6; }
        .dialog .button--primary { background: #5324e0; color: #ffffff; }
        .dialog .button--primary:hover { background: #4318c2; }
        .dialog .button--danger { background: #dc2626; color: #ffffff; }
        .dialog .button--danger:hover { background: #b91c1c; }
        .dialog .button--warning { background: #d97706; color: #ffffff; }
        .dialog .button--warning:hover { background: #b45309; }
        .dialog .button--success { background: #16a34a; color: #ffffff; }
        .dialog .button--success:hover { background: #15803d; }
    `;
    document.head.appendChild(style);
}

function getToastRegion() {
    ensureFallbackStyles();
    let region = document.getElementById('selinggo-toast-region');
    if (!region) {
        region = document.createElement('div');
        region.id = 'selinggo-toast-region';
        region.className = 'toast-region toast-region--top-end';
        region.setAttribute('aria-live', 'polite');
        region.setAttribute('aria-atomic', 'false');
        document.body.appendChild(region);
    }
    return region;
}

/**
 * Displays a Stisla-styled toast notification.
 */
export function showToast(message, options = {}) {
    const opts = typeof options === 'string' ? { variant: options } : (options || {});
    const variant = normalizeVariant(opts.variant || inferVariantFromMessage(message));
    const meta = VARIANT_META[variant] || VARIANT_META.info;
    const title = opts.title || meta.title;
    const bodyText = cleanMessage(message);
    const duration = typeof opts.duration === 'number'
        ? opts.duration
        : (variant === 'danger' || variant === 'warning' ? 5000 : 3500);

    const region = getToastRegion();
    const toast = document.createElement('div');
    toast.className = `toast ${meta.toastClass} selinggo-stisla-toast`;
    toast.setAttribute('role', variant === 'danger' ? 'alert' : 'status');

    toast.innerHTML = `
        <span class="toast__icon">${meta.icon}</span>
        <div class="toast__content">
            <div class="toast__header"></div>
            <div class="toast__body"></div>
        </div>
        <button type="button" class="toast__close" aria-label="Tutup notifikasi">${CLOSE_ICON}</button>
    `;

    toast.querySelector('.toast__header').textContent = title;
    toast.querySelector('.toast__body').textContent = bodyText;

    let timer = null;
    const dismiss = () => {
        if (timer) clearTimeout(timer);
        if (!toast.isConnected) return;
        toast.classList.add('is-leaving');
        setTimeout(() => toast.remove(), 160);
    };

    toast.querySelector('.toast__close').addEventListener('click', dismiss);

    if (duration > 0) {
        timer = setTimeout(dismiss, duration);
        toast.addEventListener('mouseenter', () => {
            if (timer) clearTimeout(timer);
        });
        toast.addEventListener('mouseleave', () => {
            timer = setTimeout(dismiss, 1800);
        });
    }

    region.appendChild(toast);
    return { dismiss };
}

export function showSuccess(message, title) {
    return showToast(message, { variant: 'success', title });
}

export function showError(message, title) {
    return showToast(message, { variant: 'danger', title });
}

export function showWarning(message, title) {
    return showToast(message, { variant: 'warning', title });
}

export function showInfo(message, title) {
    return showToast(message, { variant: 'info', title });
}

/**
 * Displays a Stisla-styled modal alert dialog (Promise<void>).
 */
export function stislaAlert(message, options = {}) {
    ensureFallbackStyles();
    const opts = typeof options === 'string' ? { variant: options } : (options || {});
    const variant = normalizeVariant(opts.variant || inferVariantFromMessage(message));
    const meta = VARIANT_META[variant] || VARIANT_META.info;
    const title = opts.title || meta.title;
    const okText = opts.okText || 'OK';
    const bodyText = cleanMessage(message);

    return new Promise((resolve) => {
        const dialog = document.createElement('div');
        dialog.className = 'dialog selinggo-stisla-dialog';
        dialog.setAttribute('role', 'alertdialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.dataset.state = 'open';

        dialog.innerHTML = `
            <div class="dialog__backdrop"></div>
            <div class="dialog__panel">
                <div class="dialog__content">
                    <div class="dialog__header selinggo-stisla-dialog__header">
                        <span class="icon-box ${meta.iconBoxClass}">${meta.icon}</span>
                        <h3 class="dialog__title"></h3>
                    </div>
                    <div class="dialog__body selinggo-stisla-dialog__body"></div>
                    <div class="dialog__footer">
                        <button type="button" class="button ${meta.buttonClass} selinggo-dialog-ok"></button>
                    </div>
                </div>
            </div>
        `;

        dialog.querySelector('.dialog__title').textContent = title;
        dialog.querySelector('.dialog__body').textContent = bodyText;
        const okBtn = dialog.querySelector('.selinggo-dialog-ok');
        okBtn.textContent = okText;

        const close = () => {
            document.removeEventListener('keydown', onKeyDown);
            dialog.remove();
            resolve();
        };

        const onKeyDown = (event) => {
            if (event.key === 'Escape' || event.key === 'Enter') {
                event.preventDefault();
                close();
            }
        };

        okBtn.addEventListener('click', close);
        dialog.querySelector('.dialog__backdrop').addEventListener('click', close);
        document.addEventListener('keydown', onKeyDown);
        document.body.appendChild(dialog);
        okBtn.focus();
    });
}

/**
 * Displays a Stisla-styled confirmation dialog (Promise<boolean>).
 */
export function stislaConfirm(message, options = {}) {
    ensureFallbackStyles();
    const opts = typeof options === 'string' ? { title: options } : (options || {});
    const bodyText = cleanMessage(message);
    const lower = bodyText.toLowerCase();

    const defaultVariant = (lower.includes('hapus') || lower.includes('delete') || lower.includes('reset') || lower.includes('logout') || lower.includes('keluar'))
        ? 'danger'
        : (lower.includes('batal') || lower.includes('hilang') || lower.includes('peringatan'))
            ? 'warning'
            : 'primary';

    const variant = normalizeVariant(opts.variant || defaultVariant);
    const meta = VARIANT_META[variant] || VARIANT_META.primary;
    const title = opts.title || (variant === 'danger' ? 'Konfirmasi Tindakan' : 'Konfirmasi');
    const confirmText = opts.confirmText || (lower.includes('hapus') ? 'Ya, Hapus' : (lower.includes('logout') || lower.includes('keluar')) ? 'Ya, Keluar' : 'Ya, Lanjutkan');
    const cancelText = opts.cancelText || 'Batal';

    return new Promise((resolve) => {
        const dialog = document.createElement('div');
        dialog.className = 'dialog selinggo-stisla-dialog';
        dialog.setAttribute('role', 'alertdialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.dataset.state = 'open';

        dialog.innerHTML = `
            <div class="dialog__backdrop"></div>
            <div class="dialog__panel">
                <div class="dialog__content">
                    <div class="dialog__header selinggo-stisla-dialog__header">
                        <span class="icon-box ${meta.iconBoxClass}">${meta.icon}</span>
                        <h3 class="dialog__title"></h3>
                    </div>
                    <div class="dialog__body selinggo-stisla-dialog__body"></div>
                    <div class="dialog__footer">
                        <button type="button" class="button button--outline button--neutral selinggo-dialog-cancel"></button>
                        <button type="button" class="button ${meta.buttonClass} selinggo-dialog-confirm"></button>
                    </div>
                </div>
            </div>
        `;

        dialog.querySelector('.dialog__title').textContent = title;
        dialog.querySelector('.dialog__body').textContent = bodyText;
        const cancelBtn = dialog.querySelector('.selinggo-dialog-cancel');
        const confirmBtn = dialog.querySelector('.selinggo-dialog-confirm');
        cancelBtn.textContent = cancelText;
        confirmBtn.textContent = confirmText;

        const close = (result) => {
            document.removeEventListener('keydown', onKeyDown);
            dialog.remove();
            resolve(result);
        };

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                close(false);
            }
        };

        cancelBtn.addEventListener('click', () => close(false));
        confirmBtn.addEventListener('click', () => close(true));
        dialog.querySelector('.dialog__backdrop').addEventListener('click', () => close(false));
        document.addEventListener('keydown', onKeyDown);
        document.body.appendChild(dialog);
        confirmBtn.focus();
    });
}
