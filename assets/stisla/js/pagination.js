/**
 * Reusable Stisla v3 Meridian Pagination Component
 * Uses native Stisla classes: .card__footer, .pagination, .pagination__button,
 * .pagination__ellipsis, and .select--sm.
 */

export const DEFAULT_PAGE_SIZE = 10;
export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

/**
 * Slices an array for the requested page and returns clamped pagination metadata.
 */
export function paginateArray(items, currentPage = 1, pageSize = DEFAULT_PAGE_SIZE) {
    const list = Array.isArray(items) ? items : [];
    const totalItems = list.length;
    const safePageSize = Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE);
    const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
    const safePage = Math.min(Math.max(1, Number(currentPage) || 1), totalPages);
    const startIndex = (safePage - 1) * safePageSize;
    const endIndex = Math.min(startIndex + safePageSize, totalItems);

    return {
        items: list.slice(startIndex, endIndex),
        currentPage: safePage,
        pageSize: safePageSize,
        totalPages,
        totalItems,
        startItem: totalItems === 0 ? 0 : startIndex + 1,
        endItem: endIndex
    };
}

/**
 * Builds a compact list of page numbers and ellipsis markers.
 */
function buildPageTokens(currentPage, totalPages) {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const tokens = [1];
    const windowStart = Math.max(2, currentPage - 1);
    const windowEnd = Math.min(totalPages - 1, currentPage + 1);

    if (windowStart > 2) {
        tokens.push('ellipsis');
    }

    for (let page = windowStart; page <= windowEnd; page++) {
        tokens.push(page);
    }

    if (windowEnd < totalPages - 1) {
        tokens.push('ellipsis');
    }

    tokens.push(totalPages);
    return tokens;
}

/**
 * Renders Stisla-styled pagination controls into a card footer container.
 */
export function renderStislaPagination(container, options = {}) {
    if (!container) return;

    const {
        totalItems = 0,
        currentPage = 1,
        pageSize = DEFAULT_PAGE_SIZE,
        pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
        itemLabel = 'data',
        onPageChange,
        onPageSizeChange
    } = options;

    if (!totalItems || totalItems <= 0) {
        container.innerHTML = '';
        container.classList.add('hidden');
        return;
    }

    const safePageSize = Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE);
    const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
    const safePage = Math.min(Math.max(1, Number(currentPage) || 1), totalPages);
    const startItem = (safePage - 1) * safePageSize + 1;
    const endItem = Math.min(safePage * safePageSize, totalItems);
    const tokens = buildPageTokens(safePage, totalPages);

    const prevIcon = `
        <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="m15 5l-6 7l6 7"/>
        </svg>
    `;

    const nextIcon = `
        <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="m9 5l6 7l-6 7"/>
        </svg>
    `;

    const sizeOptionsHtml = pageSizeOptions
        .map(size => `<option value="${size}" ${size === safePageSize ? 'selected' : ''}>${size}</option>`)
        .join('');

    const pageItemsHtml = tokens.map(token => {
        if (token === 'ellipsis') {
            return `<li><span class="pagination__ellipsis" aria-hidden="true">&hellip;</span></li>`;
        }
        const isCurrent = token === safePage;
        return `
            <li>
                <button
                    type="button"
                    class="pagination__button"
                    data-page="${token}"
                    ${isCurrent ? 'aria-current="page" data-state="active"' : ''}
                >${token}</button>
            </li>
        `;
    }).join('');

    container.classList.remove('hidden');
    container.innerHTML = `
        <div class="selinggo-pagination-bar__meta">
            <span class="selinggo-pagination-bar__info">
                Menampilkan <strong class="selinggo-num">${startItem}&ndash;${endItem}</strong> dari <strong class="selinggo-num">${totalItems}</strong> ${itemLabel}
            </span>
            <label class="selinggo-pagination-bar__size">
                <span>Per halaman</span>
                <select class="select select--sm selinggo-pagination-size-select" aria-label="Jumlah ${itemLabel} per halaman">
                    ${sizeOptionsHtml}
                </select>
            </label>
        </div>
        <nav class="selinggo-pagination-bar__nav" aria-label="Navigasi halaman ${itemLabel}">
            <ul class="pagination pagination--sm pagination--end">
                <li>
                    <button
                        type="button"
                        class="pagination__button"
                        data-page="${safePage - 1}"
                        aria-label="Halaman sebelumnya"
                        ${safePage <= 1 ? 'disabled aria-disabled="true"' : ''}
                    >
                        ${prevIcon}
                        <span class="selinggo-pagination-bar__btn-label">Sebelumnya</span>
                    </button>
                </li>
                ${pageItemsHtml}
                <li>
                    <button
                        type="button"
                        class="pagination__button"
                        data-page="${safePage + 1}"
                        aria-label="Halaman berikutnya"
                        ${safePage >= totalPages ? 'disabled aria-disabled="true"' : ''}
                    >
                        <span class="selinggo-pagination-bar__btn-label">Berikutnya</span>
                        ${nextIcon}
                    </button>
                </li>
            </ul>
        </nav>
    `;

    container.querySelectorAll('button.pagination__button[data-page]').forEach(button => {
        button.addEventListener('click', () => {
            if (button.disabled) return;
            const targetPage = parseInt(button.dataset.page, 10);
            if (!Number.isNaN(targetPage) && targetPage !== safePage && targetPage >= 1 && targetPage <= totalPages) {
                if (typeof onPageChange === 'function') {
                    onPageChange(targetPage);
                }
            }
        });
    });

    const sizeSelect = container.querySelector('.selinggo-pagination-size-select');
    if (sizeSelect) {
        sizeSelect.addEventListener('change', (event) => {
            const nextSize = parseInt(event.target.value, 10);
            if (!Number.isNaN(nextSize) && nextSize > 0 && typeof onPageSizeChange === 'function') {
                onPageSizeChange(nextSize);
            }
        });
    }
}
