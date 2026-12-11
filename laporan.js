// laporan.js - Comprehensive Reports Module (Stisla v3 Meridian UI, Supabase logic untouched)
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

    let allInvoices = [];
    let allExpenses = [];
    let filteredInvoices = [];
    let filteredExpenses = [];
    let combinedData = [];
    let currentPage = 1;
    let pageSize = DEFAULT_PAGE_SIZE;
    let currentFilters = {
        periode: 'all',
        status: 'all',
        paymentMethod: 'all',
        customerSearch: '',
        startDate: null,
        endDate: null,
        includeExpenses: true
    };

    const backBtn = document.getElementById('back-btn');
    const filterBtn = document.getElementById('filter-btn');
    const filterModal = document.getElementById('filter-modal');
    const closeFilterModal = document.getElementById('close-filter-modal');
    const periodeFilter = document.getElementById('periode-filter');
    const customDateRange = document.getElementById('custom-date-range');
    const startDateInput = document.getElementById('start-date');
    const endDateInput = document.getElementById('end-date');
    const statusFilter = document.getElementById('status-filter');
    const paymentMethodFilter = document.getElementById('payment-method-filter');
    const customerSearch = document.getElementById('customer-search');
    const resetFilterBtn = document.getElementById('reset-filter-btn');
    const applyFilterBtn = document.getElementById('apply-filter-btn');
    const filterBadge = document.getElementById('filter-badge');
    const exportPdfBtn = document.getElementById('export-pdf-btn');
    const exportExcelBtn = document.getElementById('export-excel-btn');
    const loadingState = document.getElementById('loading-state');
    const tableContainer = document.getElementById('table-container');
    const tableBody = document.getElementById('table-body');
    const emptyState = document.getElementById('empty-state');
    const dataCount = document.getElementById('data-count');
    const reportPagination = document.getElementById('report-pagination');

    const totalPendapatan = document.getElementById('total-pendapatan');
    const totalTransaksi = document.getElementById('total-transaksi');
    const totalLunas = document.getElementById('total-lunas');
    const countLunas = document.getElementById('count-lunas');
    const totalUnpaid = document.getElementById('total-unpaid');
    const countUnpaid = document.getElementById('count-unpaid');
    const totalInstallment = document.getElementById('total-installment');
    const countInstallment = document.getElementById('count-installment');
    const totalPengeluaran = document.getElementById('total-pengeluaran');
    const countPengeluaran = document.getElementById('count-pengeluaran');

    const formatter = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
    });

    backBtn?.addEventListener('click', () => window.history.back());
    filterBtn.addEventListener('click', () => filterModal.classList.remove('hidden'));
    closeFilterModal.addEventListener('click', () => filterModal.classList.add('hidden'));

    filterModal.addEventListener('click', (e) => {
        if (e.target === filterModal) filterModal.classList.add('hidden');
    });

    periodeFilter.addEventListener('change', () => {
        if (periodeFilter.value === 'custom') {
            customDateRange.classList.remove('hidden');
        } else {
            customDateRange.classList.add('hidden');
        }
    });

    resetFilterBtn.addEventListener('click', () => resetFilters());
    applyFilterBtn.addEventListener('click', () => {
        applyFilters();
        filterModal.classList.add('hidden');
    });

    exportPdfBtn.addEventListener('click', () => exportToPDF());
    exportExcelBtn.addEventListener('click', () => exportToExcel());

    async function fetchData() {
        try {
            showLoading();

            const { data: invoices, error: invoiceError } = await supabase
                .from('invoices')
                .select(`
                    *,
                    profiles:customer_id (
                        full_name,
                        idpl
                    )
                `)
                .order('created_at', { ascending: false });

            if (invoiceError) throw invoiceError;

            const { data: expenses, error: expenseError } = await supabase
                .from('expenses')
                .select('*')
                .order('expense_date', { ascending: false });

            if (expenseError) throw expenseError;

            allInvoices = invoices || [];
            allExpenses = expenses || [];
            filteredInvoices = [...allInvoices];
            filteredExpenses = [...allExpenses];

            updateDisplay();
            hideLoading();
        } catch (error) {
            console.error('Error fetching data:', error);
            hideLoading();
            showError('Gagal memuat data: ' + error.message);
        }
    }

    function applyFilters() {
        currentFilters.periode = periodeFilter.value;
        currentFilters.status = statusFilter.value;
        currentFilters.paymentMethod = paymentMethodFilter.value;
        currentFilters.customerSearch = customerSearch.value.trim().toLowerCase();
        currentFilters.startDate = startDateInput.value;
        currentFilters.endDate = endDateInput.value;

        filteredInvoices = [...allInvoices];

        if (currentFilters.periode !== 'all') {
            filteredInvoices = filteredInvoices.filter((invoice) => {
                const createdDate = new Date(invoice.created_at);
                const now = new Date();

                switch (currentFilters.periode) {
                    case 'bulan-ini':
                        return createdDate.getMonth() === now.getMonth() && createdDate.getFullYear() === now.getFullYear();
                    case 'bulan-lalu': {
                        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                        return createdDate.getMonth() === lastMonth.getMonth() && createdDate.getFullYear() === lastMonth.getFullYear();
                    }
                    case '3-bulan': {
                        const threeMonthsAgo = new Date(now.setMonth(now.getMonth() - 3));
                        return createdDate >= threeMonthsAgo;
                    }
                    case '6-bulan': {
                        const sixMonthsAgo = new Date(now.setMonth(now.getMonth() - 6));
                        return createdDate >= sixMonthsAgo;
                    }
                    case 'tahun-ini':
                        return createdDate.getFullYear() === now.getFullYear();
                    case 'custom':
                        if (currentFilters.startDate && currentFilters.endDate) {
                            const start = new Date(currentFilters.startDate);
                            const end = new Date(currentFilters.endDate);
                            end.setHours(23, 59, 59);
                            return createdDate >= start && createdDate <= end;
                        }
                        return true;
                    default:
                        return true;
                }
            });
        }

        if (currentFilters.status !== 'all') {
            filteredInvoices = filteredInvoices.filter((invoice) => invoice.status === currentFilters.status);
        }

        if (currentFilters.paymentMethod !== 'all') {
            filteredInvoices = filteredInvoices.filter((invoice) => {
                if (invoice.status === 'paid' || invoice.status === 'installment') {
                    const method = invoice.payment_method?.toLowerCase() || '';
                    return method.includes(currentFilters.paymentMethod.toLowerCase());
                }
                return false;
            });
        }

        if (currentFilters.customerSearch) {
            filteredInvoices = filteredInvoices.filter((invoice) => {
                const customerName = invoice.profiles?.full_name?.toLowerCase() || '';
                const customerIdpl = invoice.profiles?.idpl?.toLowerCase() || '';
                return customerName.includes(currentFilters.customerSearch) || customerIdpl.includes(currentFilters.customerSearch);
            });
        }

        filteredExpenses = [...allExpenses];

        if (currentFilters.periode !== 'all') {
            filteredExpenses = filteredExpenses.filter((expense) => {
                const expenseDate = new Date(expense.expense_date);
                const now = new Date();

                switch (currentFilters.periode) {
                    case 'bulan-ini':
                        return expenseDate.getMonth() === now.getMonth() && expenseDate.getFullYear() === now.getFullYear();
                    case 'bulan-lalu': {
                        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                        return expenseDate.getMonth() === lastMonth.getMonth() && expenseDate.getFullYear() === lastMonth.getFullYear();
                    }
                    case '3-bulan': {
                        const threeMonthsAgo = new Date(now.setMonth(now.getMonth() - 3));
                        return expenseDate >= threeMonthsAgo;
                    }
                    case '6-bulan': {
                        const sixMonthsAgo = new Date(now.setMonth(now.getMonth() - 6));
                        return expenseDate >= sixMonthsAgo;
                    }
                    case 'tahun-ini':
                        return expenseDate.getFullYear() === now.getFullYear();
                    case 'custom':
                        if (currentFilters.startDate && currentFilters.endDate) {
                            const start = new Date(currentFilters.startDate);
                            const end = new Date(currentFilters.endDate);
                            end.setHours(23, 59, 59);
                            return expenseDate >= start && expenseDate <= end;
                        }
                        return true;
                    default:
                        return true;
                }
            });
        }

        currentPage = 1;
        updateDisplay();
        updateFilterBadge();
    }

    function resetFilters() {
        periodeFilter.value = 'all';
        statusFilter.value = 'all';
        paymentMethodFilter.value = 'all';
        customerSearch.value = '';
        startDateInput.value = '';
        endDateInput.value = '';
        customDateRange.classList.add('hidden');

        currentFilters = {
            periode: 'all',
            status: 'all',
            paymentMethod: 'all',
            customerSearch: '',
            startDate: null,
            endDate: null
        };

        filteredInvoices = [...allInvoices];
        filteredExpenses = [...allExpenses];
        currentPage = 1;
        updateDisplay();
        updateFilterBadge();
    }

    function updateFilterBadge() {
        const activeFilters = Object.entries(currentFilters).filter(
            ([key, val]) => key !== 'includeExpenses' && val && val !== 'all' && val !== ''
        ).length;

        if (activeFilters > 0) {
            filterBadge.textContent = activeFilters;
            filterBadge.classList.remove('hidden');
        } else {
            filterBadge.classList.add('hidden');
        }
    }

    function updateDisplay() {
        updateSummary();
        updateTable();
    }

    function updateSummary() {
        const paid = filteredInvoices.filter((inv) => inv.status === 'paid');
        const unpaid = filteredInvoices.filter((inv) => inv.status === 'unpaid');
        const installment = filteredInvoices.filter((inv) => inv.status === 'installment');

        const totalPendapatanValue = paid.reduce((sum, inv) => sum + (inv.total_due || 0), 0);
        const totalLunasValue = paid.reduce((sum, inv) => sum + (inv.total_due || 0), 0);
        const totalUnpaidValue = unpaid.reduce((sum, inv) => sum + (inv.amount || 0), 0);
        const totalInstallmentValue = installment.reduce((sum, inv) => sum + (inv.amount_paid || 0), 0);
        const totalPengeluaranValue = filteredExpenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);

        totalPendapatan.textContent = formatter.format(totalPendapatanValue);
        totalTransaksi.textContent = `${paid.length} Transaksi`;

        totalLunas.textContent = formatter.format(totalLunasValue);
        countLunas.textContent = `${paid.length} Tagihan`;

        totalUnpaid.textContent = formatter.format(totalUnpaidValue);
        countUnpaid.textContent = `${unpaid.length} Tagihan`;

        totalInstallment.textContent = formatter.format(totalInstallmentValue);
        countInstallment.textContent = `${installment.length} Tagihan`;

        totalPengeluaran.textContent = formatter.format(totalPengeluaranValue);
        countPengeluaran.textContent = `${filteredExpenses.length} Pengeluaran`;
    }

    function updateTable() {
        combinedData = [];

        filteredInvoices.forEach((invoice) => {
            combinedData.push({
                type: 'income',
                date: invoice.paid_at || invoice.created_at,
                customerName: invoice.profiles?.full_name || 'N/A',
                customerIdpl: invoice.profiles?.idpl || 'N/A',
                description: invoice.invoice_period || '-',
                amount: invoice.status === 'paid' ? invoice.total_due : invoice.amount,
                status: invoice.status,
                paymentMethod: invoice.payment_method || '-',
                data: invoice
            });
        });

        filteredExpenses.forEach((expense) => {
            combinedData.push({
                type: 'expense',
                date: expense.expense_date,
                customerName: '-',
                customerIdpl: '-',
                description: expense.description || '-',
                amount: parseFloat(expense.amount) || 0,
                status: 'expense',
                paymentMethod: '-',
                data: expense
            });
        });

        combinedData.sort((a, b) => new Date(b.date) - new Date(a.date));

        if (combinedData.length === 0) {
            showEmptyState();
            return;
        }

        tableContainer.classList.remove('hidden');
        emptyState.classList.add('hidden');
        dataCount.textContent = `Menampilkan ${combinedData.length} data (${filteredInvoices.length} pendapatan, ${filteredExpenses.length} pengeluaran)`;

        renderTablePage();
    }

    function renderTablePage() {
        const pageInfo = paginateArray(combinedData, currentPage, pageSize);
        currentPage = pageInfo.currentPage;

        tableBody.innerHTML = '';

        pageInfo.items.forEach((item, index) => {
            const row = document.createElement('tr');

            const statusBadge = item.type === 'expense'
                ? '<span class="badge badge--soft badge--primary">Pengeluaran</span>'
                : getStatusBadge(item.status);

            const displayDate = new Date(item.date).toLocaleDateString('id-ID');
            const amountText = item.type === 'expense'
                ? `<span style="color: var(--color-danger);">-${formatter.format(item.amount)}</span>`
                : `<span style="color: var(--color-success);">+${formatter.format(item.amount)}</span>`;

            row.innerHTML = `
                <td class="text-muted-foreground selinggo-num">${pageInfo.startItem + index}</td>
                <td class="font-medium">${item.customerName}</td>
                <td class="text-xs text-muted-foreground"><code>${item.customerIdpl}</code></td>
                <td>${item.description}</td>
                <td class="text-end font-semibold selinggo-num">${amountText}</td>
                <td>${statusBadge}</td>
                <td class="text-xs text-muted-foreground selinggo-num">${displayDate}</td>
                <td class="text-xs text-muted-foreground">${item.paymentMethod}</td>
            `;

            tableBody.appendChild(row);
        });

        renderStislaPagination(reportPagination, {
            totalItems: pageInfo.totalItems,
            currentPage: pageInfo.currentPage,
            pageSize: pageInfo.pageSize,
            itemLabel: 'data laporan',
            onPageChange: (nextPage) => {
                currentPage = nextPage;
                renderTablePage();
                tableContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            },
            onPageSizeChange: (nextSize) => {
                pageSize = nextSize;
                currentPage = 1;
                renderTablePage();
            }
        });
    }

    function getStatusBadge(status) {
        const badges = {
            paid: '<span class="badge badge--soft badge--success">Lunas</span>',
            unpaid: '<span class="badge badge--soft badge--danger">Belum Bayar</span>',
            installment: '<span class="badge badge--soft badge--warning">Cicilan</span>'
        };
        return badges[status] || '<span class="badge badge--soft badge--neutral">Unknown</span>';
    }

    function showLoading() {
        loadingState.classList.remove('hidden');
        tableContainer.classList.add('hidden');
        emptyState.classList.add('hidden');
        if (reportPagination) {
            reportPagination.innerHTML = '';
            reportPagination.classList.add('hidden');
        }
    }

    function hideLoading() {
        loadingState.classList.add('hidden');
    }

    function showEmptyState() {
        emptyState.classList.remove('hidden');
        tableContainer.classList.add('hidden');
        dataCount.textContent = 'Menampilkan 0 data';
        if (reportPagination) {
            reportPagination.innerHTML = '';
            reportPagination.classList.add('hidden');
        }
    }

    function showError(message) {
        alert(message);
    }

    function exportToPDF() {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();

            doc.setFontSize(18);
            doc.setFont(undefined, 'bold');
            doc.text('LAPORAN KEUANGAN', 14, 15);

            doc.setFontSize(10);
            doc.setFont(undefined, 'normal');
            doc.text(`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}`, 14, 22);

            doc.setFontSize(11);
            doc.setFont(undefined, 'bold');
            doc.text('RINGKASAN:', 14, 32);

            doc.setFont(undefined, 'normal');
            const paidTotal = filteredInvoices.filter((inv) => inv.status === 'paid').reduce((sum, inv) => sum + (inv.total_due || 0), 0);
            const unpaidTotal = filteredInvoices.filter((inv) => inv.status === 'unpaid').reduce((sum, inv) => sum + (inv.amount || 0), 0);
            const expenseTotal = filteredExpenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
            const netIncome = paidTotal - expenseTotal;

            doc.text(`Total Pendapatan (Lunas): ${formatter.format(paidTotal)}`, 14, 38);
            doc.text(`Total Pengeluaran: ${formatter.format(expenseTotal)}`, 14, 44);
            doc.text(`Pendapatan Bersih: ${formatter.format(netIncome)}`, 14, 50);
            doc.text(`Total Belum Bayar: ${formatter.format(unpaidTotal)}`, 14, 56);
            doc.text(`Jumlah Data: ${filteredInvoices.length} tagihan, ${filteredExpenses.length} pengeluaran`, 14, 62);

            const tableData = combinedData.map((item, index) => {
                const displayDate = new Date(item.date).toLocaleDateString('id-ID');
                const amountStr = formatter.format(item.amount);
                const statusStr = item.type === 'expense' ? 'Pengeluaran' : getStatusText(item.status);

                return [
                    index + 1,
                    item.customerName,
                    item.customerIdpl,
                    item.description,
                    item.type === 'expense' ? `-${amountStr}` : `+${amountStr}`,
                    statusStr,
                    displayDate,
                    item.paymentMethod
                ];
            });

            doc.autoTable({
                startY: 70,
                head: [['No', 'Nama', 'ID', 'Keterangan', 'Jumlah', 'Status', 'Tanggal', 'Metode']],
                body: tableData,
                theme: 'striped',
                headStyles: {
                    fillColor: [104, 63, 228],
                    textColor: 255,
                    fontStyle: 'bold'
                },
                styles: { fontSize: 8, cellPadding: 2 },
                columnStyles: { 0: { cellWidth: 10 }, 4: { halign: 'right' } }
            });

            const filename = `Laporan_Keuangan_${new Date().toISOString().split('T')[0]}.pdf`;
            doc.save(filename);
            showSuccessNotification('PDF berhasil diexport!');
        } catch (error) {
            console.error('Error exporting PDF:', error);
            showError('Gagal export PDF: ' + error.message);
        }
    }

    function exportToExcel() {
        try {
            const excelData = combinedData.map((item, index) => {
                const displayDate = new Date(item.date).toLocaleDateString('id-ID');
                const amount = item.amount || 0;
                const statusStr = item.type === 'expense' ? 'Pengeluaran' : getStatusText(item.status);

                return {
                    No: index + 1,
                    Tipe: item.type === 'expense' ? 'Pengeluaran' : 'Pendapatan',
                    'Nama Pelanggan': item.customerName,
                    'ID Pelanggan': item.customerIdpl,
                    Keterangan: item.description,
                    Jumlah: item.type === 'expense' ? -amount : amount,
                    Status: statusStr,
                    Tanggal: displayDate,
                    'Metode Pembayaran': item.paymentMethod
                };
            });

            const ws = XLSX.utils.json_to_sheet(excelData);
            ws['!cols'] = [
                { wch: 5 }, { wch: 12 }, { wch: 25 }, { wch: 15 },
                { wch: 30 }, { wch: 15 }, { wch: 12 }, { wch: 15 }, { wch: 15 }
            ];

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Laporan Keuangan');

            const paidTotal = filteredInvoices.filter((inv) => inv.status === 'paid').reduce((sum, inv) => sum + (inv.total_due || 0), 0);
            const unpaidTotal = filteredInvoices.filter((inv) => inv.status === 'unpaid').reduce((sum, inv) => sum + (inv.amount || 0), 0);
            const installmentTotal = filteredInvoices.filter((inv) => inv.status === 'installment').reduce((sum, inv) => sum + (inv.amount_paid || 0), 0);
            const expenseTotal = filteredExpenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
            const netIncome = paidTotal - expenseTotal;

            const summaryData = [
                { Keterangan: 'Total Pendapatan (Lunas)', Jumlah: paidTotal },
                { Keterangan: 'Total Pengeluaran', Jumlah: expenseTotal },
                { Keterangan: 'Pendapatan Bersih', Jumlah: netIncome },
                { Keterangan: 'Total Belum Bayar', Jumlah: unpaidTotal },
                { Keterangan: 'Total Cicilan', Jumlah: installmentTotal },
                { Keterangan: 'Jumlah Tagihan', Jumlah: `${filteredInvoices.length} tagihan` },
                { Keterangan: 'Jumlah Pengeluaran', Jumlah: `${filteredExpenses.length} pengeluaran` }
            ];
            const wsSummary = XLSX.utils.json_to_sheet(summaryData);
            wsSummary['!cols'] = [{ wch: 30 }, { wch: 20 }];
            XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

            const filename = `Laporan_Keuangan_${new Date().toISOString().split('T')[0]}.xlsx`;
            XLSX.writeFile(wb, filename);
            showSuccessNotification('Excel berhasil diexport!');
        } catch (error) {
            console.error('Error exporting Excel:', error);
            showError('Gagal export Excel: ' + error.message);
        }
    }

    function getStatusText(status) {
        const statusMap = {
            paid: 'Lunas',
            unpaid: 'Belum Bayar',
            installment: 'Cicilan'
        };
        return statusMap[status] || 'Unknown';
    }

    function showSuccessNotification(message) {
        const notification = document.createElement('div');
        notification.className = 'selinggo-toast selinggo-toast--success';
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    await fetchData();
});
