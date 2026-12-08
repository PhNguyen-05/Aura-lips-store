import { Pagination } from 'react-bootstrap';

const MAX_PAGE_BUTTONS = 10;

export default function AuraPagination({ page, totalPages, total, pageSize = 10, label = 'mục', onPageChange, admin = false }) {
    const pages = Math.max(1, Number(totalPages) || 1);
    const current = Math.min(Math.max(1, Number(page) || 1), pages);
    const first = Math.max(1, Math.min(current - Math.floor(MAX_PAGE_BUTTONS / 2), pages - MAX_PAGE_BUTTONS + 1));
    const visiblePages = Array.from({ length: Math.min(MAX_PAGE_BUTTONS, pages) }, (_, index) => first + index);
    const count = Math.max(0, Number(total) || 0);
    const start = count ? (current - 1) * pageSize + 1 : 0;
    const end = Math.min(current * pageSize, count);

    return (
        <div className={`aura-pagination${admin ? ' aura-admin-pagination' : ''}`}>
            <span className="aura-pagination-summary">Hiển thị {start}–{end} / {count} {label}</span>
            {pages > 1 && <Pagination className="aura-pagination-controls mb-0" aria-label="Phân trang">
                <Pagination.Prev disabled={current <= 1} onClick={() => onPageChange(current - 1)} aria-label="Trang trước" />
                {visiblePages.map((pageNumber) => <Pagination.Item key={pageNumber} active={pageNumber === current} onClick={() => onPageChange(pageNumber)}>{pageNumber}</Pagination.Item>)}
                <Pagination.Next disabled={current >= pages} onClick={() => onPageChange(current + 1)} aria-label="Trang sau" />
            </Pagination>}
        </div>
    );
}
