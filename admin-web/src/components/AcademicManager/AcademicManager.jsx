import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  Layers3,
  RefreshCw,
  Check,
  ChevronDown,
  ArrowLeft,
} from "lucide-react";

import api from "../../services/api";
import FloatingField from "../FloatingField/FloatingField";
import "./AcademicManager.css";

function AcademicManager({ config }) {
  const emptyRecord = () =>
    Object.fromEntries(
      config.fields.map((field) => [field.key, ""])
    );

  const [records, setRecords] = useState([]);
  const [lookups, setLookups] = useState({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const [form, setForm] = useState(emptyRecord());
  const [bulkRows, setBulkRows] = useState([emptyRecord()]);

  const [mode, setMode] = useState("single");
  const [editingID, setEditingID] = useState(null);
  const [formOpen, setFormOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedFaculty, setSelectedFaculty] = useState("");
  const [selectedSchool, setSelectedSchool] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const filterConfig = config.filters || {};
  const filterType = filterConfig.type || "";

  const facultyLookupKey = filterConfig.facultyLookupKey || "faculties";
  const schoolLookupKey = filterConfig.schoolLookupKey || "schools";

  const faculties = lookups[facultyLookupKey] || [];
  const schools = lookups[schoolLookupKey] || [];

  const visibleSchools = selectedFaculty
    ? schools.filter(
        (school) =>
          String(school.parentID) === String(selectedFaculty)
      )
    : schools;

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      const params = {
        limit: pageSize,
        offset: (page - 1) * pageSize,
        search,
      };

      if (filterType === "faculty-chips" && selectedFaculty) {
        params[filterConfig.param || "facultyID"] = selectedFaculty;
      }

      if (filterType === "faculty-school" && selectedSchool) {
        params[filterConfig.schoolParam || "schoolID"] = selectedSchool;
      }

      const response = await api.get(config.endpoint, { params });

      const loadedRecords = response.data.data || [];

      setRecords(loadedRecords);
      setTotal(
        response.data.pagination?.total ?? loadedRecords.length
      );

      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          `Could not load ${config.plural.toLowerCase()}.`
      );
    } finally {
      setLoading(false);
    }
  }, [
    config.endpoint,
    config.plural,
    filterType,
    filterConfig.param,
    filterConfig.schoolParam,
    search,
    selectedFaculty,
    selectedSchool,
    page,
    pageSize,
  ]);

  const loadLookups = useCallback(async () => {
    if (!config.lookups?.length) {
      setLookups({});
      return;
    }

    try {
      const results = await Promise.all(
        config.lookups.map(async (lookup) => {
          const response = await api.get(lookup.endpoint, {
            params: { limit: 200 },
          });

          const items = (response.data.data || []).map((item) => ({
            value: item[lookup.valueKey],
            label: `${item[lookup.valueKey]} — ${item[lookup.labelKey]}`,
            name: item[lookup.labelKey],
            parentID: lookup.parentKey
              ? item[lookup.parentKey]
              : "",
          }));

          return [lookup.key, items];
        })
      );

      setLookups(Object.fromEntries(results));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not load the related academic records."
      );
    }
  }, [config.lookups]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedFaculty, selectedSchool]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  const updateForm = (key, value) => {
    const normalized = key.endsWith("ID")
      ? String(value).toUpperCase()
      : value;

    setForm((previous) => ({
      ...previous,
      [key]: normalized,
    }));
  };

  const updateBulkRow = (index, key, value) => {
    const normalized = key.endsWith("ID")
      ? String(value).toUpperCase()
      : value;

    setBulkRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? { ...row, [key]: normalized }
          : row
      )
    );
  };

  const closeForm = () => {
    setForm(emptyRecord());
    setBulkRows([emptyRecord()]);
    setEditingID(null);
    setMode("single");
    setFormOpen(false);
    setError("");
  };

  const openCreateForm = () => {
    setForm(emptyRecord());
    setBulkRows([emptyRecord()]);
    setEditingID(null);
    setMode("single");
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const startEdit = (record) => {
    setMode("single");
    setEditingID(record[config.idKey]);

    setForm(
      Object.fromEntries(
        config.fields.map((field) => [
          field.key,
          record[field.key] ?? "",
        ])
      )
    );

    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const handleSingleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setNotice("");

    try {
      setSaving(true);

      const payload = { ...form };

      if (editingID !== null) {
        delete payload[config.idKey];

        const response = await api.put(
          `${config.endpoint}/${encodeURIComponent(editingID)}`,
          payload
        );

        setNotice(
          response.data.message ||
            `${config.singular} updated successfully.`
        );
      } else {
        const response = await api.post(
          `${config.endpoint}${config.createPath}`,
          payload
        );

        setNotice(
          response.data.message ||
            `${config.singular} created successfully.`
        );
      }

      closeForm();
      await loadRecords();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Could not save this record."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleBulkSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setNotice("");

    const rows = bulkRows.filter((row) =>
      config.fields.some((field) =>
        String(row[field.key] ?? "").trim()
      )
    );

    if (!rows.length) {
      setError("Enter at least one record before submitting.");
      return;
    }

    try {
      setSaving(true);

      const response = await api.post(
        `${config.endpoint}/bulk`,
        { items: rows }
      );

      setNotice(
        response.data.message ||
          "Bulk creation completed successfully."
      );

      closeForm();
      await loadRecords();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Bulk creation failed. Please check your records."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record) => {
    const id = record[config.idKey];
    const name = record[config.nameKey];

    if (
      !window.confirm(
        `Are you sure you want to delete ${name} (${id})?`
      )
    ) {
      return;
    }

    setError("");
    setNotice("");

    try {
      const response = await api.delete(
        `${config.endpoint}/${encodeURIComponent(id)}`
      );

      setNotice(
        response.data.message ||
          `${config.singular} deleted successfully.`
      );

      await loadRecords();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not delete this record. It may still have linked records."
      );
    }
  };

  const getOptions = (field) => {
    if (field.optionsKey) {
      return lookups[field.optionsKey] || [];
    }

    return field.options || [];
  };

  const renderFields = (
    values,
    onUpdate,
    isEditing = false
  ) =>
    config.fields.map((field) => (
      <FloatingField
        key={field.key}
        label={field.label}
        type={field.type || "text"}
        value={values[field.key] ?? ""}
        onChange={(value) => onUpdate(field.key, value)}
        required={field.required}
        disabled={
          isEditing && field.key === config.idKey
        }
        options={getOptions(field)}
      />
    ));

  const renderFacultyChips = () => (
    <section className="academic-filter-section">
      <div className="academic-filter-label">
        Filter by faculty
      </div>

      <div className="academic-chip-row">
        <button
          type="button"
          className={`academic-filter-chip ${
            selectedFaculty === "" ? "selected" : ""
          }`}
          onClick={() => setSelectedFaculty("")}
        >
          {selectedFaculty === "" && <Check size={14} />}
          All faculties
        </button>

        {faculties.map((faculty) => {
          const value = String(faculty.value);
          const selected = selectedFaculty === value;

          return (
            <button
              type="button"
              key={value}
              className={`academic-filter-chip ${
                selected ? "selected" : ""
              }`}
              onClick={() => setSelectedFaculty(value)}
            >
              {selected && <Check size={14} />}
              {faculty.name}
            </button>
          );
        })}
      </div>
    </section>
  );

  const renderFacultySchoolFilters = () => (
    <section className="academic-filter-section academic-department-filters">
      <div className="academic-faculty-filter">
        <label htmlFor="academic-faculty-filter">
          Faculty
        </label>

        <div className="academic-filter-select-wrap">
          <select
            id="academic-faculty-filter"
            className="academic-filter-select"
            value={selectedFaculty}
            onChange={(event) => {
              setSelectedFaculty(event.target.value);
              setSelectedSchool("");
            }}
          >
            <option value="">All faculties</option>

            {faculties.map((faculty) => (
              <option
                key={faculty.value}
                value={String(faculty.value)}
              >
                {faculty.name}
              </option>
            ))}
          </select>

          <ChevronDown size={16} />
        </div>
      </div>

      <div className="academic-school-filter">
        <div className="academic-filter-label">
          Schools
        </div>

        <div className="academic-chip-row">
          <button
            type="button"
            className={`academic-filter-chip ${
              selectedSchool === "" ? "selected" : ""
            }`}
            onClick={() => setSelectedSchool("")}
          >
            {selectedSchool === "" && <Check size={14} />}
            All schools
          </button>

          {visibleSchools.map((school) => {
            const value = String(school.value);
            const selected = selectedSchool === value;

            return (
              <button
                type="button"
                key={value}
                className={`academic-filter-chip ${
                  selected ? "selected" : ""
                }`}
                onClick={() => setSelectedSchool(value)}
              >
                {selected && <Check size={14} />}
                {school.name}
              </button>
            );
          })}

          {visibleSchools.length === 0 && (
            <span className="academic-no-schools">
              No schools found for this faculty.
            </span>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <div className="academic-manager">
      <section className="academic-page-heading">
        <div>
          <span className="academic-eyebrow">
            ACADEMIC MANAGEMENT
          </span>

          <h1>{config.plural}</h1>

          <p>{config.description}</p>
        </div>

        <div className="academic-total">
          <Layers3 size={19} />

          <div>
            <strong>{total}</strong>
            <span>Total records</span>
          </div>
        </div>
      </section>

      {error && (
        <div className="academic-alert error-alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="academic-alert success-alert">
          <span>{notice}</span>

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {!formOpen ? (
        <section className="academic-list-card">
          <div className="academic-toolbar">
            <div className="academic-card-heading">
              <div>
                <h2>
                  Registered {config.plural.toLowerCase()}
                </h2>

                <p>
                  Search, filter, edit or remove existing records.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="academic-add-button"
              onClick={openCreateForm}
            >
              <Plus size={17} />
              Add {config.singular}
            </button>
          </div>

          {filterType === "faculty-chips" &&
            renderFacultyChips()}

          {filterType === "faculty-school" &&
            renderFacultySchoolFilters()}

          <div className="academic-list-tools">
            <div className="academic-search">
              <Search size={17} />

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder={`Search ${config.plural.toLowerCase()}...`}
                aria-label={`Search ${config.plural.toLowerCase()}`}
              />

              {search && (
                <button
                  type="button"
                  className="academic-clear-search"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="academic-refresh"
              onClick={loadRecords}
              disabled={loading}
              title="Refresh records"
              aria-label="Refresh records"
            >
              <RefreshCw
                size={17}
                className={loading ? "refresh-spinning" : ""}
              />
            </button>
          </div>

          {loading ? (
            <div className="academic-empty">
              Loading records...
            </div>
          ) : records.length === 0 ? (
            <div className="academic-empty">
              <Layers3 size={28} />

              <strong>No records found</strong>

              <span>
                Try changing your filters or create your first{" "}
                {config.singular.toLowerCase()}.
              </span>
            </div>
          ) : (
            <div className="academic-table-wrap">
              <table className="academic-table">
                <thead>
                  <tr>
                    {config.tableColumns.map((column) => (
                      <th key={column.key}>
                        {column.label}
                      </th>
                    ))}

                    <th className="actions-column">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record[config.idKey]}>
                      {config.tableColumns.map((column) => (
                        <td key={column.key}>
                          {record[column.key] || "—"}
                        </td>
                      ))}

                      <td>
                        <div className="academic-row-actions">
                          <button
                            type="button"
                            className="edit-action"
                            onClick={() => startEdit(record)}
                            title="Edit record"
                            aria-label={`Edit ${record[config.nameKey]}`}
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            type="button"
                            className="delete-action"
                            onClick={() => handleDelete(record)}
                            title="Delete record"
                            aria-label={`Delete ${record[config.nameKey]}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && total > 0 && (
            <div className="academic-pagination">
              <div className="academic-pagination-info">
                Showing{" "}
                <strong>{(page - 1) * pageSize + 1}</strong>
                {" "}to{" "}
                <strong>{Math.min(page * pageSize, total)}</strong>
                {" "}of{" "}
                <strong>{total}</strong> records
              </div>

              <div className="academic-pagination-controls">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </button>

                <span>
                  Page <strong>{page}</strong> of{" "}
                  <strong>{totalPages}</strong>
                </span>

                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="academic-inline-form">
          <div className="academic-form-topbar">
            <button
              type="button"
              className="academic-back-button"
              onClick={closeForm}
            >
              <ArrowLeft size={19} />
              <span>Back to {config.plural}</span>
            </button>

            <div className="academic-form-heading">
              <span className="academic-eyebrow">
                ACADEMIC MANAGEMENT
              </span>

              <h2>
                {editingID !== null
                  ? `Edit ${config.singular}`
                  : `Add ${config.singular}`}
              </h2>

              <p>
                {editingID !== null
                  ? `Update the selected ${config.singular.toLowerCase()} details.`
                  : `Enter the details to create a ${config.singular.toLowerCase()}.`}
              </p>
            </div>
          </div>

          {error && (
            <div className="academic-alert error-alert">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {!editingID && (
            <div className="academic-mode-tabs">
              <button
                type="button"
                className={
                  mode === "single" ? "selected" : ""
                }
                onClick={() => setMode("single")}
              >
                <Plus size={16} />
                Single creation
              </button>

              <button
                type="button"
                className={
                  mode === "bulk" ? "selected" : ""
                }
                onClick={() => setMode("bulk")}
              >
                <Layers3 size={16} />
                Bulk creation
              </button>
            </div>
          )}

          {mode === "single" || editingID !== null ? (
            <form
              className="academic-inline-form-body"
              onSubmit={handleSingleSubmit}
            >
              <div className="academic-form-section-heading">
                <h3>{config.singular} information</h3>
                <p>Complete the fields marked as required.</p>
              </div>

              <div className="academic-fields-grid">
                {renderFields(
                  form,
                  updateForm,
                  editingID !== null
                )}
              </div>

              <div className="academic-form-actions">
                <button
                  className="academic-primary-button"
                  type="submit"
                  disabled={saving}
                >
                  <Save size={16} />

                  {saving
                    ? "Saving..."
                    : editingID !== null
                      ? "Save changes"
                      : `Create ${config.singular}`}
                </button>

                <button
                  className="academic-secondary-button"
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <form
              className="academic-inline-form-body"
              onSubmit={handleBulkSubmit}
            >
              <div className="academic-form-section-heading">
                <h3>Bulk creation</h3>
                <p>
                  Add multiple records and submit them together.
                </p>
              </div>

              <div className="bulk-records">
                {bulkRows.map((row, index) => (
                  <div
                    className="bulk-record"
                    key={index}
                  >
                    <div className="bulk-record-heading">
                      <strong>
                        Record {index + 1}
                      </strong>

                      {bulkRows.length > 1 && (
                        <button
                          type="button"
                          className="bulk-remove"
                          onClick={() =>
                            setBulkRows((previous) =>
                              previous.filter(
                                (_, rowIndex) =>
                                  rowIndex !== index
                              )
                            )
                          }
                        >
                          <Trash2 size={15} />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="academic-fields-grid">
                      {renderFields(
                        row,
                        (key, value) =>
                          updateBulkRow(index, key, value)
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="academic-form-actions">
                <button
                  type="button"
                  className="academic-secondary-button"
                  onClick={() =>
                    setBulkRows((previous) => [
                      ...previous,
                      emptyRecord(),
                    ])
                  }
                >
                  <Plus size={16} />
                  Add another row
                </button>

                <button
                  className="academic-primary-button"
                  type="submit"
                  disabled={saving}
                >
                  <Layers3 size={16} />

                  {saving
                    ? "Creating..."
                    : "Create all records"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}

export default AcademicManager;
