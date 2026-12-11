// pengeluaran.js (Supabase Version - Stisla v3 Meridian UI, Supabase logic untouched)
import { supabase } from './supabase-client.js';
import { requireRole } from './auth.js';
import { paginateArray, renderStislaPagination, DEFAULT_PAGE_SIZE } from './assets/stisla/js/pagination.js';

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const user = await requireRole('ADMIN');
        if (!user) return;
    } catch (error) {
        console.error('Authentication error:', error);
        return;
    }

    let allData = [];
    let filteredData = [];
    let currentPage = 1;
    let pageSize = DEFAULT_PAGE_SIZE;
    let currentEditingId = null;

    const expenseList = document.getElementById('expense-list');
    const expensePagination = document.getElementById('expense-pagination');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const addExpenseBtn = document.getElementById('add-expense-btn');
    const addExpenseModal = document.getElementById('add-expense-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const saveExpenseBtn = document.getElementById('save-expense-btn');
    const expenseDescription = document.getElementById('expense-description');
    const expenseAmount = document.getElementById('expense-amount');
    const expenseDate = document.getElementById('expense-date');

    const filterBtn = document.getElementById('filter-btn');
    const filterModal = document.getElementById('filter-modal');
    const closeFilterModalBtn = document.getElementById('close-filter-modal-btn');
    const startDateInput = document.getElementById('start-date-input');
    const endDateInput = document.getElementById('end-date-input');
    const applyFilterBtn = document.getElementById('apply-filter-btn');
    const resetFilterBtn = document.getElementById('reset-filter-btn');
    const totalExpenseDisplay = document.getElementById('total-expense-display');
    const filterInfo = document.getElementById('filter-info');

    initializeEventListeners();
    await fetchData();

    function initializeEventListeners() {
        searchInput.addEventListener('input', () => {
            currentPage = 1;
            handleSearch();
        });

        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            currentPage = 1;
            handleSearch();
            searchInput.focus();
        });

        addExpenseBtn.addEventListener('click', openAddExpenseModal);
        closeModalBtn.addEventListener('click', closeAddExpenseModal);
        saveExpenseBtn.addEventListener('click', handleSaveExpense);

        addExpenseModal.addEventListener('click', (e) => {
            if (e.target === addExpenseModal) closeAddExpenseModal();
        });

        filterBtn.addEventListener('click', () => filterModal.classList.remove('hidden'));
        closeFilterModalBtn.addEventListener('click', () => filterModal.classList.add('hidden'));
        filterModal.addEventListener('click', (e) => {
            if (e.target === filterModal) filterModal.classList.add('hidden');
        });
        applyFilterBtn.addEventListener('click', handleApplyFilter);
        resetFilterBtn.addEventListener('click', handleResetFilter);

        expenseDate.value = new Date().toISOString().split('T')[0];
    }

    async function fetchData(startDate = null, endDate = null) {
        showLoading();
        try {
            let query = supabase.from('expenses').select('*').order('expense_date', { ascending: false });

            if (startDate) query = query.gte('expense_date', startDate);
            if (endDate) query = query.lte('expense_date', endDate);

            const { data, error } = await query;
            if (error) throw new Error(error.message);

            allData = data || [];
            handleSearch();
            updateFilterInfo(startDate, endDate);
        } catch (error) {
            console.error('Error fetching data:', error);
            if (expensePagination) {
                expensePagination.innerHTML = '';
                expensePagination.classList.add('hidden');
            }
            expenseList.innerHTML = `<div class="p-6"><div class="selinggo-callout selinggo-callout--danger">Gagal memuat data: ${error.message}</div></div>`;
        }
    }

    function handleApplyFilter() {
        const startDate = startDateInput.value;
        const endDate = endDateInput.value;

        if (startDate && endDate && startDate > endDate) {
            showErrorNotification('Tanggal awal tidak boleh melebihi tanggal akhir.');
            return;
        }

        currentPage = 1;
        fetchData(startDate || null, endDate || null);
        filterModal.classList.add('hidden');
    }

    function handleResetFilter() {
        startDateInput.value = '';
        endDateInput.value = '';
        currentPage = 1;
        fetchData();
        filterModal.classList.add('hidden');
    }

    function updateFilterInfo(startDate, endDate) {
        if (startDate || endDate) {
            const start = startDate
                ? new Date(startDate + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
                : '...';
            const end = endDate
                ? new Date(endDate + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
                : '...';
            filterInfo.textContent = `Filter aktif: ${start} – ${end}`;
        } else {
            filterInfo.textContent = `Menampilkan ${filteredData.length} catatan pengeluaran`;
        }
    }

    function handleSearch() {
        const searchTerm = searchInput.value.toLowerCase().trim();

        if (searchTerm.length > 0) {
            clearSearchBtn.classList.remove('hidden');
        } else {
            clearSearchBtn.classList.add('hidden');
        }

        if (searchTerm === '') {
            filteredData = [...allData];
        } else {
            filteredData = allData.filter((expense) => {
                const description = (expense.description || '').toLowerCase();
                const amount = expense.amount ? expense.amount.toString() : '';
                const date = expense.expense_date || '';
                return description.includes(searchTerm) || amount.includes(searchTerm) || date.includes(searchTerm);
            });
        }

        renderList();
    }

    function renderList() {
        expenseList.innerHTML = '';

        if (filteredData.length === 0) {
            if (expensePagination) {
                expensePagination.innerHTML = '';
                expensePagination.classList.add('hidden');
            }
            const searchTerm = searchInput.value.trim();
            const message = searchTerm ? 'Tidak ada pengeluaran ditemukan' : 'Belum ada data pengeluaran';
            const submessage = searchTerm
                ? 'Coba ubah filter tanggal atau kata kunci pencarian.'
                : 'Klik tombol "Tambah Pengeluaran" untuk mulai mencatat.';

            expenseList.innerHTML = `
                <div class="selinggo-empty">
                    <span class="icon-box icon-box--neutral icon-box--lg">
                        <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M3 10c0-3.771 0-5.657 1.172-6.828S7.229 2 11 2h2c3.771 0 5.657 0 6.828 1.172S21 6.229 21 10v4c0 3.771 0 5.657-1.172 6.828S16.771 22 13 22h-2c-3.771 0-5.657 0-6.828-1.172S3 17.771 3 14z"/></svg>
                    </span>
                    <h3 class="selinggo-empty__title">${message}</h3>
                    <p class="selinggo-empty__desc">${submessage}</p>
                </div>
            `;
            updateTotalExpense();
            return;
        }

        const formatter = new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        });

        const tableWrapper = document.createElement('div');
        tableWrapper.className = 'table-responsive';
        tableWrapper.innerHTML = `
            <table class="table table--hover table--align-middle">
                <thead class="table__head--alt">
                    <tr>
                        <th scope="col">Deskripsi</th>
                        <th scope="col">Tanggal</th>
                        <th scope="col" class="text-end">Jumlah</th>
                        <th scope="col" class="text-end">Aksi</th>
                    </tr>
                </thead>
                <tbody id="expense-table-body"></tbody>
            </table>
        `;
        expenseList.appendChild(tableWrapper);

        const tbody = tableWrapper.querySelector('#expense-table-body');
        const pageInfo = paginateArray(filteredData, currentPage, pageSize);
        currentPage = pageInfo.currentPage;

        pageInfo.items.forEach((item) => {
            const amount = item.amount ? formatter.format(item.amount) : 'N/A';
            const date = item.expense_date
                ? new Date(item.expense_date + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
                : 'N/A';
            const description = item.description || 'Deskripsi tidak tersedia';

            const row = document.createElement('tr');
            row.innerHTML = `
                <td><div class="font-medium">${description}</div></td>
                <td class="text-muted-foreground text-xs selinggo-num">${date}</td>
                <td class="text-end font-semibold selinggo-num" style="color: var(--color-danger);">${amount}</td>
                <td class="text-end" style="white-space: nowrap;">
                    <div class="flex items-center justify-end gap-1 flex-nowrap">
                        <button type="button" class="edit-expense-btn button button--soft button--primary button--sm" data-id="${item.id}">Edit</button>
                        <button type="button" class="delete-expense-btn button button--soft button--danger button--sm" data-id="${item.id}">Hapus</button>
                    </div>
                </td>
            `;

            row.querySelector('.edit-expense-btn').addEventListener('click', () => openEditExpenseModal(item));
            row.querySelector('.delete-expense-btn').addEventListener('click', () => handleDeleteExpense(item.id));
            tbody.appendChild(row);
        });

        updateTotalExpense();
        if (!startDateInput.value && !endDateInput.value) {
            filterInfo.textContent = `Menampilkan ${filteredData.length} catatan pengeluaran`;
        }

        renderStislaPagination(expensePagination, {
            totalItems: pageInfo.totalItems,
            currentPage: pageInfo.currentPage,
            pageSize: pageInfo.pageSize,
            itemLabel: 'pengeluaran',
            onPageChange: (nextPage) => {
                currentPage = nextPage;
                renderList();
                expenseList.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            },
            onPageSizeChange: (nextSize) => {
                pageSize = nextSize;
                currentPage = 1;
                renderList();
            }
        });
    }

    function updateTotalExpense() {
        const total = filteredData.reduce((sum, item) => sum + (item.amount || 0), 0);
        const formatter = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 });
        totalExpenseDisplay.textContent = formatter.format(total);
    }

    function openAddExpenseModal() {
        addExpenseModal.classList.remove('hidden');
        document.querySelector('#add-expense-modal h2').textContent = 'Tambah Pengeluaran';
        saveExpenseBtn.textContent = 'Simpan';
        currentEditingId = null;
        expenseDescription.value = '';
        expenseAmount.value = '';
        expenseDate.value = new Date().toISOString().split('T')[0];
        expenseDescription.focus();
    }

    function closeAddExpenseModal() {
        addExpenseModal.classList.add('hidden');
    }

    function openEditExpenseModal(item) {
        addExpenseModal.classList.remove('hidden');
        expenseDescription.value = item.description || '';
        expenseAmount.value = item.amount || '';
        expenseDate.value = item.expense_date
            ? new Date(item.expense_date).toISOString().split('T')[0]
            : new Date().toISOString().split('T')[0];
        document.querySelector('#add-expense-modal h2').textContent = 'Edit Pengeluaran';
        saveExpenseBtn.textContent = 'Perbarui';
        currentEditingId = item.id;
        expenseDescription.focus();
    }

    async function handleSaveExpense() {
        const description = expenseDescription.value.trim();
        const amount = expenseAmount.value.trim();
        const date = expenseDate.value;
        const isEditing = !!currentEditingId;

        if (!description || !amount || !date) {
            showErrorNotification('Mohon lengkapi semua field');
            return;
        }

        if (isNaN(amount) || parseFloat(amount) <= 0) {
            showErrorNotification('Jumlah harus berupa angka yang valid');
            return;
        }

        showPaymentLoading(isEditing ? 'Mengupdate pengeluaran...' : 'Menyimpan pengeluaran...');

        try {
            const expenseData = {
                description: description,
                amount: parseFloat(amount),
                expense_date: date
            };

            if (isEditing) {
                const { error } = await supabase.from('expenses').update(expenseData).eq('id', currentEditingId);
                if (error) throw error;
                showSuccessNotification('Pengeluaran berhasil diupdate');
            } else {
                const { error } = await supabase.from('expenses').insert([expenseData]);
                if (error) throw error;
                showSuccessNotification('Pengeluaran berhasil ditambahkan');
            }

            closeAddExpenseModal();
            fetchData(startDateInput.value || null, endDateInput.value || null);
        } catch (error) {
            console.error('Error saving expense:', error);
            showErrorNotification(`Error: ${error.message}`);
        } finally {
            hidePaymentLoading();
        }
    }

    async function handleDeleteExpense(expenseId) {
        if (!confirm('Apakah Anda yakin ingin menghapus pengeluaran ini?')) return;

        showPaymentLoading('Menghapus pengeluaran...');

        try {
            const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
            if (error) throw error;

            showSuccessNotification('Pengeluaran berhasil dihapus');
            fetchData(startDateInput.value || null, endDateInput.value || null);
        } catch (error) {
            console.error('Error deleting expense:', error);
            showErrorNotification(`Error: ${error.message}`);
        } finally {
            hidePaymentLoading();
        }
    }

    function showLoading() {
        if (expensePagination) {
            expensePagination.innerHTML = '';
            expensePagination.classList.add('hidden');
        }
        expenseList.innerHTML = `
            <div class="card__body flex flex-col gap-3">
                ${Array(5).fill(0).map(() => `
                    <div class="flex items-center justify-between gap-4 py-2">
                        <div class="flex flex-col gap-2 flex-1">
                            <div class="selinggo-skeleton" style="width: 45%; height: 1rem;"></div>
                            <div class="selinggo-skeleton" style="width: 25%; height: 0.75rem;"></div>
                        </div>
                        <div class="selinggo-skeleton" style="width: 6rem; height: 1.25rem;"></div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    function showPaymentLoading(text = 'Memproses...') {
        let loadingOverlay = document.getElementById('payment-loading-overlay');
        if (!loadingOverlay) {
            loadingOverlay = document.createElement('div');
            loadingOverlay.id = 'payment-loading-overlay';
            loadingOverlay.className = 'selinggo-modal-backdrop';
            loadingOverlay.innerHTML = `
                <div class="card" style="min-width: 16rem;">
                    <div class="card__body flex flex-col items-center gap-3 py-6">
                        <div class="selinggo-spinner"></div>
                        <div id="loading-text" class="text-sm font-medium">${text}</div>
                    </div>
                </div>
            `;
            document.body.appendChild(loadingOverlay);
        } else {
            document.getElementById('loading-text').textContent = text;
            loadingOverlay.classList.remove('hidden');
        }
    }

    function hidePaymentLoading() {
        const loadingOverlay = document.getElementById('payment-loading-overlay');
        if (loadingOverlay) loadingOverlay.remove();
    }

    function showSuccessNotification(message) {
        showNotification(message, 'success');
    }

    function showErrorNotification(message) {
        showNotification(message, 'danger');
    }

    function showNotification(message, variant) {
        const notification = document.createElement('div');
        notification.className = `selinggo-toast selinggo-toast--${variant}`;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            if (notification.parentNode) notification.remove();
        }, 3000);
    }
});
