import { Pencil, Power, RefreshCw, Search, X } from "lucide-react";

function PeopleTable({
  records,
  loading,
  search,
  onSearchChange,
  onRefresh,
  onEdit,
  onDeactivate,
}) {
  return (
    <section className="people-list-card">
      <div className="people-list-toolbar">
        <div>
          <h2>Registered accounts</h2>
          <p>Search, edit or deactivate accounts.</p>
        </div>

        <div className="people-list-tools">
          <div className="people-search">
            <Search size={16} />

            <input
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search by name, ID or email..."
              aria-label="Search accounts"
            />

            {search && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="people-refresh-button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh accounts"
            aria-label="Refresh accounts"
          >
            <RefreshCw
              size={16}
              className={loading ? "people-spin" : ""}
            />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="people-table-empty">Loading accounts...</div>
      ) : records.length === 0 ? (
        <div className="people-table-empty">
          <strong>No accounts found</strong>
          <span>Try another search or create a new account.</span>
        </div>
      ) : (
        <div className="people-table-wrap">
          <table className="people-table">
            <thead>
              <tr>
                <th>Account ID</th>
                <th>Full name</th>
                <th>Email address</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {records.map((record) => (
                <tr key={record.userID}>
                  <td className="people-id-cell">{record.userID}</td>

                  <td>
                    {record.fname} {record.sname}
                  </td>

                  <td>{record.email}</td>

                  <td>
                    <span
                      className={`people-status ${
                        record.status === "active" ? "active" : "inactive"
                      }`}
                    >
                      {record.status}
                    </span>
                  </td>

                  <td>
                    <div className="people-row-actions">
                      <button
                        type="button"
                        className="people-edit-action"
                        onClick={() => onEdit(record)}
                        title="Edit account"
                        aria-label={`Edit ${record.userID}`}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        className="people-deactivate-action"
                        onClick={() => onDeactivate(record)}
                        title={
                          record.status === "active"
                            ? "Deactivate account"
                            : "Reactivate account"
                        }
                        aria-label={`Change status for ${record.userID}`}
                      >
                        <Power size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default PeopleTable;
