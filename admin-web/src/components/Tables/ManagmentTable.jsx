import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import "./ManagementTable.css";

function ManagementTable({
  title = "Records",
  description = "Search and manage records.",
  records = [],
  columns = [],
  loading = false,
  search = "",
  onSearchChange,
  onRefresh,
  actions,
  filters,
  emptyTitle = "No records found",
  emptyMessage = "Try changing your search or filters.",
  pagination,
  onPageChange,
  rowKey = "id",
  className = "",
}) {
  const currentPage = pagination?.page || 1;
  const limit = pagination?.limit || 10;
  const total = pagination?.total ?? records.length;
  const totalPages =
    pagination?.totalPages ??
    Math.ceil(total / limit);

  const start = total === 0
    ? 0
    : (currentPage - 1) * limit + 1;

  const end = Math.min(currentPage * limit, total);

  return (
    <section className={`management-table-card ${className}`}>
      <div className="management-table-heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>

        {actions && (
          <div className="management-table-heading-actions">
            {actions}
          </div>
        )}
      </div>

      <div className="management-table-toolbar">
        <div className="management-table-search">
          <Search size={16} />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              onSearchChange?.(event.target.value)
            }
            placeholder="Search records..."
            aria-label="Search records"
          />

          {search && (
            <button
              type="button"
              onClick={() => onSearchChange?.("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {onRefresh && (
          <button
            type="button"
            className="management-table-refresh"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh records"
            title="Refresh"
          >
            <RefreshCw
              size={16}
              className={loading ? "management-table-spin" : ""}
            />
          </button>
        )}
      </div>

      {filters && (
        <div className="management-table-filters">
          {filters}
        </div>
      )}

      {loading ? (
        <div className="management-table-empty">
          <RefreshCw
            size={19}
            className="management-table-spin"
          />
          <span>Loading records...</span>
        </div>
      ) : records.length === 0 ? (
        <div className="management-table-empty">
          <strong>{emptyTitle}</strong>
          <span>{emptyMessage}</span>
        </div>
      ) : (
        <div className="management-table-scroll">
          <table className="management-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={column.className || ""}
                    style={column.width
                      ? { width: column.width }
                      : undefined}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {records.map((record, index) => (
                <tr
                  key={
                    record[rowKey] ??
                    record.id ??
                    index
                  }
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={column.cellClassName || ""}
                    >
                      {column.render
                        ? column.render(record, index)
                        : record[column.key] ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && (
        <div className="management-table-pagination">
          <span>
            {total === 0
              ? "No records"
              : `Showing ${start}–${end} of ${total}`}
          </span>

          <div className="management-table-page-controls">
            <button
              type="button"
              onClick={() => onPageChange?.(currentPage - 1)}
              disabled={
                loading ||
                currentPage <= 1
              }
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>

            <span>
              Page {totalPages === 0 ? 0 : currentPage} of {totalPages}
            </span>

            <button
              type="button"
              onClick={() => onPageChange?.(currentPage + 1)}
              disabled={
                loading ||
                currentPage >= totalPages
              }
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default ManagementTable;
