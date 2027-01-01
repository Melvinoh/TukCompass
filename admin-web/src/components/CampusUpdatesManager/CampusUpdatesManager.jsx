
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  CalendarDays,
  Megaphone,
  PartyPopper,
  Pencil,
  Trash2,
  Paperclip,
  ExternalLink,
  MapPin,
  X,
} from "lucide-react";

import RegistrationForm from "../Forms/RegistrationForm";
import ManagementTable from "../Tables/ManagmentTable";

import {
  getCampusUpdates,
  getCampusUpdateLookups,
  createCampusUpdate,
  updateCampusUpdate,
  deleteCampusUpdate,
} from "../../services/campusUpdatesService";

import "./CampusUpdatesManager.css";

const createEmptyForm = (config) =>
  Object.fromEntries(
    config.fields.map((field) => [
      field.key,
      field.defaultValue ?? "",
    ])
  );

function CampusUpdatesManager({ config }) {
  const isEvent = config.kind === "event";
  const PageIcon = isEvent ? PartyPopper : Megaphone;

  const [records, setRecords] = useState([]);
  const [lookups, setLookups] = useState({});

  const [form, setForm] = useState(() =>
    createEmptyForm(config)
  );

  const [file, setFile] = useState(null);
  const [editingID, setEditingID] = useState(null);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      const result = await getCampusUpdates(config);

      setRecords(result);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        `Could not load ${config.plural.toLowerCase()}.`
      );
    } finally {
      setLoading(false);
    }
  }, [config]);

  const loadLookups = useCallback(async () => {
    try {
      const result = await getCampusUpdateLookups(config);
      setLookups(result);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        "Could not load related records."
      );
    }
  }, [config]);

  useEffect(() => {
    loadRecords();
    loadLookups();
  }, [loadRecords, loadLookups]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return records;

    return records.filter((record) =>
      [
        record.title,
        record.location,
        record.description,
        record.message,
        record.targetGroup,
        record.schoolName,
      ].some((value) =>
        String(value || "").toLowerCase().includes(term)
      )
    );
  }, [records, search]);

  const updateField = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const resetForm = () => {
    setForm(createEmptyForm(config));
    setFile(null);
    setEditingID(null);
    setFormOpen(false);
    setError("");
  };

  const openCreate = () => {
    setForm(createEmptyForm(config));
    setFile(null);
    setEditingID(null);
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const openEdit = (record) => {
    const values = {};

    config.fields.forEach((field) => {
      values[field.key] = record[field.key] ?? "";
    });

    setForm(values);
    setFile(null);
    setEditingID(record[config.idKey]);
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const handleFileChange = (key, selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);
  };

  const removeFile = () => {
    setFile(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setNotice("");

    try {
      setSaving(true);

      if (editingID !== null) {
        await updateCampusUpdate(
          config,
          editingID,
          form,
          file
        );

        setNotice(
          `${config.singular} updated successfully.`
        );
      } else {
        await createCampusUpdate(config, form, file);

        setNotice(
          `${config.singular} created successfully.`
        );
      }

      resetForm();
      await loadRecords();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        requestError.response?.data?.error ||
        `Could not save ${config.singular.toLowerCase()}.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record) => {
    const id = record[config.idKey];

    const confirmed = window.confirm(
      `Delete "${record.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setError("");
      setNotice("");

      await deleteCampusUpdate(config, id);

      setNotice(
        `${config.singular} deleted successfully.`
      );

      await loadRecords();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        `Could not delete ${config.singular.toLowerCase()}.`
      );
    }
  };

  const getAudienceLabel = (value) => {
    const labels = {
      all: "Everyone",
      students: "Students",
      lecturers: "Lecturers",
    };

    return labels[value] || value || "Not specified";
  };

  const getSchoolName = (schoolID) => {
    if (!schoolID) return "All schools";

    const school = (lookups.schools || []).find(
      (item) => String(item.value) === String(schoolID)
    );

    return school?.label || schoolID;
  };

  const formatDate = (value) => {
    if (!value) return "Not specified";

    const parsed = new Date(value);

    if (Number.isNaN(parsed.getTime())) {
      return value;
    }

    return parsed.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const cellRenderers = {
    actions: (record) => (
      <div className="campus-record-actions">
        <button
          type="button"
          className="campus-edit-button"
          onClick={() => openEdit(record)}
          title="Edit"
          aria-label={`Edit ${record.title}`}
        >
          <Pencil size={16} />
        </button>

        <button
          type="button"
          className="campus-delete-button"
          onClick={() => handleDelete(record)}
          title="Delete"
          aria-label={`Delete ${record.title}`}
        >
          <Trash2 size={16} />
        </button>
      </div>
    ),

    audience: (record) =>
      getAudienceLabel(record.targetGroup),

    school: (record) =>
      getSchoolName(record.schoolID),

    date: (record) =>
      formatDate(record.date),

    published: (record) =>
      formatDate(record.createdAt),

    attachment: (record) => {
      const url =
        record.fileUrl ||
        record.imageUrl ||
        record.attachmentUrl;

      if (!url) return "—";

      return (
        <a
          className="campus-attachment-link"
          href={url}
          target="_blank"
          rel="noreferrer"
        >
          <Paperclip size={14} />
          View attachment
          <ExternalLink size={13} />
        </a>
      );
    },

    location: (record) => (
      <span className="campus-table-location">
        <MapPin size={13} />
        {record.location || "Not specified"}
      </span>
    ),
  };

  return (
    <div className="campus-manager">
      <section className="campus-heading">
        <div>
          <span className="campus-eyebrow">
            {config.eyebrow}
          </span>

          <h1>{config.plural}</h1>
          <p>{config.description}</p>
        </div>

        <div className="campus-heading-icon">
          {isEvent
            ? <CalendarDays size={25} />
            : <Megaphone size={25} />}
        </div>
      </section>

      {!formOpen && error && (
        <div className="campus-alert campus-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {!formOpen && notice && (
        <div className="campus-alert campus-success" role="status">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notice"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {!formOpen ? (
        <>
          <section className="campus-summary">
            <div>
              <span>Total {config.plural.toLowerCase()}</span>
              <strong>{records.length}</strong>
              <small>Registered records</small>
            </div>

            <div className="campus-summary-icon">
              {isEvent
                ? <CalendarDays size={22} />
                : <Megaphone size={22} />}
            </div>
          </section>

          <ManagementTable
            title={`Manage ${config.plural}`}
            description="View, search, edit and manage campus updates."
            records={filteredRecords}
            columns={config.tableColumns}
            cellRenderers={cellRenderers}
            loading={loading}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={`Search ${config.plural.toLowerCase()}...`}
            onRefresh={loadRecords}
            rowKey={config.idKey}
            actions={
              <button
                type="button"
                className="campus-primary-button"
                onClick={openCreate}
              >
                <span>+</span>
                Create {config.singular}
              </button>
            }
            emptyTitle={`No ${config.plural.toLowerCase()} found`}
            emptyMessage="Create a new record to get started."
            className="campus-shared-table"
          />
        </>
      ) : (
        <RegistrationForm
          config={config}
          variant={editingID !== null ? "edit" : "single"}
          values={form}
          onChange={updateField}
          lookups={lookups}
          files={{
            [config.uploadField]: file,
          }}
          onFileChange={handleFileChange}
          onRemoveFile={removeFile}
          title={
            editingID !== null
              ? `Edit ${config.singular}`
              : `Create ${config.singular}`
          }
          description={`Complete the details below to ${
            editingID !== null ? "update" : "publish"
          } this ${config.singular.toLowerCase()}.`}
          eyebrow={config.eyebrow}
          backLabel={`Back to ${config.plural}`}
          onBack={resetForm}
          onCancel={resetForm}
          onSubmit={handleSubmit}
          submitLabel={
            editingID !== null
              ? "Save changes"
              : `Publish ${config.singular}`
          }
          saving={saving}
          error={error}
          className="campus-shared-form"
        />
      )}
    </div>
  );
}

export default CampusUpdatesManager;
