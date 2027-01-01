import { useCallback, useEffect, useMemo, useState } from "react";
import { Layers3, Pencil, Plus, Trash2 } from "lucide-react";

import {
  getAcademicRecords,
  getAcademicLookups,
  createAcademicRecord,
  updateAcademicRecord,
  createBulkAcademicRecords,
  deleteAcademicRecord,
} from "../../services/academicService";

import RegistrationForm from "../Forms/RegistrationForm";
import ManagementTable from "../Tables/ManagmentTable";
import FilterSelect from "../Filters/FilterSelect";
import FilterChips from "../Filters/FilterChips";

import "./AcademicManager.css";

function AcademicManager({ config }) {
  const pageSize = 10;
  const filterConfig = config.filters || {};
  const primaryFilter = filterConfig.primary;
  const secondaryFilter = filterConfig.secondary;

  const createEmptyRecord = useCallback(
    () =>
      Object.fromEntries(
        config.fields.map((field) => [
          field.key,
          field.defaultValue ?? "",
        ])
      ),
    [config.fields]
  );

  const [records, setRecords] = useState([]);
  const [lookups, setLookups] = useState({});

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [primaryValue, setPrimaryValue] = useState("");
  const [secondaryValue, setSecondaryValue] = useState("");

  const [form, setForm] = useState(createEmptyRecord);
  const [bulkRows, setBulkRows] = useState([
    createEmptyRecord(),
  ]);

  const [mode, setMode] = useState("single");
  const [editingID, setEditingID] = useState(null);
  const [formOpen, setFormOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const totalPages = Math.max(
    1,
    Math.ceil(total / pageSize)
  );

  const faculties = lookups.faculties || [];
  const schools = lookups.schools || [];
  const departments = lookups.departments || [];
  const courses = lookups.courses || [];

  const visibleSchools = useMemo(() => {
    if (
      primaryFilter?.key !== "facultyID" ||
      !primaryValue
    ) {
      return schools;
    }

    return schools.filter(
      (school) =>
        String(school.parentID) === String(primaryValue)
    );
  }, [schools, primaryFilter, primaryValue]);

  const visibleCourses = useMemo(() => {
    if (
      primaryFilter?.key !== "schoolID" ||
      !primaryValue
    ) {
      return courses;
    }

    const departmentIDs = departments
      .filter(
        (department) =>
          String(department.parentID) ===
          String(primaryValue)
      )
      .map((department) => String(department.value));

    return courses.filter((course) =>
      departmentIDs.includes(String(course.parentID))
    );
  }, [
    courses,
    departments,
    primaryFilter,
    primaryValue,
  ]);

  const secondaryOptions = useMemo(() => {
    if (!secondaryFilter) return [];

    if (secondaryFilter.optionsKey === "schools") {
      return visibleSchools;
    }

    if (secondaryFilter.optionsKey === "courses") {
      return visibleCourses;
    }

    return lookups[secondaryFilter.optionsKey] || [];
  }, [
    secondaryFilter,
    visibleSchools,
    visibleCourses,
    lookups,
  ]);

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      const params = {
        limit: pageSize,
        offset: (page - 1) * pageSize,
        search,
      };

      /*
       * A school filter uses facultyID directly.
       * A class filter uses schoolID directly.
       * Department/course faculty selection is used
       * to narrow the school chips, not as an API filter.
       */
      if (
        primaryFilter?.key &&
        primaryValue &&
        (
          primaryFilter.key === "schoolID" ||
          !secondaryFilter
        )
      ) {
        params[primaryFilter.key] = primaryValue;
      }

      const secondaryParam =
        filterConfig.queryParams?.secondary ||
        secondaryFilter?.param;

      if (
        secondaryParam &&
        secondaryValue
      ) {
        params[secondaryParam] = secondaryValue;
      }

      const response = await getAcademicRecords(
        config,
        params
      );

      const loadedRecords = response.data || [];

      setRecords(loadedRecords);
      setTotal(
        response.pagination?.total ??
        loadedRecords.length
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
    page,
    search,
    primaryFilter,
    primaryValue,
    secondaryFilter,
    secondaryValue,
    filterConfig.queryParams,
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
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    setPage(1);
  }, [search, primaryValue, secondaryValue]);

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

  const closeForm = () => {
    setForm(createEmptyRecord());
    setBulkRows([createEmptyRecord()]);
    setEditingID(null);
    setMode("single");
    setFormOpen(false);
    setError("");
  };

  const openCreateForm = () => {
    setForm(createEmptyRecord());
    setBulkRows([createEmptyRecord()]);
    setEditingID(null);
    setMode("single");
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const startEdit = (record) => {
    setForm(
      Object.fromEntries(
        config.fields.map((field) => [
          field.key,
          record[field.key] ?? "",
        ])
      )
    );

    setEditingID(record[config.idKey]);
    setMode("edit");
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
        response = await createAcademicRecord(
          config,
          payload
        );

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
      setError(
        "Enter at least one record before submitting."
      );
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

    const confirmed = window.confirm(
      `Are you sure you want to delete ${name} (${id})?`
    );

    if (!confirmed) return;

    setError("");
    setNotice("");

    try {
      const response = await deleteAcademicRecord(
        config,
        id
      );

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

  const cellRenderers = {
    actions: (record) => (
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
  };

  const tablePagination = {
    page,
    limit: pageSize,
    total,
    totalPages,
  };

  const renderFilters = () => {
    if (!primaryFilter && !secondaryFilter) {
      return null;
    }

    const primaryOptions =
      lookups[primaryFilter?.optionsKey] || [];

    return (
      <div className="academic-department-filters">
        {primaryFilter && (
          <div className="academic-faculty-filter">
            <FilterSelect
              label={primaryFilter.label}
              value={primaryValue}
              placeholder={`All ${primaryFilter.label.replace(
                /^Filter by /i,
                ""
              ).toLowerCase()}`}
              options={primaryOptions.map((option) => ({
                value: String(option.value),
                label: option.label,
              }))}
              onChange={(value) => {
                setPrimaryValue(value);
                setSecondaryValue("");
              }}
            />
          </div>
        )}

        {secondaryFilter && (
          <div className="academic-school-filter">
            <FilterChips
              label={secondaryFilter.label}
              value={secondaryValue}
              options={secondaryOptions.map((option) => ({
                value: String(option.value),
                label: option.name || option.label,
              }))}
              allLabel={secondaryFilter.allLabel || "All"}
              emptyMessage="No related records found."
              onChange={setSecondaryValue}
            />
          </div>
        )}
      </div>
    );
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
          <button
            type="button"
            onClick={() => setError("")}
          >
            ×
          </button>
        </div>
      )}

      {notice && (
        <div className="academic-alert success-alert" role="status">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
          >
            ×
          </button>
        </div>
      )}

      {!formOpen ? (
        <ManagementTable
          title={`Registered ${config.plural.toLowerCase()}`}
          description="Search, filter, edit or remove existing records."
          records={records}
          columns={config.tableColumns}
          cellRenderers={cellRenderers}
          loading={loading}
          search={search}
          onSearchChange={setSearch}
          onRefresh={loadRecords}
          rowKey={config.idKey}
          pagination={tablePagination}
          onPageChange={(nextPage) => {
            setPage(
              Math.max(1, Math.min(totalPages, nextPage))
            );
          }}
          filters={renderFilters()}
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
          config={config}
          variant={mode}
          values={form}
          onChange={updateForm}
          rows={bulkRows}
          onRowsChange={setBulkRows}
          lookups={lookups}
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
          eyebrow="ACADEMIC MANAGEMENT"
          backLabel={`Back to ${config.plural}`}
          onBack={closeForm}
          onSubmit={handleSingleSubmit}
          onCancel={closeForm}
          saving={saving}
          error={error}
          notice={notice}
          submitLabel={
            editingID !== null
              ? "Save changes"
              : mode === "bulk"
                ? "Create all records"
                : `Create ${config.singular}`
          }
          showModeTabs={editingID === null}
          mode={mode}
          onModeChange={setMode}
          modeOptions={[
            { value: "single", label: "Single creation" },
            { value: "bulk", label: "Bulk creation" },
          ]}
          className="academic-shared-form"
        />
      )}
    </div>
  );
}

export default AcademicManager;
