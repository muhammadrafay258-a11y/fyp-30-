import { useMemo } from "react";

function getPageWindow(page, pageCount, maxButtons = 5) {
  if (pageCount <= maxButtons) {
    return Array.from({ length: pageCount }, (_, idx) => idx + 1);
  }
  const half = Math.floor(maxButtons / 2);
  let start = Math.max(1, page - half);
  let end = start + maxButtons - 1;
  if (end > pageCount) {
    end = pageCount;
    start = end - maxButtons + 1;
  }
  return Array.from({ length: end - start + 1 }, (_, idx) => start + idx);
}

function Pagination({
  page,
  pageCount,
  onPageChange,
  totalItems = null,
  pageSize = null,
  itemLabel = "records",
}) {
  const pages = useMemo(() => getPageWindow(page, pageCount), [page, pageCount]);

  if (pageCount <= 1 && totalItems === null) return null;

  const start = totalItems !== null && pageSize ? Math.min(totalItems, (page - 1) * pageSize + 1) : null;
  const end = totalItems !== null && pageSize ? Math.min(totalItems, page * pageSize) : null;

  return (
    <div className="aims-pagination">
      <span className="aims-pagination-summary tabular-nums">
        {totalItems !== null
          ? totalItems === 0
            ? `No ${itemLabel}`
            : `Showing ${start}–${end} of ${totalItems} ${itemLabel}`
          : `Page ${page} of ${pageCount}`}
      </span>

      <div className="aims-pagination-controls">
        <button
          type="button"
          className="aims-pagination-btn"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          Previous
        </button>

        {pages.map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            className={`aims-pagination-btn ${pageNumber === page ? "is-active" : ""}`}
            onClick={() => onPageChange(pageNumber)}
            aria-current={pageNumber === page ? "page" : undefined}
          >
            {pageNumber}
          </button>
        ))}

        <button
          type="button"
          className="aims-pagination-btn"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          aria-label="Next page"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export default Pagination;
