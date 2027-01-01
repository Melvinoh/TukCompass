import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Layers3,
  Check,
  Save,
} from "lucide-react";

import {
  getAcademicRecords,
  getAcademicLookups,
  createAcademicRecord,
  updateAcademicRecord,
  createBulkAcademicRecords,
  deleteAcademicRecord,
} from "../../services/academicService";

import FloatingField from "../FloatingField/FloatingField";
import FilterSelect from "../Filters/FilterSelect";
import RegistrationForm from "../Forms/RegistrationForm";
import ManagementTable from "../Tables/ManagmentTable";

import "./AcademicManager.css";

function AcademicManager({ config }) {
  const emptyRecord = useCallback(
    () =>
      Object.fromEntries(
        config.fields.map((field) => [field.key, ""])
      ),
    [config.fields]
  );

  const [records, setRecords] = useState([]);
  const [lookups, setLookups] = useState({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const [form, setForm] = useState(emptyRecord);
  const [bulkRows, setBulkRows] = useState(() => [emptyRecord()]);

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

  const facultyLookupKey =
    filterConfig.facultyLookupKey || "faculties";

  const schoolLookupKey =
    filterConfig.schoolLookupKey || "schools";

  const faculties = lookups[facultyLookupKey] || [];
  const schools = lookups[schoolLookupKey] || [];

  const visibleSchools = useMemo(
    () =>
      selectedFaculty
        ? schools.filter(
            (school) =>
              String(school.parentID) === String(selectedFaculty)
          )
        : schools,
    [schools, selectedFaculty]
  );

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
        params[filterConfig.schoolParam || "schoolID"] =
          selectedSchool;
      }

      const response = await getAcademicRecords(config, params);
      const loadedRecords = response.data || [];

      setRecords(loadedRecords);
      setTotal(
        response.pagination?.total ?? loadedRecords.length
      );
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          `Could not load ${config.plural.toLowerCase()}.`
      );
    } finally {
      setLoading(false);
    }
  }, [
    config,
    filterType,
    filterConfig.param,
    filterConfig.schoolParam,
    search,
    selectedFaculty,
    selectedSchool,
    page,
  ]);

  const loadLookups = useCallback(async () => {
    try {
      const result = await getAcademicLookups(config);
      setLookups(result);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not load the related academic records."
      );
    }
  }, [config]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedFaculty, selectedSchool]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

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
      let response;

      if (editingID !== null) {
        delete payload[config.idKey];

        response = await updateAcademicRecord(
          config,
          editingID,
          payload
        );

        setNotice(
          response.message ||
            `${config.singular} updated successfully.`
        );
      } else {
        response = await createAcademicRecord(config, payload);

        setNotice(
          response.message ||
            `${config.singular} created successfully.`
        );
      }

      closeForm();
      await loadRecords();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data?.error ||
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

      const response = await createBulkAcademicRecords(
        config,
        rows
      );

      setNotice(
        response.message ||
          "Bulk creation completed successfully."
      );

      closeForm();
      await loadRecords();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data?.error ||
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
      const response = await deleteAcademicRecord(config, id);

      setNotice(
        response.message ||
          `${config.singular} deleted successfully.`
      );

      await loadRecords();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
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
        disabled={isEditing && field.key === config.idKey}
        options={getOptions(field)}
        name={field.key}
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
        <FilterSelect
          label="Faculty"
          value={selectedFaculty}
          onChange={(value) => {
            setSelectedFaculty(value);
            setSelectedSchool("");
          }}
          options={[
            { value: "", label: "All faculties" },
            ...faculties.map((faculty) => ({
              value: String(faculty.value),
              label: faculty.name,
            })),
          ]}
        />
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

  const tableColumns = [
    ...config.tableColumns.map((column) => ({
      key: column.key,
      label: column.label,
      render: (record) => record[column.key] || "—",
    })),
    {
      key: "actions",
      label: "Actions",
      className: "actions-column",
      render: (record) => (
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
      ),
    },
  ];

  const tablePagination = {
    page,
    limit: pageSize,
    total,
    totalPages,
  };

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
        <div className="academic-alert error-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {notice && (
        <div className="academic-alert success-alert" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}

      {!formOpen ? (
        <ManagementTable
          title={`Registered ${config.plural.toLowerCase()}`}
          description="Search, filter, edit or remove existing records."
          records={records}
          columns={tableColumns}
          loading={loading}
          search={search}
          onSearchChange={setSearch}
          onRefresh={loadRecords}
          rowKey={config.idKey}
          pagination={tablePagination}
          onPageChange={(nextPage) =>
            setPage(
              Math.max(1, Math.min(totalPages, nextPage))
            )
          }
          filters={
            <>
              {filterType === "faculty-chips" &&
                renderFacultyChips()}

              {filterType === "faculty-school" &&
                renderFacultySchoolFilters()}
            </>
          }
          actions={
            <button
              type="button"
              className="academic-add-button"
              onClick={openCreateForm}
            >
              <Plus size={17} />
              Add {config.singular}
            </button>
          }
          emptyTitle="No records found"
          emptyMessage={`Try changing your filters or create your first ${config.singular.toLowerCase()}.`}
          className="academic-shared-table"
        />
      ) : (
        <RegistrationForm
          eyebrow="ACADEMIC MANAGEMENT"
          title={
            editingID !== null
              ? `Edit ${config.singular}`
              : `Add ${config.singular}`
          }
          description={
            editingID !== null
              ? `Update the selected ${config.singular.toLowerCase()} details.`
              : `Enter the details to create a ${config.singular.toLowerCase()}.`
          }
          backLabel={`Back to ${config.plural}`}
          onBack={closeForm}
          showModeTabs={editingID === null}
          mode={mode}
          onModeChange={setMode}
          modeOptions={[
            { value: "single", label: "Single creation" },
            { value: "bulk", label: "Bulk creation" },
          ]}
          className="academic-shared-form"
        >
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
                  <div className="bulk-record" key={index}>
                    <div className="bulk-record-heading">
                      <strong>Record {index + 1}</strong>

                      {bulkRows.length > 1 && (
                        <button
                          type="button"
                          className="bulk-remove"
                          onClick={() =>
                            setBulkRows((previous) =>
                              previous.filter(
                                (_, rowIndex) => rowIndex !== index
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
                      {renderFields(row, (key, value) =>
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
                  disabled={saving}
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
                  {saving ? "Creating..." : "Create all records"}
                </button>
              </div>
            </form>
          )}
        </RegistrationForm>
      )}
    </div>
  );
}

export default AcademicManager;
