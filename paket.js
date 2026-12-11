// paket.js - Package Management with CRUD (Stisla v3 Meridian UI, Supabase untouched)
import { supabase } from './supabase-client.js';
import { requireRole } from './auth.js';
import { showSuccess as showSuccessToast, showError as showErrorToast, stislaConfirm } from './assets/stisla/js/alerts.js';

document.addEventListener('DOMContentLoaded', async () => {
    await requireRole('ADMIN');

    // State Management
    let allPackages = [];
    let filteredPackages = [];
    let currentEditingPackageId = null;

    // DOM Selectors
    const views = { list: document.getElementById('list-view'), form: document.getElementById('form-view') };
    const packageList = document.getElementById('package-list');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const packageForm = document.getElementById('package-form');
    const formTitle = document.getElementById('form-title');
    const formHeading = document.getElementById('form-heading');
    const saveBtnText = document.getElementById('save-btn-text');
    const backToPelangganBtn = document.getElementById('back-to-pelanggan');

    // Initial Setup
    initializeEventListeners();
    fetchPackages();

    // Event Listeners
    function initializeEventListeners() {
        backToPelangganBtn?.addEventListener('click', () => (window.location.href = 'pelanggan.html'));
        document.getElementById('back-from-form')?.addEventListener('click', async (e) => {
            e.preventDefault();
            if (await stislaConfirm('Yakin ingin kembali? Perubahan yang belum disimpan akan hilang.', { title: 'Batalkan Perubahan', confirmText: 'Ya, Kembali', variant: 'warning' })) {
                switchView('list');
            }
        });
        document.getElementById('cancel-btn')?.addEventListener('click', async () => {
            if (await stislaConfirm('Yakin ingin membatalkan? Perubahan yang belum disimpan akan hilang.', { title: 'Batalkan Perubahan', confirmText: 'Ya, Batalkan', variant: 'warning' })) {
                switchView('list');
            }
        });

        document.getElementById('add-package-btn')?.addEventListener('click', () => {
            currentEditingPackageId = null;
            formTitle.textContent = 'Tambah Paket';
            if (formHeading) formHeading.textContent = 'Tambah Paket Internet';
            saveBtnText.textContent = 'Simpan';
            packageForm.reset();
            switchView('form');
        });

        packageForm.addEventListener('submit', handleSubmit);

        searchInput.addEventListener('input', handleSearch);
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            clearSearchBtn.classList.add('hidden');
            filteredPackages = [...allPackages];
            renderPackages();
        });

        packageList.addEventListener('click', (e) => {
            const editBtn = e.target.closest('.edit-package-btn');
            const deleteBtn = e.target.closest('.delete-package-btn');

            if (editBtn) {
                const packageId = parseInt(editBtn.dataset.packageId, 10);
                handleEdit(packageId);
            } else if (deleteBtn) {
                const packageId = parseInt(deleteBtn.dataset.packageId, 10);
                handleDelete(packageId);
            }
        });
    }

    function switchView(viewName) {
        Object.values(views).forEach((view) => view.classList.add('hidden'));
        if (views[viewName]) views[viewName].classList.remove('hidden');
        window.scrollTo(0, 0);
    }

    async function fetchPackages() {
        showSkeletonLoading();

        try {
            const { data, error } = await supabase
                .from('packages')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            allPackages = data || [];
            filteredPackages = [...allPackages];
            renderPackages();
        } catch (error) {
            console.error('Error fetching packages:', error);
            showError('Gagal memuat data paket');
        }
    }

    function renderPackages() {
        if (filteredPackages.length === 0) {
            packageList.innerHTML = `
                <div class="col-span-12">
                    <div class="card">
                        <div class="card__body selinggo-empty">
                            <span class="icon-box icon-box--neutral icon-box--lg">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="currentColor" d="M8.422 20.618C10.178 21.54 11.056 22 12 22V12L2.638 7.073l-.04.067C2 8.154 2 9.417 2 11.942v.117c0 2.524 0 3.787.597 4.801c.598 1.015 1.674 1.58 3.825 2.709z"/><path fill="currentColor" d="m17.577 4.432l-2-1.05C13.822 2.461 12.944 2 12 2c-.945 0-1.822.46-3.578 1.382l-2 1.05C4.318 5.536 3.242 6.1 2.638 7.072L12 12l9.362-4.927c-.606-.973-1.68-1.537-3.785-2.641" opacity=".7"/></svg>
                            </span>
                            <h3 class="selinggo-empty__title">${searchInput.value ? 'Paket tidak ditemukan' : 'Belum ada paket internet'}</h3>
                            <p class="selinggo-empty__desc">${searchInput.value ? 'Coba kata kunci pencarian lain.' : 'Klik "Tambah Paket" untuk membuat paket langganan baru.'}</p>
                        </div>
                    </div>
                </div>
            `;
            return;
        }

        packageList.innerHTML = filteredPackages.map((pkg) => createPackageCard(pkg)).join('');
    }

    function createPackageCard(pkg) {
        const formatter = new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        });

        return `
            <div class="col-span-12 sm:col-span-6 xl:col-span-4">
                <div class="card card--stat">
                    <div class="card__body">
                        <div class="flex items-start justify-between gap-3">
                            <span class="icon-box icon-box--primary icon-box--lg">
                                <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5" d="M12 19h.01M8.21 15.89a6 6 0 0 1 7.58 0M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0"/></svg>
                            </span>
                            <div class="flex items-center gap-1">
                                <span class="badge badge--soft badge--neutral">ID #${pkg.id}</span>
                                <span class="badge badge--soft badge--primary">${pkg.speed_mbps} Mbps</span>
                            </div>
                        </div>

                        <div class="stat">
                            <div class="text-base font-semibold">${pkg.package_name}</div>
                            <div class="stat__value--currency" style="color: var(--color-success);">${formatter.format(pkg.price)}<span class="text-xs font-normal text-muted-foreground"> /bln</span></div>
                            ${pkg.description ? `<p class="text-xs text-muted-foreground mt-1">${pkg.description}</p>` : ''}
                        </div>

                        <div class="stat-card-footer">
                            <span>Kecepatan ${pkg.speed_mbps} Mbps</span>
                            <div class="flex items-center gap-1">
                                <button type="button" class="edit-package-btn button button--soft button--primary button--sm" data-package-id="${pkg.id}">Edit</button>
                                <button type="button" class="delete-package-btn button button--soft button--danger button--sm" data-package-id="${pkg.id}">Hapus</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function handleSearch() {
        const query = searchInput.value.toLowerCase().trim();

        if (query) {
            clearSearchBtn.classList.remove('hidden');
            filteredPackages = allPackages.filter(
                (pkg) =>
                    pkg.package_name.toLowerCase().includes(query) ||
                    (pkg.description && pkg.description.toLowerCase().includes(query))
            );
        } else {
            clearSearchBtn.classList.add('hidden');
            filteredPackages = [...allPackages];
        }

        renderPackages();
    }

    async function handleSubmit(e) {
        e.preventDefault();

        const packageData = {
            package_name: document.getElementById('package-name').value.trim(),
            price: parseFloat(document.getElementById('package-price').value),
            speed_mbps: parseInt(document.getElementById('package-speed').value, 10),
            description: document.getElementById('package-description').value.trim() || null
        };

        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        saveBtnText.textContent = 'Menyimpan...';

        try {
            if (currentEditingPackageId) {
                const { error } = await supabase
                    .from('packages')
                    .update(packageData)
                    .eq('id', currentEditingPackageId);

                if (error) throw error;
                showSuccess('Paket berhasil diperbarui');
            } else {
                const { error } = await supabase
                    .from('packages')
                    .insert([packageData]);

                if (error) throw error;
                showSuccess('Paket berhasil ditambahkan');
            }

            await fetchPackages();
            switchView('list');
        } catch (error) {
            console.error('Error saving package:', error);
            showError('Gagal menyimpan paket: ' + error.message);
        } finally {
            submitBtn.disabled = false;
            saveBtnText.textContent = 'Simpan';
        }
    }

    function handleEdit(packageId) {
        const pkg = allPackages.find((p) => p.id === packageId);
        if (!pkg) return;

        currentEditingPackageId = packageId;
        formTitle.textContent = 'Edit Paket';
        if (formHeading) formHeading.textContent = `Edit Paket: ${pkg.package_name}`;
        saveBtnText.textContent = 'Perbarui';

        document.getElementById('package-name').value = pkg.package_name;
        document.getElementById('package-price').value = pkg.price;
        document.getElementById('package-speed').value = pkg.speed_mbps;
        document.getElementById('package-description').value = pkg.description || '';

        switchView('form');
    }

    async function handleDelete(packageId) {
        const pkg = allPackages.find((p) => p.id === packageId);
        if (!pkg) return;

        if (!await stislaConfirm(`Yakin ingin menghapus paket "${pkg.package_name}"?\n\nPeringatan: Pelanggan yang menggunakan paket ini akan terpengaruh.`, { title: 'Hapus Paket', confirmText: 'Ya, Hapus', variant: 'danger' })) {
            return;
        }

        try {
            const { error } = await supabase
                .from('packages')
                .delete()
                .eq('id', packageId);

            if (error) throw error;

            showSuccess('Paket berhasil dihapus');
            await fetchPackages();
        } catch (error) {
            console.error('Error deleting package:', error);
            showError('Gagal menghapus paket: ' + error.message);
        }
    }

    function showSkeletonLoading() {
        packageList.innerHTML = Array(3).fill(0).map(() => `
            <div class="col-span-12 sm:col-span-6 xl:col-span-4">
                <div class="card card--stat">
                    <div class="card__body">
                        <div class="flex justify-between items-center">
                            <div class="selinggo-skeleton selinggo-skeleton--circle" style="width: 2.75rem; height: 2.75rem;"></div>
                            <div class="selinggo-skeleton" style="width: 5rem; height: 1.5rem;"></div>
                        </div>
                        <div class="selinggo-skeleton" style="width: 60%; height: 1.25rem;"></div>
                        <div class="selinggo-skeleton" style="width: 45%; height: 1.75rem;"></div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    function showSuccess(message) {
        showSuccessToast(message);
    }

    function showError(message) {
        showErrorToast(message);
    }
});
