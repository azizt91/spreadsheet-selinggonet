// dashboard.js (Supabase version - Stisla v3 Meridian UI)
import { supabase } from './supabase-client.js';
import { requireRole, initLogout } from './auth.js';
import { addNotificationIconToHeader, initNotificationBadge } from './notification-badge.js';

document.addEventListener('DOMContentLoaded', async function () {
    // Ensure the user is an ADMIN, otherwise redirect.
    const user = await requireRole('ADMIN');
    if (!user) return; // Stop execution if not authenticated

    initLogout('dashboard-logout-btn');
    initLogout('sidebar-logout-btn');
    populateUserInfo(user);

    // Inisialisasi ikon notifikasi dan badge
    addNotificationIconToHeader();
    initNotificationBadge(user.id);

    // Populate user info into topbar & page greeting
    async function populateUserInfo(user) {
        const userGreeting = document.getElementById('user-greeting');
        const userEmail = document.getElementById('user-email');
        const topbarUserName = document.getElementById('topbar-user-name');
        const topbarUserHead = document.getElementById('topbarUserHead');
        const userAvatarImg = document.getElementById('user-avatar-img');
        const userAvatarFallback = document.getElementById('user-avatar-fallback');

        if (userEmail) {
            userEmail.textContent = user.email || '';
        }

        try {
            const { data: profile, error } = await supabase
                .from('profiles')
                .select('full_name, photo_url')
                .eq('id', user.id)
                .single();

            if (error) throw error;

            const displayName = (profile && profile.full_name) ? profile.full_name : 'Admin';
            const initials = displayName
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part.charAt(0).toUpperCase())
                .join('') || 'A';

            if (userGreeting) {
                userGreeting.textContent = '';
                userGreeting.appendChild(document.createTextNode('Halo, '));
                const nameSpan = document.createElement('span');
                nameSpan.textContent = displayName;
                userGreeting.appendChild(nameSpan);
                userGreeting.appendChild(document.createTextNode(' 👋'));
            }
            if (topbarUserName) topbarUserName.textContent = displayName;
            if (topbarUserHead) topbarUserHead.textContent = displayName;
            if (userAvatarFallback) userAvatarFallback.textContent = initials;

            if (profile && profile.photo_url && userAvatarImg) {
                userAvatarImg.src = profile.photo_url;
                userAvatarImg.classList.remove('avatar__image--hidden');
            }
        } catch (error) {
            console.error('Error fetching user profile:', error);
            if (userGreeting) userGreeting.textContent = 'Halo, Admin 👋';
        }
    }

    // DOM Selectors
    const filterBulan = document.getElementById('filter-bulan');
    const filterTahun = document.getElementById('filter-tahun');
    const cardsContainer = document.getElementById('cards-container');
    const chartsWrapper = document.getElementById('charts-wrapper');
    const chartsSkeletonContainer = document.getElementById('charts-skeleton-container');

    // State untuk visibility nominal (gunakan localStorage)
    let nominalVisibility = {
        profit: localStorage.getItem('visibility_profit') !== 'false',
        pendapatan: localStorage.getItem('visibility_pendapatan') !== 'false',
        pengeluaran: localStorage.getItem('visibility_pengeluaran') !== 'false'
    };

    // Cache last charts payload for instant dark/light theme re-rendering
    let lastChartsData = null;

    // Solar SVG Icons (CC BY 4.0, matches Stisla v3 Meridian)
    const EYE_OPEN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.275 15.296C2.425 14.192 2 13.639 2 12c0-1.64.425-2.191 1.275-3.296C4.972 6.5 7.818 4 12 4s7.028 2.5 8.725 4.704C21.575 9.81 22 10.361 22 12c0 1.64-.425 2.191-1.275 3.296C19.028 17.5 16.182 20 12 20s-7.028-2.5-8.725-4.704Z"/><path d="M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z"/></g></svg>`;
    const EYE_CLOSED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M2 12s3.5-7 10-7s10 7 10 7s-3.5 7-10 7s-10-7-10-7Z" opacity=".4"/><path d="m3 3l18 18"/><path d="M10.584 10.587a2 2 0 0 0 2.828 2.83"/></g></svg>`;

    const CARD_ICONS = {
        profit: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path stroke-linecap="round" d="M12 17v1m0-12v1m3 2.5C15 8.12 13.657 7 12 7S9 8.12 9 9.5s1.343 2.5 3 2.5s3 1.12 3 2.5s-1.343 2.5-3 2.5s-3-1.12-3-2.5"/></g></svg>`,
        pendapatan: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12c0-4.714 0-7.071 1.464-8.536C4.93 2 7.286 2 12 2s7.071 0 8.535 1.464C22 4.93 22 7.286 22 12s0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12Z"/><path stroke-linecap="round" stroke-linejoin="round" d="m7 14l2.293-2.293a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 0 1.414 0L17 10m0 0v2.5m0-2.5h-2.5"/></g></svg>`,
        pengeluaran: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12c0-4.714 0-7.071 1.464-8.536C4.93 2 7.286 2 12 2s7.071 0 8.535 1.464C22 4.93 22 7.286 22 12s0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12Z"/><path stroke-linecap="round" stroke-linejoin="round" d="m7 10l2.293 2.293a1 1 0 0 0 1.414 0l1.586-1.586a1 1 0 0 1 1.414 0L17 14m0 0v-2.5m0 2.5h-2.5"/></g></svg>`,
        active_customers: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="6" r="4"/><path d="M15 9a3 3 0 1 0 0-6"/><ellipse cx="9" cy="17" rx="7" ry="4"/><path stroke-linecap="round" d="M18 14c1.754.385 3 1.359 3 2.5c0 1.03-1.014 1.923-2.5 2.37"/></g></svg>`,
        inactive_customers: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="6" r="4"/><path stroke-linecap="round" d="M15 20.615c-.91.247-1.926.385-3 .385c-4.418 0-8-1.79-8-4s3.582-4 8-4c1.074 0 2.09.138 3 .385M18 16l3 3m0-3l-3 3"/></g></svg>`,
        unpaid: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l2.5 2.5"/></g></svg>`,
        paid: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path stroke-linecap="round" stroke-linejoin="round" d="m8.5 12.5l2 2l5-5"/></g></svg>`,
        arrowRight: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 12h16m0 0l-6-6m6 6l-6 6"/></svg>`
    };

    // Initial Setup
    populateFilters();
    initializeEventListeners();

    // Show loading immediately before any async operations
    showLoading();
    showChartsLoading();

    fetchDashboardStats();

    function populateFilters() {
        const namaBulan = [
            'Semua Bulan', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ];
        const sekarang = new Date();
        const bulanIni = sekarang.getMonth() + 1;
        const tahunIni = sekarang.getFullYear();

        namaBulan.forEach((bulan, index) => {
            const option = document.createElement('option');
            option.value = index; // Use 0 for "Semua Bulan"
            option.textContent = bulan;
            if (index === bulanIni) {
                option.selected = true;
            }
            filterBulan.appendChild(option);
        });

        for (let i = 0; i < 4; i++) {
            const tahun = tahunIni - i;
            const option = document.createElement('option');
            option.value = tahun;
            option.textContent = tahun;
            filterTahun.appendChild(option);
        }
    }

    function initializeEventListeners() {
        filterBulan.addEventListener('change', fetchDashboardStats);
        filterTahun.addEventListener('change', fetchDashboardStats);

        // Re-theme Chart.js instances when Stisla light/dark theme changes
        window.addEventListener('stisla:themechange', () => {
            if (lastChartsData) {
                renderCharts(lastChartsData);
            }
        });
    }

    async function fetchDashboardStats() {
        const month_filter = parseInt(filterBulan.value, 10);
        const year_filter = parseInt(filterTahun.value, 10);

        if (!document.querySelector('.skeleton-card')) {
            showLoading();
        }

        try {
            // Call the RPC function in Supabase for stats (UNCHANGED)
            const { data: stats, error } = await supabase.rpc('get_dashboard_stats', {
                p_month: month_filter,
                p_year: year_filter
            });

            if (error) {
                throw new Error(`Supabase RPC Error: ${error.message}`);
            }

            // Call the RPC function for charts data (UNCHANGED)
            const { data: chartsData, error: chartsError } = await supabase.rpc('get_dashboard_charts_data', {
                p_months: 6
            });

            if (chartsError) {
                console.warn('Charts data error:', chartsError.message);
            }

            // Hitungan modem Up/Down dari Netwatch MikroTik (admin saja).
            // Data basi >3 menit tidak dihitung sebagai Down.
            let netwatch = { up: 0, down: 0, stale: true };
            try {
                const { data: nwRows } = await supabase
                    .from('profiles')
                    .select('netwatch_status, netwatch_updated_at')
                    .eq('role', 'USER')
                    .eq('status', 'AKTIF');
                const freshAfter = Date.now() - 3 * 60 * 1000;
                (nwRows || []).forEach(r => {
                    const t = r.netwatch_updated_at
                        ? new Date(r.netwatch_updated_at).getTime() : 0;
                    if (t > freshAfter) {
                        netwatch.stale = false;
                        if (r.netwatch_status === 'up') netwatch.up++;
                        else if (r.netwatch_status === 'down') netwatch.down++;
                    }
                });
            } catch (e) {
                console.warn('Netwatch counts error:', e);
            }

            hideLoading();
            displayStats(stats[0], netwatch);

            if (chartsData) {
                lastChartsData = chartsData;
                renderCharts(chartsData);
                hideChartsLoading();
            } else {
                hideChartsLoading();
            }
        } catch (error) {
            console.error('Error fetching dashboard stats:', error);
            hideLoading();
            hideChartsLoading();
            cardsContainer.innerHTML = `
                <div class="col-span-12">
                    <div class="card">
                        <div class="card__body text-center py-8">
                            <p class="text-sm" style="color: var(--color-danger);">Gagal memuat data: ${error.message}</p>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    // Fungsi untuk toggle visibility nominal
    function toggleNominalVisibility(cardType) {
        nominalVisibility[cardType] = !nominalVisibility[cardType];
        localStorage.setItem(`visibility_${cardType}`, nominalVisibility[cardType]);

        const valueElement = document.getElementById(`value-${cardType}`);
        const eyeIcon = document.getElementById(`eye-icon-${cardType}`);

        if (valueElement && eyeIcon) {
            if (nominalVisibility[cardType]) {
                valueElement.textContent = valueElement.dataset.originalValue;
                eyeIcon.innerHTML = EYE_OPEN_SVG;
            } else {
                valueElement.textContent = 'Rp ...';
                eyeIcon.innerHTML = EYE_CLOSED_SVG;
            }
        }
    }

    function displayStats(stats, netwatch) {
        cardsContainer.innerHTML = '';

        const formatter = new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        });

        const selectedMonth = filterBulan.value;
        const selectedYear = filterTahun.value;

        // URL dengan parameter filter (UNCHANGED)
        const unpaidLink = `tagihan.html?status=unpaid&bulan=${selectedMonth}&tahun=${selectedYear}`;
        const paidLink = `tagihan.html?status=paid&bulan=${selectedMonth}&tahun=${selectedYear}`;
        const activeCustomersLink = `pelanggan.html?status=AKTIF`;
        const inactiveCustomersLink = `pelanggan.html?status=NONAKTIF`;

        const activeCount = Number(stats.active_customers || 0);
        const inactiveCount = Number(stats.inactive_customers || 0);
        const totalCustomers = activeCount + inactiveCount;
        const activePct = totalCustomers > 0 ? Math.round((activeCount / totalCustomers) * 100) : 0;
        const inactivePct = totalCustomers > 0 ? Math.round((inactiveCount / totalCustomers) * 100) : 0;

        const unpaidCount = Number(stats.unpaid_invoices_count || 0);
        const paidCount = Number(stats.paid_invoices_count || 0);
        const totalInvoices = unpaidCount + paidCount;
        const paidPct = totalInvoices > 0 ? Math.round((paidCount / totalInvoices) * 100) : 0;
        const unpaidPct = totalInvoices > 0 ? Math.round((unpaidCount / totalInvoices) * 100) : 0;

        const statsCards = [
            // Row 1: Financial KPIs (3 columns on xl)
            {
                label: 'Profit Bersih',
                value: formatter.format(stats.profit || 0),
                icon: CARD_ICONS.profit,
                tone: 'primary',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-4',
                hideToggle: true,
                cardType: 'profit',
                isCurrency: true
            },
            {
                label: 'Total Pendapatan',
                value: formatter.format(stats.total_revenue || 0),
                icon: CARD_ICONS.pendapatan,
                tone: 'success',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-4',
                hideToggle: true,
                cardType: 'pendapatan',
                isCurrency: true
            },
            {
                label: 'Total Pengeluaran',
                value: formatter.format(stats.total_expenses || 0),
                icon: CARD_ICONS.pengeluaran,
                tone: 'danger',
                colClass: 'col-span-12 sm:col-span-12 xl:col-span-4',
                hideToggle: true,
                cardType: 'pengeluaran',
                isCurrency: true
            },
            // Row 2: Operational KPIs (4 clickable columns on xl)
            {
                label: 'Pelanggan Aktif',
                value: activeCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.active_customers,
                tone: 'success',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${activePct}%`,
                badgeTone: 'success',
                link: activeCustomersLink,
                footerHint: 'Kelola pelanggan aktif'
            },
            {
                label: 'Modem Up / Down',
                value: netwatch && !netwatch.stale ? `${netwatch.up} / ${netwatch.down}` : '—',
                icon: CARD_ICONS.active_customers,
                tone: 'info',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                link: activeCustomersLink,
                footerHint: 'Status Netwatch MikroTik'
            },
            {
                label: 'Pelanggan Tdk Aktif',
                value: inactiveCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.inactive_customers,
                tone: 'warning',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${inactivePct}%`,
                badgeTone: 'warning',
                link: inactiveCustomersLink,
                footerHint: 'Lihat pelanggan nonaktif'
            },
            {
                label: 'Belum Dibayar',
                value: unpaidCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.unpaid,
                tone: 'danger',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${unpaidPct}%`,
                badgeTone: 'danger',
                link: unpaidLink,
                footerHint: 'Lihat tagihan tertunggak'
            },
            {
                label: 'Lunas Bulan Ini',
                value: paidCount.toLocaleString('id-ID'),
                icon: CARD_ICONS.paid,
                tone: 'info',
                colClass: 'col-span-12 sm:col-span-6 xl:col-span-3',
                badgeText: `${paidPct}%`,
                badgeTone: 'info',
                link: paidLink,
                footerHint: 'Lihat tagihan lunas'
            }
        ];

        statsCards.forEach((card) => {
            const colEl = document.createElement('div');
            colEl.className = card.colClass;

            const isVisible = card.hideToggle ? nominalVisibility[card.cardType] : true;
            const displayValue = isVisible ? card.value : 'Rp ...';
            const eyeIconSVG = isVisible ? EYE_OPEN_SVG : EYE_CLOSED_SVG;

            const rightControl = card.hideToggle
                ? `<button type="button" class="button button--ghost button--neutral button--icon-only button--sm" id="eye-btn-${card.cardType}" aria-label="Tampilkan atau sembunyikan nominal" title="Tampilkan / sembunyikan nominal"><span id="eye-icon-${card.cardType}">${eyeIconSVG}</span></button>`
                : (card.badgeText ? `<span class="badge badge--soft badge--${card.badgeTone}">${card.badgeText}</span>` : '');

            const valueClass = card.isCurrency ? 'stat__value--currency' : 'stat__value--count';
            const valueIdAttr = card.cardType ? `id="value-${card.cardType}"` : '';

            colEl.innerHTML = `
                <div class="card card--stat ${card.link ? 'card--clickable' : ''}">
                    <div class="card__body">
                        <div class="flex justify-between items-center">
                            <span class="icon-box icon-box--${card.tone} icon-box--lg">${card.icon}</span>
                            ${rightControl}
                        </div>
                        <div class="stat">
                            <div class="${valueClass}" ${valueIdAttr} data-original-value="${card.value}">${displayValue}</div>
                            <div class="stat__label text-eyebrow">${card.label}</div>
                        </div>
                        ${card.link ? `
                            <div class="stat-card-footer">
                                <span>${card.footerHint}</span>
                                <span class="stat-card-footer__link">Detail ${CARD_ICONS.arrowRight}</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;

            if (card.hideToggle) {
                const eyeBtn = colEl.querySelector(`#eye-btn-${card.cardType}`);
                if (eyeBtn) {
                    eyeBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        toggleNominalVisibility(card.cardType);
                    });
                }
            }

            if (card.link) {
                const cardEl = colEl.querySelector('.card');
                cardEl.addEventListener('click', () => {
                    window.location.href = card.link;
                });
            }

            cardsContainer.appendChild(colEl);
        });
    }

    function showLoading() {
        cardsContainer.innerHTML = '';
        const colClasses = [
            'col-span-12 sm:col-span-6 xl:col-span-4',
            'col-span-12 sm:col-span-6 xl:col-span-4',
            'col-span-12 sm:col-span-12 xl:col-span-4',
            'col-span-12 sm:col-span-6 xl:col-span-3',
            'col-span-12 sm:col-span-6 xl:col-span-3',
            'col-span-12 sm:col-span-6 xl:col-span-3',
            'col-span-12 sm:col-span-6 xl:col-span-3'
        ];

        colClasses.forEach((cls) => {
            const colEl = document.createElement('div');
            colEl.className = `${cls} skeleton-card`;
            colEl.innerHTML = `
                <div class="card card--stat">
                    <div class="card__body">
                        <div class="flex justify-between items-center">
                            <div class="selinggo-skeleton selinggo-skeleton--circle" style="width: 2.75rem; height: 2.75rem;"></div>
                            <div class="selinggo-skeleton" style="width: 3rem; height: 1.5rem;"></div>
                        </div>
                        <div class="stat" style="margin-top: 0.5rem;">
                            <div class="selinggo-skeleton" style="width: 65%; height: 2rem;"></div>
                            <div class="selinggo-skeleton" style="width: 45%; height: 0.875rem; margin-top: 0.35rem;"></div>
                        </div>
                    </div>
                </div>
            `;
            cardsContainer.appendChild(colEl);
        });
    }

    function hideLoading() {
        const skeletonCards = document.querySelectorAll('.skeleton-card');
        skeletonCards.forEach((card) => card.remove());
    }

    function showChartsLoading() {
        chartsSkeletonContainer.innerHTML = '';
        chartsWrapper.style.display = 'none';
        chartsSkeletonContainer.style.display = 'grid';

        for (let i = 0; i < 4; i++) {
            const col = document.createElement('div');
            col.className = 'col-span-12 lg:col-span-6';
            col.innerHTML = `
                <div class="card">
                    <div class="card__header">
                        <div class="selinggo-skeleton" style="width: 10rem; height: 1.25rem;"></div>
                        <div class="selinggo-skeleton" style="width: 5.5rem; height: 1.25rem;"></div>
                    </div>
                    <div class="card__body">
                        <div class="selinggo-skeleton" style="width: 100%; height: 260px;"></div>
                    </div>
                </div>
            `;
            chartsSkeletonContainer.appendChild(col);
        }
    }

    function hideChartsLoading() {
        chartsSkeletonContainer.style.display = 'none';
        chartsWrapper.style.display = 'grid';
    }

    // Helper: read current Stisla theme colors for Chart.js
    function getChartThemeColors() {
        const styles = getComputedStyle(document.documentElement);
        const textColor = styles.getPropertyValue('--color-muted-foreground').trim() || '#64748b';
        const borderColor = styles.getPropertyValue('--color-border').trim() || 'rgba(148, 163, 184, 0.2)';
        return { textColor, borderColor };
    }

    // Chart instances
    let revenueChart = null;
    let paymentStatusChart = null;
    let customerGrowthChart = null;
    let customerTotalChart = null;

    // Chart rendering function
    function renderCharts(chartsData) {
        try {
            if (revenueChart) revenueChart.destroy();
            if (paymentStatusChart) paymentStatusChart.destroy();
            if (customerGrowthChart) customerGrowthChart.destroy();
            if (customerTotalChart) customerTotalChart.destroy();

            const { textColor, borderColor } = getChartThemeColors();

            // Revenue & Profit Line Chart
            const revenueCtx = document.getElementById('revenueChart');
            if (revenueCtx && chartsData.revenue_chart) {
                revenueChart = new Chart(revenueCtx, {
                    type: 'line',
                    data: chartsData.revenue_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'top',
                                labels: {
                                    color: textColor,
                                    usePointStyle: true,
                                    padding: 20,
                                    font: { size: 12, family: 'Inter, sans-serif' }
                                }
                            },
                            tooltip: {
                                mode: 'index',
                                intersect: false,
                                callbacks: {
                                    label: function (context) {
                                        return (
                                            context.dataset.label +
                                            ': Rp ' +
                                            new Intl.NumberFormat('id-ID').format(context.parsed.y)
                                        );
                                    }
                                }
                            }
                        },
                        scales: {
                            x: {
                                ticks: { color: textColor },
                                grid: { color: borderColor }
                            },
                            y: {
                                beginAtZero: true,
                                ticks: {
                                    color: textColor,
                                    callback: function (value) {
                                        return (
                                            'Rp ' +
                                            new Intl.NumberFormat('id-ID', {
                                                notation: 'compact',
                                                compactDisplay: 'short'
                                            }).format(value)
                                        );
                                    }
                                },
                                grid: { color: borderColor }
                            }
                        },
                        interaction: {
                            mode: 'nearest',
                            axis: 'x',
                            intersect: false
                        }
                    }
                });
            }

            // Payment Status Doughnut Chart
            const paymentStatusCtx = document.getElementById('paymentStatusChart');
            if (paymentStatusCtx && chartsData.payment_status_chart) {
                paymentStatusChart = new Chart(paymentStatusCtx, {
                    type: 'doughnut',
                    data: chartsData.payment_status_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    color: textColor,
                                    padding: 20,
                                    usePointStyle: true,
                                    font: { size: 12, family: 'Inter, sans-serif' }
                                }
                            },
                            tooltip: {
                                callbacks: {
                                    label: function (context) {
                                        const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                        const percentage = total > 0 ? ((context.parsed / total) * 100).toFixed(1) : '0.0';
                                        return context.label + ': ' + context.parsed + ' (' + percentage + '%)';
                                    }
                                }
                            }
                        },
                        cutout: '62%'
                    }
                });
            }

            // Customer Growth Bar Chart (New vs Churn)
            const customerGrowthCtx = document.getElementById('customerGrowthChart');
            if (customerGrowthCtx && chartsData.customer_growth_chart) {
                customerGrowthChart = new Chart(customerGrowthCtx, {
                    type: 'bar',
                    data: chartsData.customer_growth_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'top',
                                labels: {
                                    color: textColor,
                                    usePointStyle: true,
                                    padding: 20,
                                    font: { size: 12, family: 'Inter, sans-serif' }
                                }
                            },
                            tooltip: {
                                callbacks: {
                                    label: function (context) {
                                        return context.dataset.label + ': ' + context.parsed.y + ' pelanggan';
                                    }
                                }
                            }
                        },
                        scales: {
                            x: {
                                ticks: { color: textColor },
                                grid: { color: borderColor }
                            },
                            y: {
                                beginAtZero: true,
                                ticks: { color: textColor, stepSize: 1 },
                                grid: { color: borderColor }
                            }
                        }
                    }
                });
            }

            // Customer Total Line Chart
            const customerTotalCtx = document.getElementById('customerTotalChart');
            if (customerTotalCtx && chartsData.customer_total_chart) {
                customerTotalChart = new Chart(customerTotalCtx, {
                    type: 'line',
                    data: chartsData.customer_total_chart,
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false },
                            tooltip: {
                                callbacks: {
                                    label: function (context) {
                                        return 'Total Aktif: ' + context.parsed.y + ' pelanggan';
                                    }
                                }
                            }
                        },
                        scales: {
                            x: {
                                ticks: { color: textColor },
                                grid: { color: borderColor }
                            },
                            y: {
                                beginAtZero: true,
                                ticks: { color: textColor, stepSize: 5 },
                                grid: { color: borderColor }
                            }
                        },
                        interaction: {
                            mode: 'nearest',
                            axis: 'x',
                            intersect: false
                        }
                    }
                });
            }
        } catch (error) {
            console.error('Error rendering charts:', error);
        }
    }
});
