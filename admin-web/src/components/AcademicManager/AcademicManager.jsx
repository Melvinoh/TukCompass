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
} from "lucide-react";

import api from "../../services/api";
import FloatingField from "../FloatingField/FloatingField";
import "./AcademicManager.css";

function AcademicManager({ config }) {
  const emptyRecord = () =>
    Object.fromEntries(config.fields.map((field) => [field.key, ""]));

  const [records, setRecords] = useState([]);
  const [lookups, setLookups] = useState({});
  const [form, setForm] = useState(emptyRecord);
  const [bulkRows, setBulkRows] = useState([emptyRecord()]);
  const [mode, setMode] = useState("single");
  const [editingID, setEditingID] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get(config.endpoint, {
        params: { limit: 200, search },
      });
      setRecords(response.data.data || []);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        `Could not load ${config.plural.toLowerCase()}.`
      );
    } finally {
      setLoading(false);
    }
  }, [config, search]);

  const loadLookups = useCallback(async () => {
    if (!config.lookups?.length) return;

    try {
      const results = await Promise.all(
        config.lookups.map(async (lookup) => {
          const response = await api.get(lookup.endpoint, {
            params: { limit: 200 },
          });

          return [
            lookup.key,
            (response.data.data || []).map((item) => ({
              value: item[lookup.valueKey],
              label: `${item[lookup.valueKey]} — ${item[lookup.labelKey]}`,
            })),
          ];
        })
      );

      setLookups(Object.fromEntries(results));
    } catch (err) {
      setError(
        err.response?.data?.message ||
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

  const updateForm = (key, value) => {
    const normalized = key.endsWith("ID")
      ? value.toUpperCase()
      : value;
  
    setForm((previous) => ({
      ...previous,
      [key]: normalized,
    }));
  };
  
  const updateBulkRow = (index, key, value) => {
    const normalized = key.endsWith("ID")
      ? value.toUpperCase()
      : value;
  
    setBulkRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? { ...row, [key]: normalized }
          : row
      )
    );
  };

  const resetForm = () => {
    setForm(emptyRecord());
    setEditingID(null);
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

    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSingleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      setSaving(true);

      const payload = { ...form };

      if (editingID) {
        delete payload[config.idKey];

        const response = await api.put(
          `${config.endpoint}/${encodeURIComponent(editingID)}`,
          payload
        );

        setNotice(response.data.message || "Record updated successfully.");
      } else {
        const response = await api.post(
          `${config.endpoint}${config.createPath}`,
          payload
        );

        setNotice(response.data.message || "Record created successfully.");
      }

      resetForm();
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
      config.fields.some((field) => String(row[field.key] ?? "").trim())
    );

    if (!rows.length) {
      setError("Enter at least one record before submitting.");
      return;
    }

    try {
      setSaving(true);

      const response = await api.post(`${config.endpoint}/bulk`, {
        items: rows,
      });

      setNotice(response.data.message || "Bulk creation completed.");
      setBulkRows([emptyRecord()]);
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

    if (!window.confirm(`Delete ${record[config.nameKey]} (${id})?`)) {
      return;
    }

    setError("");
    setNotice("");

    try {
      const response = await api.delete(
        `${config.endpoint}/${encodeURIComponent(id)}`
      );

      setNotice(response.data.message || "Record deleted successfully.");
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

  const renderFields = (values, onUpdate, isEditing = false) =>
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
      />
    ));

  return (
    <div className="academic-manager">
      <section className="academic-page-heading">
        <div>
          <span className="academic-eyebrow">ACADEMIC MANAGEMENT</span>
          <h1>{config.plural}</h1>
          <p>{config.description}</p>
        </div>

        <div className="academic-total">
          <Layers3 size={19} />
          <div>
            <strong>{records.length}</strong>
            <span>Loaded records</span>
          </div>
        </div>
      </section>

      {error && (
        <div className="academic-alert error-alert">
          {error}
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="academic-alert success-alert">
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss message">
            <X size={16} />
          </button>
        </div>
      )}

      <section className="academic-form-card">
        <div className="academic-card-heading">
          <div>
            <h2>{editingID ? "Update record" : "Create records"}</h2>
            <p>
              {editingID
                ? "Edit the selected academic record."
                : "Choose single creation or bulk creation."}
            </p>
          </div>

          {editingID && (
            <button className="academic-cancel" onClick={resetForm}>
              <X size={15} />
              Cancel edit
            </button>
          )}
        </div>

        {!editingID && (
          <div className="academic-mode-tabs">
            <button
              className={mode === "single" ? "selected" : ""}
              onClick={() => setMode("single")}
              type="button"
            >
              <Plus size={16} />
              Single creation
            </button>

            <button
              className={mode === "bulk" ? "selected" : ""}
              onClick={() => setMode("bulk")}
              type="button"
            >
              <Layers3 size={16} />
              Bulk creation
            </button>
          </div>
        )}

        {mode === "single" || editingID ? (
          <form onSubmit={handleSingleSubmit}>
            <div className="academic-fields-grid">
              {renderFields(form, updateForm, Boolean(editingID))}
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
                  : editingID
                    ? "Save changes"
                    : `Create ${config.singular}`}
              </button>

              {!editingID && (
                <button
                  className="academic-secondary-button"
                  type="button"
                  onClick={resetForm}
                >
                  Clear form
                </button>
              )}
            </div>
          </form>
        ) : (
          <form onSubmit={handleBulkSubmit}>
            <div className="bulk-intro">
              Add multiple records below. You can add or remove rows before
              submitting the batch.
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
                            previous.filter((_, i) => i !== index)
                          )
                        }
                        aria-label={`Remove record ${index + 1}`}
                      >
                        <Trash2 size={15} />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="academic-fields-grid">
                    {renderFields(
                      row,
                      (key, value) => updateBulkRow(index, key, value)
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
                  setBulkRows((previous) => [...previous, emptyRecord()])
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
                {saving ? "Creating..." : "Create all records"}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="academic-list-card">
        <div className="academic-card-heading list-heading">
          <div>
            <h2>Registered {config.plural.toLowerCase()}</h2>
            <p>Search, edit or remove existing records.</p>
          </div>

          <button
            className="academic-refresh"
            onClick={loadRecords}
            disabled={loading}
            title="Refresh records"
          >
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="academic-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Search ${config.plural.toLowerCase()}...`}
          />
        </div>

        {loading ? (
          <div className="academic-empty">Loading records...</div>
        ) : records.length === 0 ? (
          <div className="academic-empty">
            No records found. Create your first {config.singular.toLowerCase()} above.
          </div>
        ) : (
          <div className="academic-table-wrap">
            <table className="academic-table">
              <thead>
                <tr>
                  {config.tableColumns.map((column) => (
                    <th key={column.key}>{column.label}</th>
                  ))}
                  <th className="actions-column">Actions</th>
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
                          className="edit-action"
                          onClick={() => startEdit(record)}
                          title="Edit record"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="delete-action"
                          onClick={() => handleDelete(record)}
                          title="Delete record"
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
      </section>
    </div>
  );
}

export default AcademicManager;
