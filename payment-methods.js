// payment-methods.js - Payment Methods Management (CRUD - Stisla v3 Meridian UI, Supabase untouched)
import { supabase } from './supabase-client.js';

export default class PaymentMethodsManager {
    constructor() {
        this.currentMethod = null;
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.loadPaymentMethods();
    }

    initializeEventListeners() {
        document.getElementById('payment-methods-back-btn')?.addEventListener('click', () => {
            window.location.href = 'profile.html';
        });

        document.getElementById('payment-form-back-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.hideFormView();
        });

        document.getElementById('add-payment-btn')?.addEventListener('click', () => {
            this.showAddForm();
        });

        document.getElementById('pm-save-btn')?.addEventListener('click', () => {
            this.savePaymentMethod();
        });

        document.getElementById('pm-cancel-btn')?.addEventListener('click', () => {
            this.hideFormView();
        });

        document.getElementById('pm-delete-btn')?.addEventListener('click', () => {
            this.deletePaymentMethod();
        });
    }

    showPaymentMethodsView() {
        document.getElementById('payment-methods-view')?.classList.remove('hidden');
        document.getElementById('payment-method-form-view')?.classList.add('hidden');
        document.getElementById('payment-methods-header')?.classList.remove('hidden');
        document.getElementById('payment-form-header')?.classList.add('hidden');
    }

    hidePaymentMethodsView() {
        window.location.href = 'profile.html';
    }

    showAddForm() {
        this.resetForm();
        document.getElementById('payment-form-title').textContent = 'Tambah Bank Baru';
        const heading = document.getElementById('payment-form-heading');
        if (heading) heading.textContent = 'Tambah Bank / E-Wallet Baru';
        document.getElementById('pm-delete-btn').classList.add('hidden');
        document.getElementById('payment-methods-view').classList.add('hidden');
        document.getElementById('payment-method-form-view').classList.remove('hidden');
        document.getElementById('payment-methods-header')?.classList.add('hidden');
        document.getElementById('payment-form-header')?.classList.remove('hidden');
    }

    showEditForm(method) {
        this.currentMethod = method;
        document.getElementById('pm-id').value = method.id;
        document.getElementById('pm-bank-name').value = method.bank_name;
        document.getElementById('pm-account-number').value = method.account_number;
        document.getElementById('pm-account-holder').value = method.account_holder;
        document.getElementById('pm-sort-order').value = method.sort_order || '';
        document.getElementById('pm-is-active').checked = method.is_active;

        document.getElementById('payment-form-title').textContent = 'Edit Bank';
        const heading = document.getElementById('payment-form-heading');
        if (heading) heading.textContent = `Edit ${method.bank_name}`;
        document.getElementById('pm-delete-btn').classList.remove('hidden');

        document.getElementById('payment-methods-view').classList.add('hidden');
        document.getElementById('payment-method-form-view').classList.remove('hidden');
        document.getElementById('payment-methods-header')?.classList.add('hidden');
        document.getElementById('payment-form-header')?.classList.remove('hidden');
    }

    hideFormView() {
        document.getElementById('payment-method-form-view').classList.add('hidden');
        document.getElementById('payment-methods-view').classList.remove('hidden');
        document.getElementById('payment-methods-header')?.classList.remove('hidden');
        document.getElementById('payment-form-header')?.classList.add('hidden');
        this.resetForm();
    }

    resetForm() {
        document.getElementById('pm-id').value = '';
        document.getElementById('pm-bank-name').value = '';
        document.getElementById('pm-account-number').value = '';
        document.getElementById('pm-account-holder').value = '';
        document.getElementById('pm-sort-order').value = '';
        document.getElementById('pm-is-active').checked = true;
        this.currentMethod = null;
    }

    async loadPaymentMethods() {
        const container = document.getElementById('payment-methods-list');
        if (container) {
            container.innerHTML = Array(3).fill(0).map(() => `
                <div class="col-span-12 sm:col-span-6 xl:col-span-4">
                    <div class="card card--stat"><div class="card__body">
                        <div class="selinggo-skeleton" style="width: 50%; height: 1.25rem;"></div>
                        <div class="selinggo-skeleton" style="width: 75%; height: 1.5rem;"></div>
                        <div class="selinggo-skeleton" style="width: 40%; height: 0.875rem;"></div>
                    </div></div>
                </div>
            `).join('');
        }

        try {
            const { data, error } = await supabase
                .from('payment_methods')
                .select('*')
                .order('sort_order', { ascending: true });

            if (error) throw error;
            this.renderPaymentMethodsList(data || []);
        } catch (error) {
            console.error('Error loading payment methods:', error);
            this.showToast('Gagal memuat data payment methods', 'error');
        }
    }

    renderPaymentMethodsList(methods) {
        const container = document.getElementById('payment-methods-list');

        if (methods.length === 0) {
            container.innerHTML = `
                <div class="col-span-12">
                    <div class="card">
                        <div class="card__body selinggo-empty">
                            <span class="icon-box icon-box--neutral icon-box--lg">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="currentColor" d="M2 12c0-3.771 0-5.657 1.172-6.828S6.229 4 10 4h4c3.771 0 5.657 0 6.828 1.172S22 8.229 22 12s0 5.657-1.172 6.828S17.771 20 14 20h-4c-3.771 0-5.657 0-6.828-1.172S2 15.771 2 12" opacity=".5"/><path fill="currentColor" d="M2 10h20V8.5H2zm4 6.75a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75"/></svg>
                            </span>
                            <h3 class="selinggo-empty__title">Belum ada metode pembayaran</h3>
                            <p class="selinggo-empty__desc">Klik "Tambah Bank Baru" untuk menambahkan rekening atau e-wallet.</p>
                        </div>
                    </div>
                </div>
            `;
            return;
        }

        container.innerHTML = methods.map((method) => `
            <div class="col-span-12 sm:col-span-6 xl:col-span-4">
                <div class="card card--stat card--clickable" onclick="window.paymentMethodsManager.showEditForm(${JSON.stringify(method).replace(/"/g, '&quot;')})">
                    <div class="card__body">
                        <div class="flex items-center justify-between gap-2">
                            <span class="icon-box ${method.is_active ? 'icon-box--primary' : 'icon-box--neutral'} icon-box--lg">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="currentColor" d="M2 12c0-3.771 0-5.657 1.172-6.828S6.229 4 10 4h4c3.771 0 5.657 0 6.828 1.172S22 8.229 22 12s0 5.657-1.172 6.828S17.771 20 14 20h-4c-3.771 0-5.657 0-6.828-1.172S2 15.771 2 12" opacity=".5"/><path fill="currentColor" d="M2 10h20V8.5H2zm4 6.75a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75"/></svg>
                            </span>
                            <span class="badge badge--soft ${method.is_active ? 'badge--success' : 'badge--neutral'}">${method.is_active ? 'Aktif' : 'Nonaktif'}</span>
                        </div>
                        <div class="stat">
                            <div class="text-base font-semibold">${method.bank_name}</div>
                            <div class="text-lg font-bold selinggo-num">${method.account_number}</div>
                            <div class="text-xs text-muted-foreground">a.n. ${method.account_holder}</div>
                        </div>
                        <div class="stat-card-footer">
                            <span>Urutan: ${method.sort_order || '-'}</span>
                            <span class="stat-card-footer__link">Edit →</span>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    async savePaymentMethod() {
        try {
            const bankName = document.getElementById('pm-bank-name').value.trim();
            const accountNumber = document.getElementById('pm-account-number').value.trim();
            const accountHolder = document.getElementById('pm-account-holder').value.trim();
            const sortOrder = parseInt(document.getElementById('pm-sort-order').value, 10) || 0;
            const isActive = document.getElementById('pm-is-active').checked;
            const methodId = document.getElementById('pm-id').value;

            if (!bankName || !accountNumber || !accountHolder) {
                this.showToast('Mohon lengkapi semua field yang diperlukan', 'error');
                return;
            }

            const saveBtn = document.getElementById('pm-save-btn');
            saveBtn.textContent = 'Menyimpan...';
            saveBtn.disabled = true;

            const paymentData = {
                bank_name: bankName,
                account_number: accountNumber,
                account_holder: accountHolder,
                sort_order: sortOrder,
                is_active: isActive,
                updated_at: new Date().toISOString()
            };

            let result;
            if (methodId) {
                result = await supabase
                    .from('payment_methods')
                    .update(paymentData)
                    .eq('id', methodId);
            } else {
                result = await supabase
                    .from('payment_methods')
                    .insert([paymentData]);
            }

            if (result.error) throw result.error;

            this.showToast(`Payment method berhasil ${methodId ? 'diupdate' : 'ditambahkan'}!`, 'success');
            this.hideFormView();
            await this.loadPaymentMethods();
        } catch (error) {
            console.error('Error saving payment method:', error);
            this.showToast('Gagal menyimpan: ' + error.message, 'error');
        } finally {
            const saveBtn = document.getElementById('pm-save-btn');
            saveBtn.textContent = 'Simpan';
            saveBtn.disabled = false;
        }
    }

    async deletePaymentMethod() {
        if (!this.currentMethod) return;

        const confirmDelete = confirm(
            `Hapus ${this.currentMethod.bank_name}?\n\n` +
            `Nomor: ${this.currentMethod.account_number}\n` +
            `Pemilik: ${this.currentMethod.account_holder}\n\n` +
            `Data akan dihapus permanen!`
        );

        if (!confirmDelete) return;

        try {
            const deleteBtn = document.getElementById('pm-delete-btn');
            deleteBtn.textContent = 'Menghapus...';
            deleteBtn.disabled = true;

            const { error } = await supabase
                .from('payment_methods')
                .delete()
                .eq('id', this.currentMethod.id);

            if (error) throw error;

            this.showToast('Payment method berhasil dihapus!', 'success');
            this.hideFormView();
            await this.loadPaymentMethods();
        } catch (error) {
            console.error('Error deleting payment method:', error);
            this.showToast('Gagal menghapus: ' + error.message, 'error');
        } finally {
            const deleteBtn = document.getElementById('pm-delete-btn');
            deleteBtn.textContent = 'Hapus Bank';
            deleteBtn.disabled = false;
        }
    }

    showToast(message, type = 'info') {
        let toast = document.getElementById('pm-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'pm-toast';
            document.body.appendChild(toast);
        }

        const variant = type === 'success' ? 'selinggo-toast--success' : type === 'error' ? 'selinggo-toast--danger' : 'selinggo-toast--info';
        toast.className = `selinggo-toast ${variant}`;
        toast.textContent = message;

        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.paymentMethodsManager = new PaymentMethodsManager();
});
