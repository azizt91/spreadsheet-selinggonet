// pelanggan.js (Supabase Version - FINAL & COMPLETE with Event Delegation)
import { supabase } from './supabase-client.js';
import { requireRole } from './auth.js';
import { initializeCSVImport } from './csv-import.js';
import { paginateArray, renderStislaPagination, DEFAULT_PAGE_SIZE } from './assets/stisla/js/pagination.js';
import { showSuccess, showError, stislaConfirm } from './assets/stisla/js/alerts.js';

document.addEventListener('DOMContentLoaded', async () => {
    await requireRole('ADMIN');

    // State Management
    let allPackages = [];
    let currentCustomers = [];
    let currentPage = 1;
    let pageSize = DEFAULT_PAGE_SIZE;
    let currentEditingProfileId = null;
    let lastView = 'list';
    let currentFilter = 'all';

    // DOM Selectors
    const views = { list: document.getElementById('list-view'), detail: document.getElementById('detail-view'), form: document.getElementById('form-view') };
    const customerList = document.getElementById('customer-list');
    const customerPagination = document.getElementById('customer-pagination');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const filterButtons = { all: document.getElementById('filter-all'), active: document.getElementById('filter-active'), inactive: document.getElementById('filter-inactive') };
    const customerForm = document.getElementById('customer-form');
    const modalTitle = document.getElementById('modal-title');
    const saveBtnText = document.getElementById('save-btn-text');
    const newUserFields = document.getElementById('new-user-fields');
    const editUserFields = document.getElementById('edit-user-fields');

    // Initial Setup
    initializeEventListeners();
    initializeStickyHeader(); // Initialize sticky header behavior
    checkURLParameters(); // Check for URL parameters first
    fetchInitialData();

    // Initialize CSV Import
    initializeCSVImport(fetchData);

    // URL Parameter Handler
    function checkURLParameters() {
        const urlParams = new URLSearchParams(window.location.search);
        const statusParam = urlParams.get('status');

        if (statusParam) {
            // Map status parameter to filter
            if (statusParam === 'AKTIF') {
                currentFilter = 'active';
                setActiveFilterButton('active');
            } else if (statusParam === 'NONAKTIF') {
                currentFilter = 'inactive';
                setActiveFilterButton('inactive');
            }

            // Remove URL parameter after processing (optional)
            // window.history.replaceState({}, document.title, window.location.pathname);
        }
    }

    // Helper function to set active filter button
    function setActiveFilterButton(filterType) {
        Object.values(filterButtons).forEach((btn) => btn?.classList.remove('is-active'));
        const activeButton = filterButtons[filterType];
        if (activeButton) activeButton.classList.add('is-active');
    }

    // Sticky Header Management
    function initializeStickyHeader() {
        const stickyElement = document.querySelector('.search-filter-sticky');
        if (!stickyElement) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.intersectionRatio < 1) {
                    stickyElement.classList.add('is-sticky');
                } else {
                    stickyElement.classList.remove('is-sticky');
                }
            },
            { threshold: [1], rootMargin: '-1px 0px 0px 0px' }
        );

        observer.observe(stickyElement);
    }

    // View Management
    function switchView(viewName) {
        Object.values(views).forEach(view => view.classList.add('hidden'));
        if (views[viewName]) views[viewName].classList.remove('hidden');
        window.scrollTo(0, 0);
    }

    // FAB Menu Toggle
    function toggleFABMenu() {
        const fabExpandedMenu = document.getElementById('fab-expanded-menu');
        const fabBackdrop = document.getElementById('fab-backdrop');
        const fabInfoIcon = document.getElementById('fab-info-icon');
        const fabCloseIcon = document.getElementById('fab-close-icon');
        const fabMainBtn = document.getElementById('fab-main-btn');

        if (!fabExpandedMenu || !fabBackdrop || !fabInfoIcon || !fabCloseIcon || !fabMainBtn) {
            console.error('FAB Menu elements not found!');
            return;
        }

        const isExpanded = !fabExpandedMenu.classList.contains('hidden');

        if (isExpanded) {
            // Collapse menu
            fabExpandedMenu.classList.add('hidden');
            fabBackdrop.classList.add('hidden');
            fabInfoIcon.style.display = 'block';
            fabCloseIcon.style.display = 'none';
            // HAPUS BARIS INI: fabMainBtn.classList.remove('rotate-45');
        } else {
            // Expand menu
            fabExpandedMenu.classList.remove('hidden');
            fabBackdrop.classList.remove('hidden');
            fabInfoIcon.style.display = 'none';
            fabCloseIcon.style.display = 'block';
            // HAPUS BARIS INI: fabMainBtn.classList.add('rotate-45');
        }
    }

    // Helper: Close FAB Menu
    function closeFABMenu() {
        const fabExpandedMenu = document.getElementById('fab-expanded-menu');
        const fabBackdrop = document.getElementById('fab-backdrop');
        const fabInfoIcon = document.getElementById('fab-info-icon');
        const fabCloseIcon = document.getElementById('fab-close-icon');
        const fabMainBtn = document.getElementById('fab-main-btn');

        if (!fabExpandedMenu || fabExpandedMenu.classList.contains('hidden')) return;

        fabExpandedMenu.classList.add('hidden');
        fabBackdrop.classList.add('hidden');
        fabInfoIcon.style.display = 'block';
        fabCloseIcon.style.display = 'none';
        // HAPUS BARIS INI: fabMainBtn.classList.remove('rotate-45');
    }


    // Event Listeners using Event Delegation
    function initializeEventListeners() {
        document.body.addEventListener('click', async (event) => {
            const button = event.target.closest('button');
            if (!button) return;

            const id = button.id;

            if (id === 'back-from-form' || id === 'cancel-btn' || id === 'back-from-detail') {
                if (id !== 'back-from-detail') {
                    const ok = await stislaConfirm('Yakin ingin kembali? Perubahan yang belum disimpan akan hilang.', { title: 'Batalkan Perubahan', confirmText: 'Ya, Kembali', variant: 'warning' });
                    if (ok) switchView(lastView);
                } else {
                    switchView('list');
                }
                return;
            }

            if (id === 'edit-customer-icon-btn') {
                handleEditFromDetailView();
                return;
            }

            if (id === 'delete-customer-icon-btn') {
                handleDeleteCustomer();
                return;
            }

            if (id === 'add-customer-btn') {
                closeFABMenu(); // Close FAB menu if open
                openAddForm();
                return;
            }

            if (id === 'import-csv-btn') {
                closeFABMenu(); // Close FAB menu if open
                // CSV modal will be opened by csv-import.js
                return;
            }

            if (id === 'fab-main-btn') {
                toggleFABMenu();
                return;
            }

            if (id === 'fab-backdrop') {
                toggleFABMenu();
                return;
            }
        });

        // Listeners for non-button elements or form submissions
        searchInput.addEventListener('input', () => {
            currentPage = 1;
            fetchData();
        });
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = ''; // Kosongkan input
            currentPage = 1;
            fetchData();            // Panggil ulang fetchData untuk mereset daftar
            searchInput.focus();    // (Opsional) Fokuskan kembali ke input
        });
        customerForm.addEventListener('submit', handleFormSubmit);

        // Churn Date Logic - Show/Hide based on status
        document.getElementById('customer-status').addEventListener('change', function () {
            const churnDateContainer = document.getElementById('churn-date-container');
            if (this.value === 'NONAKTIF') {
                churnDateContainer.classList.remove('hidden');
            } else {
                churnDateContainer.classList.add('hidden');
            }
        });
        document.getElementById('customer-package').addEventListener('change', handlePaketChange);


        // Filter buttons
        Object.keys(filterButtons).forEach(key => {
            filterButtons[key]?.addEventListener('click', () => {
                currentFilter = key;
                currentPage = 1;
                setActiveFilterButton(key);
                fetchData();
            });
        });

    }

    // Data Fetching
    async function fetchInitialData() {
        showLoading();
        await fetchPackages();
        await fetchData();

        // Only set "Semua" as active if no URL parameter was processed
        if (currentFilter === 'all') {
            setActiveFilterButton('all');
        }
    }

    async function fetchPackages() {
        const { data, error } = await supabase.from('packages').select('*').order('price', { ascending: true });
        if (error) {
            console.error('Error fetching packages:', error);
            return;
        }
        allPackages = data;
        populatePaketDropdown();
    }

    async function fetchData() {
        showLoading();

        // Tambahkan logika ini di awal fungsi fetchData
        if (searchInput.value.length > 0) {
            clearSearchBtn.classList.remove('hidden');
        } else {
            clearSearchBtn.classList.add('hidden');
        }

        // Kata kunci khusus: ketik "down" atau "up" untuk menyaring
        // pelanggan berdasarkan status Netwatch MikroTik.
        const keyword = searchInput.value.trim().toLowerCase();
        const netwatchKeyword = (keyword === 'down' || keyword === 'up') ? keyword : null;

        const { data, error } = await supabase.rpc('get_all_customers', {
            p_filter: currentFilter,
            p_search_term: netwatchKeyword ? '' : searchInput.value
        });

        if (error) {
            console.error('Error fetching profiles:', error);
            currentCustomers = [];
            if (customerPagination) {
                customerPagination.innerHTML = '';
                customerPagination.classList.add('hidden');
            }
            customerList.innerHTML = `<p class="text-center text-red-500 p-4">Gagal memuat data: ${error.message}</p>`;
            return;
        }
        currentCustomers = data || [];
        if (netwatchKeyword) {
            const freshAfter = Date.now() - 3 * 60 * 1000;
            currentCustomers = currentCustomers.filter(profile => {
                const updatedAt = profile.netwatch_updated_at
                    ? new Date(profile.netwatch_updated_at).getTime() : 0;
                return updatedAt > freshAfter
                    && profile.netwatch_status === netwatchKeyword;
            });
        }
        renderCustomerList();
    }

    function renderCustomerList(data = currentCustomers) {
        customerList.innerHTML = '';
        if (!data || data.length === 0) {
            if (customerPagination) {
                customerPagination.innerHTML = '';
                customerPagination.classList.add('hidden');
            }
            customerList.innerHTML = `
                <div class="selinggo-empty">
                    <span class="icon-box icon-box--neutral icon-box--lg">
                        <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><circle cx="12" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="none" stroke="currentColor" stroke-width="1.5" d="M20 17.5c0 2.485 0 4.5-8 4.5s-8-2.015-8-4.5S7.582 13 12 13s8 2.015 8 4.5Z"/></svg>
                    </span>
                    <h3 class="selinggo-empty__title">Tidak ada pelanggan ditemukan</h3>
                    <p class="selinggo-empty__desc">Coba ubah filter status atau kata kunci pencarian.</p>
                </div>
            `;
            return;
        }

        const pageInfo = paginateArray(data, currentPage, pageSize);
        currentPage = pageInfo.currentPage;

        const wrapper = document.createElement('div');
        wrapper.className = 'table-responsive';
        wrapper.innerHTML = `
            <table class="table table--hover table--align-middle">
                <thead class="table__head--alt">
                    <tr>
                        <th scope="col">Pelanggan</th>
                        <th scope="col">IDPL</th>
                        <th scope="col">Tanggal</th>
                        <th scope="col">Status</th>
                        <th scope="col" class="text-end">Aksi</th>
                    </tr>
                </thead>
                <tbody id="customer-table-body"></tbody>
            </table>
        `;
        customerList.appendChild(wrapper);
        const tbody = wrapper.querySelector('#customer-table-body');

        pageInfo.items.forEach(profile => {
            const statusBadge = profile.status === 'AKTIF'
                ? '<span class="badge badge--soft badge--success">Aktif</span>'
                : '<span class="badge badge--soft badge--danger">Cabut</span>';

            // Badge Up/Down dari Netwatch MikroTik (khusus admin).
            // Data basi >3 menit = abu-abu, bukan Down palsu.
            let netwatchBadge = '';
            if (profile.status === 'AKTIF') {
                const updatedAt = profile.netwatch_updated_at
                    ? new Date(profile.netwatch_updated_at).getTime() : 0;
                const fresh = updatedAt && (Date.now() - updatedAt < 3 * 60 * 1000);
                if (fresh && profile.netwatch_status === 'up') {
                    netwatchBadge = '<span class="badge badge--soft badge--success">● Up</span>';
                } else if (fresh && profile.netwatch_status === 'down') {
                    netwatchBadge = '<span class="badge badge--soft badge--danger">● Down</span>';
                } else {
                    netwatchBadge = '<span class="badge badge--soft">● ?</span>';
                }
            }

            let dateInfo;
            if (profile.status === 'NONAKTIF') {
                const churnDate = profile.churn_date
                    ? new Date(profile.churn_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                    : 'Belum diatur';
                dateInfo = `Cabut: ${churnDate}`;
            } else {
                const installDate = profile.installation_date
                    ? new Date(profile.installation_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                    : '-';
                dateInfo = `Terdaftar: ${installDate}`;
            }

            const initials = (profile.full_name || 'P').charAt(0).toUpperCase();
            const row = document.createElement('tr');
            row.style.cursor = 'pointer';
            row.innerHTML = `
                <td>
                    <div class="flex items-center gap-3">
                        <span class="avatar avatar--sm avatar--circle">
                            ${profile.photo_url ? `<img class="avatar__image" src="${profile.photo_url}" alt="" />` : ''}
                            <span class="avatar__fallback">${initials}</span>
                        </span>
                        <div class="font-medium">${profile.full_name || '-'}</div>
                    </div>
                </td>
                <td class="text-xs text-muted-foreground"><code>${profile.idpl || '-'}</code></td>
                <td class="text-xs text-muted-foreground selinggo-num">${dateInfo}</td>
                <td>${statusBadge} ${netwatchBadge}</td>
                <td class="text-end"><span class="stat-card-footer__link">Detail →</span></td>
            `;
            row.addEventListener('click', () => openDetailView(profile.id));
            tbody.appendChild(row);
        });

        renderStislaPagination(customerPagination, {
            totalItems: pageInfo.totalItems,
            currentPage: pageInfo.currentPage,
            pageSize: pageInfo.pageSize,
            itemLabel: 'pelanggan',
            onPageChange: (nextPage) => {
                currentPage = nextPage;
                renderCustomerList();
                customerList.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            },
            onPageSizeChange: (nextSize) => {
                pageSize = nextSize;
                currentPage = 1;
                renderCustomerList();
            }
        });
    }

    // Form & Detail View Logic
    function populatePaketDropdown() {
        const paketSelect = document.getElementById('customer-package');
        paketSelect.innerHTML = '<option value="">-- Pilih Paket --</option>';
        allPackages.forEach(pkg => {
            paketSelect.innerHTML += `<option value="${pkg.id}" data-price="${pkg.price}">${pkg.package_name} - ${pkg.speed_mbps} Mbps</option>`;
        });
    }

    function handlePaketChange(event) {
        const selectedOption = event.target.options[event.target.selectedIndex];
        const price = selectedOption.dataset.price || '0';
        document.getElementById('customer-bill').value = price;
    }

    function openAddForm() {
        customerForm.reset();
        currentEditingProfileId = null;
        modalTitle.textContent = 'Tambah Pelanggan';
        saveBtnText.textContent = 'Simpan';
        newUserFields.classList.remove('hidden');
        editUserFields.classList.add('hidden');
        document.getElementById('customer-email').required = true;
        document.getElementById('customer-password').required = true;
        lastView = 'list';
        switchView('form');
    }

    async function openEditForm(profile) {
        customerForm.reset();
        currentEditingProfileId = profile.id;
        modalTitle.textContent = 'Edit Pelanggan';
        saveBtnText.textContent = 'Update';
        newUserFields.classList.add('hidden');
        editUserFields.classList.remove('hidden');
        document.getElementById('customer-email').required = false;
        document.getElementById('customer-password').required = false;

        // Get user email for editing
        const { data: userEmail } = await supabase.rpc('get_user_email', { user_id: profile.id });

        document.getElementById('customer-name').value = profile.full_name || '';
        document.getElementById('customer-address').value = profile.address || '';
        document.getElementById('customer-whatsapp').value = profile.whatsapp_number || '';
        document.getElementById('customer-gender').value = profile.gender || '';
        document.getElementById('customer-status').value = profile.status || 'AKTIF';
        document.getElementById('customer-device').value = profile.device_type || '';
        document.getElementById('customer-ip').value = profile.ip_static_pppoe || '';

        // Populate installation date (convert ISO string to YYYY-MM-DD)
        if (profile.installation_date) {
            const installDate = new Date(profile.installation_date);
            const formattedDate = installDate.toISOString().split('T')[0];
            document.getElementById('customer-installation-date').value = formattedDate;
        } else {
            document.getElementById('customer-installation-date').value = '';
        }

        document.getElementById('customer-latitude').value = profile.latitude || '';
        document.getElementById('customer-longitude').value = profile.longitude || '';
        document.getElementById('edit-customer-email').value = userEmail || '';
        document.getElementById('edit-customer-password').value = '';

        // Churn Date Logic - Show/Hide and populate based on status
        const churnDateContainer = document.getElementById('churn-date-container');
        const churnDateInput = document.getElementById('customer-churn-date');

        if (profile.status === 'NONAKTIF') {
            churnDateContainer.classList.remove('hidden');
        } else {
            churnDateContainer.classList.add('hidden');
        }

        // Fill churn_date if exists
        churnDateInput.value = profile.churn_date || '';

        const { data: invoice } = await supabase.from('invoices').select('package_id, packages(price)').eq('customer_id', profile.id).order('invoice_period', { ascending: false }).limit(1).single();
        if (invoice) {
            document.getElementById('customer-package').value = invoice.package_id;
            document.getElementById('customer-bill').value = invoice.packages ? invoice.packages.price : '0';
        }

        lastView = 'detail';
        switchView('form');
    }

    async function handleEditFromDetailView() {
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', currentEditingProfileId).single();
        if (profile) openEditForm(profile);
    }

    async function handleDeleteCustomer() {
        if (!currentEditingProfileId) {
            showError('Data pelanggan tidak ditemukan');
            return;
        }

        // Fetch customer data for confirmation
        const { data: profile, error: fetchError } = await supabase
            .from('profiles')
            .select('full_name, idpl')
            .eq('id', currentEditingProfileId)
            .single();

        if (fetchError || !profile) {
            showError('Gagal mengambil data pelanggan');
            return;
        }

        // Confirmation dialog
        const confirmMessage = `⚠️ PERHATIAN: Hapus Pelanggan\n\n` +
            `Nama: ${profile.full_name}\n` +
            `ID: ${profile.idpl}\n\n` +
            `Tindakan ini akan menghapus:\n` +
            `✓ Akun login (Supabase Auth)\n` +
            `✓ Data profil pelanggan\n` +
            `✓ Semua riwayat tagihan\n\n` +
            `Data yang dihapus TIDAK DAPAT dikembalikan!\n\n` +
            `Apakah Anda yakin ingin menghapus pelanggan ini?`;

        if (!await stislaConfirm(confirmMessage, { title: 'Hapus Pelanggan', confirmText: 'Lanjutkan', variant: 'danger' })) {
            return;
        }

        // Double confirmation for safety
        const finalConfirm = await stislaConfirm('Konfirmasi terakhir: Yakin ingin melanjutkan penghapusan?', { title: 'Konfirmasi Penghapusan', confirmText: 'Ya, Hapus Permanen', variant: 'danger' });
        if (!finalConfirm) {
            return;
        }

        try {
            // Show loading state
            const deleteBtn = document.getElementById('delete-customer-icon-btn');
            if (deleteBtn) deleteBtn.disabled = true;

            // Step 1: Delete all invoices (cascade)
            const { error: invoicesError } = await supabase
                .from('invoices')
                .delete()
                .eq('customer_id', currentEditingProfileId);

            if (invoicesError) {
                throw new Error(`Gagal menghapus tagihan: ${invoicesError.message}`);
            }

            // Step 2: Delete profile
            const { error: profileError } = await supabase
                .from('profiles')
                .delete()
                .eq('id', currentEditingProfileId);

            if (profileError) {
                throw new Error(`Gagal menghapus profil: ${profileError.message}`);
            }

            // Step 3: Delete from Supabase Auth (using Edge Function)
            try {
                const { error: authError } = await supabase.functions.invoke('delete-user', {
                    body: { user_id: currentEditingProfileId }
                });

                if (authError) {
                    console.warn('Warning: Gagal menghapus dari Auth (user mungkin sudah terhapus):', authError);
                }
            } catch (authDeleteError) {
                console.warn('Warning: Auth delete error (continuing):', authDeleteError);
                // Continue even if auth delete fails (user might not exist)
            }

            // Success notification
            showSuccess(`Pelanggan "${profile.full_name}" berhasil dihapus!\nData yang dihapus: Akun login, Profil pelanggan, dan Riwayat tagihan.`);

            // Reset state and refresh
            currentEditingProfileId = null;
            await fetchData();
            switchView('list');

        } catch (error) {
            console.error('Error deleting customer:', error);
            showError(`Gagal menghapus pelanggan: ${error.message}`);

            // Re-enable button
            const deleteBtn = document.getElementById('delete-customer-icon-btn');
            if (deleteBtn) deleteBtn.disabled = false;
        }
    }

    async function openDetailView(profileId) {
        lastView = 'list';
        switchView('detail');

        // Tampilkan status loading
        const profileImage = document.getElementById('detail-profile-image');
        const customerName = document.getElementById('detail-customer-name');
        const customerId = document.getElementById('detail-customer-id');

        if (customerName) customerName.textContent = 'Memuat...';
        if (customerId) customerId.textContent = 'Memuat...';

        // 1. Ambil data profil pelanggan
        const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', profileId).single();

        if (error || !profile) {
            console.error('Error fetching profile detail:', error);
            if (customerName) customerName.textContent = 'Gagal memuat data';
            if (customerId) customerId.textContent = 'Error';
            return;
        }

        currentEditingProfileId = profile.id;

        // ==========================================================
        // === PERBAIKAN DIMULAI DI SINI ===
        // ==========================================================

        // 2. Ambil data paket berdasarkan 'package_id' dari profil (SUMBER DATA YANG BENAR)
        let customerPackage = null;
        if (profile.package_id) {
            const { data: packageData, error: packageError } = await supabase
                .from('packages')
                .select('*')
                .eq('id', profile.package_id)
                .single();
            if (!packageError) {
                customerPackage = packageData;
            } else {
                console.error('Error fetching package details:', packageError);
            }
        }

        // 3. Ambil email pengguna
        const { data: userEmail, error: emailError } = await supabase.rpc('get_user_email', { user_id: profile.id });
        if (emailError) console.error('Gagal mengambil email:', emailError);

        // ==========================================================
        // === PERBAIKAN SELESAI ===
        // ==========================================================

        // Update UI dengan data yang sudah benar
        if (profileImage) {
            profileImage.style.backgroundImage = `url('${profile.photo_url || 'assets/login_illustration.svg'}')`;
        }
        if (customerName) customerName.textContent = profile.full_name || '-';
        if (customerId) customerId.textContent = profile.idpl || '-';

        // Update detail elemen menggunakan data paket dari profil
        const detailElements = {
            'detail-idpl': profile.idpl,
            'detail-nama': profile.full_name,
            'detail-alamat': profile.address,
            'detail-gender': profile.gender,
            'detail-whatsapp': profile.whatsapp_number,
            'detail-email': userEmail || '-',
            'detail-paket': customerPackage ? customerPackage.package_name : 'Belum diatur',
            'detail-tagihan': customerPackage ?
                new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(customerPackage.price) :
                'N/A',
            'detail-status': profile.status,
            'detail-tanggal-pasang': (() => {
                if (profile.status === 'NONAKTIF') {
                    return profile.churn_date ? new Date(profile.churn_date).toLocaleDateString('id-ID') : 'Belum diset';
                } else {
                    return profile.installation_date ? new Date(profile.installation_date).toLocaleDateString('id-ID') : '-';
                }
            })(),
            'detail-jenis-perangkat': profile.device_type,
            'detail-ip-static': profile.ip_static_pppoe
        };

        Object.entries(detailElements).forEach(([elementId, value]) => {
            const element = document.getElementById(elementId);
            if (element) {
                element.textContent = value || '-';
            }
        });

        // Handle Location Section
        const locationSection = document.getElementById('location-section');
        const detailLocation = document.getElementById('detail-location');
        const openMapsBtn = document.getElementById('open-maps-btn');

        if (profile.latitude && profile.longitude) {
            locationSection?.classList.remove('hidden');
            if (detailLocation) {
                detailLocation.textContent = `${profile.latitude}, ${profile.longitude}`;
            }
            if (openMapsBtn) {
                const mapsUrl = `https://www.google.com/maps?q=${profile.latitude},${profile.longitude}`;
                openMapsBtn.href = mapsUrl;
                openMapsBtn.classList.remove('hidden');
            }
        } else {
            locationSection?.classList.add('hidden');
        }

        // Update label tanggal (tetap sama)
        const tanggalPasangLabel = document.evaluate("//p[contains(text(), 'TANGGAL PASANG') or contains(text(), 'TANGGAL CABUT')]", document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
        if (tanggalPasangLabel) {
            tanggalPasangLabel.textContent = profile.status === 'NONAKTIF' ? 'TANGGAL CABUT' : 'TANGGAL PASANG';
        }

        // Load tagihan belum lunas (tetap sama)
        const unpaidBillsSection = document.getElementById('unpaid-bills-section');
        if (unpaidBillsSection) {
            unpaidBillsSection.classList.remove('hidden');
        }

        loadUnpaidBills(profile.id);
    }

    async function handleFormSubmit(event) {
        event.preventDefault();
        const saveBtn = document.getElementById('save-customer-btn');
        const isEditing = !!currentEditingProfileId;

        if (isEditing) {
            if (!await stislaConfirm('Yakin ingin menyimpan perubahan?', { title: 'Simpan Perubahan', confirmText: 'Ya, Simpan', variant: 'primary' })) return;
            setButtonLoading(saveBtn, true, 'Update');

            const statusValue = document.getElementById('customer-status').value;
            const churnDateValue = document.getElementById('customer-churn-date').value;
            const gender = document.getElementById('customer-gender').value;

            // Set photo_url based on gender (same logic as create)
            let photoUrl = null;
            if (gender === 'LAKI-LAKI') {
                photoUrl = 'https://sb-admin-pro.startbootstrap.com/assets/img/illustrations/profiles/profile-2.png';
            } else if (gender === 'PEREMPUAN') {
                photoUrl = 'https://sb-admin-pro.startbootstrap.com/assets/img/illustrations/profiles/profile-1.png';
            }

            // Get latitude/longitude
            const latitudeValue = document.getElementById('customer-latitude').value.trim();
            const longitudeValue = document.getElementById('customer-longitude').value.trim();

            // Get installation date
            const installationDateInput = document.getElementById('customer-installation-date').value;
            let installationDate = null;
            if (installationDateInput) {
                installationDate = new Date(installationDateInput).toISOString();
            }

            const profileData = {
                full_name: document.getElementById('customer-name').value,
                address: document.getElementById('customer-address').value,
                whatsapp_number: document.getElementById('customer-whatsapp').value,
                gender: gender,
                status: statusValue,
                device_type: document.getElementById('customer-device').value,
                ip_static_pppoe: document.getElementById('customer-ip').value,
                photo_url: photoUrl,
                installation_date: installationDate,
                latitude: latitudeValue ? parseFloat(latitudeValue) : null,
                longitude: longitudeValue ? parseFloat(longitudeValue) : null,
                // Churn Date Logic sesuai saran Gemini AI
                churn_date: statusValue === 'NONAKTIF' ? (churnDateValue || new Date().toISOString().split('T')[0]) : null
            };

            // Update profile data
            const { error: profileError } = await supabase.from('profiles').update(profileData).eq('id', currentEditingProfileId);

            if (profileError) {
                showErrorNotification(profileError.message);
                setButtonLoading(saveBtn, false, 'Update');
                return;
            }

            // Update package if changed
            const newPackageId = document.getElementById('customer-package').value;
            const newAmount = document.getElementById('customer-bill').value;

            // if (newPackageId && newAmount) {
            //     // Get current month invoice period
            //     const now = new Date();
            //     const currentMonthName = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(now);
            //     const currentYear = now.getFullYear();
            //     const currentPeriod = `${currentMonthName} ${currentYear}`;

            //     // Update current month invoice if exists, or create new one
            //     const { data: existingInvoice } = await supabase
            //         .from('invoices')
            //         .select('id')
            //         .eq('customer_id', currentEditingProfileId)
            //         .eq('invoice_period', currentPeriod)
            //         .single();

            //     if (existingInvoice) {
            //         // Update existing invoice
            //         const { error: invoiceUpdateError } = await supabase
            //             .from('invoices')
            //             .update({
            //                 package_id: parseInt(newPackageId),
            //                 amount: parseFloat(newAmount),
            //                 total_due: parseFloat(newAmount) // TAMBAHAN: total_due sama dengan amount
            //             })
            //             .eq('id', existingInvoice.id);

            //         if (invoiceUpdateError) {
            //             console.error('Error updating invoice:', invoiceUpdateError);
            //         }
            //     } else {
            //         // Create new invoice for current month
            //         const { error: invoiceCreateError } = await supabase
            //             .from('invoices')
            //             .insert({
            //                 customer_id: currentEditingProfileId,
            //                 package_id: parseInt(newPackageId),
            //                 invoice_period: currentPeriod,
            //                 amount: parseFloat(newAmount),
            //                 total_due: parseFloat(newAmount), // TAMBAHAN: total_due sama dengan amount
            //                 status: 'unpaid'
            //             });

            //         if (invoiceCreateError) {
            //             console.error('Error creating invoice:', invoiceCreateError);
            //         }
            //     }
            // }

            if (newPackageId && newAmount) {
                // 1. Update package_id di tabel profiles
                const { error: packageUpdateError } = await supabase
                    .from('profiles')
                    .update({ package_id: parseInt(newPackageId) })
                    .eq('id', currentEditingProfileId);

                if (packageUpdateError) {
                    console.error('Error updating package in profile:', packageUpdateError);
                    showErrorNotification('Gagal memperbarui paket pelanggan: ' + packageUpdateError.message);
                    // Lanjutkan proses meskipun gagal update di profile, karena update invoice lebih penting
                }

                // 2. Update tagihan bulan ini (jika ada)
                const now = new Date();
                const currentMonthName = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(now);
                const currentYear = now.getFullYear();
                const currentPeriod = `${currentMonthName} ${currentYear}`;

                const { error: invoiceUpdateError } = await supabase
                    .from('invoices')
                    .update({
                        package_id: parseInt(newPackageId),
                        amount: parseFloat(newAmount), // Sisa tagihan
                        total_due: parseFloat(newAmount) // Total tagihan
                    })
                    .eq('customer_id', currentEditingProfileId)
                    .eq('invoice_period', currentPeriod)
                    .eq('status', 'unpaid'); // Hanya update jika belum dibayar

                if (invoiceUpdateError) {
                    console.error('Error updating this month invoice:', invoiceUpdateError);
                    // Tidak perlu menampilkan error jika invoice bulan ini tidak ada
                }
            }

            // Update email and password if provided
            const newEmail = document.getElementById('edit-customer-email').value;
            const newPassword = document.getElementById('edit-customer-password').value;

            if (newEmail || newPassword) {
                const updateData = {};
                if (newEmail) updateData.email = newEmail;
                if (newPassword) updateData.password = newPassword;

                const { data, error: functionError } = await supabase.functions.invoke('update-user-auth', {
                    body: {
                        user_id: currentEditingProfileId,
                        update_data: updateData
                    }
                });

                if (functionError) {
                    showErrorNotification('Data pelanggan diperbarui, tapi gagal mengubah email/password: ' + functionError.message);
                } else if (data && !data.success) {
                    showErrorNotification('Gagal mengubah email/password: ' + data.message);
                } else {
                    showSuccessNotification('Data pelanggan dan kredensial berhasil diperbarui!');
                }
            } else {
                showSuccessNotification('Data pelanggan berhasil diperbarui!');
            }

            await fetchData();
            openDetailView(currentEditingProfileId);
            setButtonLoading(saveBtn, false, 'Update');

        } else {
            // Add Logic
            const genderElement = document.getElementById('customer-gender');
            const gender = genderElement.value;
            let photoUrl = '';

            // Set photo_url based on gender
            if (gender === 'LAKI-LAKI') {
                photoUrl = 'https://sb-admin-pro.startbootstrap.com/assets/img/illustrations/profiles/profile-2.png';
            } else if (gender === 'PEREMPUAN') {
                photoUrl = 'https://sb-admin-pro.startbootstrap.com/assets/img/illustrations/profiles/profile-1.png';
            }

            // Generate IDPL berurut
            let idpl = 'CST001'; // Default jika belum ada data

            try {
                // Ambil semua IDPL yang dimulai dengan CST
                const { data: customers, error: customersError } = await supabase
                    .from('profiles')
                    .select('idpl')
                    .like('idpl', 'CST%');

                if (!customersError && customers && customers.length > 0) {
                    // Extract semua nomor dan cari yang tertinggi
                    const numbers = customers
                        .map(customer => {
                            const match = customer.idpl.match(/^CST(\d+)$/);
                            return match ? parseInt(match[1], 10) : 0;
                        })
                        .filter(num => !isNaN(num));

                    if (numbers.length > 0) {
                        const highestNumber = Math.max(...numbers);
                        const nextNumber = highestNumber + 1;
                        // Format ke 3 digit dengan leading zeros
                        idpl = `CST${nextNumber.toString().padStart(3, '0')}`;
                    }
                }
            } catch (error) {
                console.error('Error getting last IDPL:', error);
                // Jika error, gunakan default CST001
            }

            console.log('Generated IDPL:', idpl);

            // Get latitude/longitude
            const latitudeValue = document.getElementById('customer-latitude').value.trim();
            const longitudeValue = document.getElementById('customer-longitude').value.trim();

            // Get installation date (use input value or default to today)
            const installationDateInput = document.getElementById('customer-installation-date').value;
            let installationDate;
            if (installationDateInput) {
                // Convert from YYYY-MM-DD to ISO string
                installationDate = new Date(installationDateInput).toISOString();
            } else {
                // Default to today
                installationDate = new Date().toISOString();
            }

            const customerData = {
                email: document.getElementById('customer-email').value,
                password: document.getElementById('customer-password').value,
                full_name: document.getElementById('customer-name').value,
                address: document.getElementById('customer-address').value,
                whatsapp_number: document.getElementById('customer-whatsapp').value,
                gender: gender,
                status: document.getElementById('customer-status').value,
                device_type: document.getElementById('customer-device').value,
                ip_static_pppoe: document.getElementById('customer-ip').value,
                photo_url: photoUrl,
                idpl: idpl,
                installation_date: installationDate,
                package_id: parseInt(document.getElementById('customer-package').value),
                amount: parseFloat(document.getElementById('customer-bill').value),
                latitude: latitudeValue ? parseFloat(latitudeValue) : null,
                longitude: longitudeValue ? parseFloat(longitudeValue) : null
            };

            if (!customerData.email || !customerData.password || !customerData.package_id) {
                showErrorNotification("Email, Password, dan Paket harus diisi.");
                return;
            }
            if (isNaN(customerData.package_id) || customerData.package_id <= 0) {
                showErrorNotification("Paket harus dipilih dengan benar.");
                return;
            }
            if (isNaN(customerData.amount) || customerData.amount <= 0) {
                showErrorNotification("Tagihan bulanan harus berupa angka yang valid.");
                return;
            }
            if (customerData.password.length < 6) {
                showErrorNotification("Password harus terdiri dari minimal 6 karakter.");
                return;
            }

            setButtonLoading(saveBtn, true, 'Simpan');

            // Debug: Log data yang akan dikirim
            console.log('Customer data to be sent:', customerData);

            const { data, error } = await supabase.functions.invoke('create-customer', { body: customerData });

            // Debug: Log response
            console.log('Supabase function response:', { data, error });

            if (error) {
                console.error('Supabase function error:', error);
                showErrorNotification(`Error: ${error.message}`);
            } else if (data && data.error) {
                console.error('Function returned error:', data.error);
                showErrorNotification(`Error: ${data.error}`);
            } else {
                showSuccessNotification(data?.message || 'Pelanggan berhasil ditambahkan!');
                await fetchData();
                switchView('list');
            }
            setButtonLoading(saveBtn, false, 'Simpan');
        }
    }

    // UI Helpers
    function showLoading() {
        if (customerPagination) {
            customerPagination.innerHTML = '';
            customerPagination.classList.add('hidden');
        }
        customerList.innerHTML = `<div class="card__body flex flex-col gap-3">${Array(6).fill('').map(() => `<div class="flex items-center justify-between gap-4 py-2"><div class="flex items-center gap-3 flex-1"><div class="selinggo-skeleton selinggo-skeleton--circle" style="width: 2.25rem; height: 2.25rem;"></div><div class="selinggo-skeleton" style="width: 45%; height: 1rem;"></div></div><div class="selinggo-skeleton" style="width: 4.5rem; height: 1.5rem;"></div></div>`).join('')}</div>`;
    }

    async function loadUnpaidBills(profileId) {
        const unpaidBillsList = document.getElementById('unpaid-bills-list');
        unpaidBillsList.innerHTML = '<p class="text-sm text-muted-foreground">Memuat tagihan...</p>';

        const { data, error } = await supabase.from('invoices').select('*, profiles!inner(*), packages(price)').eq('customer_id', profileId).eq('status', 'unpaid');

        if (error) {
            unpaidBillsList.innerHTML = `<div class="selinggo-callout selinggo-callout--danger">Gagal memuat tagihan.</div>`;
            return;
        }

        if (data.length > 0) {
            unpaidBillsList.innerHTML = '';
            data.forEach(bill => {
                unpaidBillsList.innerHTML += `
                    <div class="selinggo-list-item">
                        <div>
                            <div class="font-medium text-sm">${bill.profiles.full_name || '-'}</div>
                            <div class="text-xs text-muted-foreground mt-1">Periode: ${bill.invoice_period || '-'}</div>
                        </div>
                        <span class="badge badge--soft badge--warning selinggo-num">${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(bill.packages ? bill.packages.price : bill.amount)}</span>
                    </div>`;
            });
        } else {
            unpaidBillsList.innerHTML = '<p class="text-sm text-muted-foreground">Tidak ada tagihan yang belum dibayar.</p>';
        }
    }

    function setButtonLoading(button, isLoading, originalText) {
        const span = button.querySelector('span');
        if (span) {
            button.disabled = isLoading;
            span.textContent = isLoading ? 'Memproses...' : originalText;
        }
    }

    function showSuccessNotification(message) { showSuccess(message); }
    function showErrorNotification(message) { showError(message); }
});
