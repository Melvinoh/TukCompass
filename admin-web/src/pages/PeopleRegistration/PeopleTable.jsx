import {
  Pencil,
  Power,
  RefreshCw,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import FloatingField from "../../components/FloatingField/FloatingField";
import "./PeopleTable.css";
function PeopleTable({
  records,
  loading,
  search,
  onSearchChange,
  onRefresh,
  onEdit,
  onDeactivate,

  isStudent,
  schools,
  selectedSchool,
  onSchoolChange,
  courses,
  selectedCourse,
  onCourseChange,

  pagination,
  onPageChange,
}) {
  const currentPage = pagination?.page || 1;
  const totalPages = pagination?.totalPages || 0;
  const totalRecords = pagination?.total || 0;

  return (
    <section className="people-list-card">
      <div className="people-list-toolbar">
        <div>
          <h2>Registered accounts</h2>
          <p>Search, filter, edit or deactivate accounts.</p>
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

      {isStudent && (
        <div className="people-student-filters">
          <div className="people-school-filter">
            <FloatingField
              label="Filter by school"
              type="select"
              value={selectedSchool}
              onChange={onSchoolChange}
              options={schools}
            />
          </div>

          <div className="people-course-filter">
            <div className="people-filter-label">Filter by course</div>

            <div className="people-course-chips">
              <button
                type="button"
                className={`people-course-chip ${
                  selectedCourse === "" ? "selected" : ""
                }`}
                onClick={() => onCourseChange("")}
                disabled={!selectedSchool}
              >
                All courses
              </button>

              {courses.map((course) => (
                <button
                  type="button"
                  key={course.value}
                  className={`people-course-chip ${
                    selectedCourse === course.value ? "selected" : ""
                  }`}
                  onClick={() => onCourseChange(course.value)}
                >
                  {course.label}
                </button>
              ))}

              {selectedSchool && courses.length === 0 && (
                <span className="people-filter-empty">
                  No courses found in this school.
                </span>
              )}

              {!selectedSchool && (
                <span className="people-filter-empty">
                  Select a school to view its courses.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="people-table-empty">
          <RefreshCw size={18} className="people-spin" />
          <span>Loading accounts...</span>
        </div>
      ) : records.length === 0 ? (
        <div className="people-table-empty">
          <strong>No accounts found</strong>
          <span>Try another search or change the filters.</span>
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
                  <td className="people-id-cell">
                    {record.userID}
                  </td>

                  <td>
                    {record.fname} {record.sname}
                  </td>

                  <td>{record.email}</td>

                  <td>
                    <span
                      className={`people-status ${
                        record.status === "active"
                          ? "active"
                          : "inactive"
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

      <div className="people-pagination">
        <span className="people-pagination-info">
          {totalRecords === 0
            ? "No records"
            : `Showing ${(currentPage - 1) * (pagination?.limit || 20) + 1}–${Math.min(
                currentPage * (pagination?.limit || 20),
                totalRecords
              )} of ${totalRecords}`}
        </span>

        <div className="people-pagination-controls">
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={loading || currentPage <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>

          <span>
            Page {totalPages === 0 ? 0 : currentPage} of {totalPages}
          </span>

          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={loading || currentPage >= totalPages}
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

export default PeopleTable;
