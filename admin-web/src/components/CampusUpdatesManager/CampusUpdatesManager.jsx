import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    X,
    CalendarDays,
    MapPin,
    Megaphone,
    PartyPopper,
    Paperclip,
    ArrowLeft,
    Save,
    ExternalLink
} from "lucide-react";

import FloatingField from "../FloatingField/FloatingField";

import {
    getCampusUpdates,
    getCampusUpdateLookups,
    createCampusUpdate,
    updateCampusUpdate,
    deleteCampusUpdate
} from "../../services/campusUpdatesService";

import "./CampusUpdatesManager.css";

function CampusUpdatesManager({ config }) {
    const emptyForm = () => ({
        ...Object.fromEntries(
            config.fields.map((field) => [field.key, ""])
        ),
        [config.descriptionField.key]: ""
    });

    const [records, setRecords] = useState([]);
    const [lookups, setLookups] = useState({});
    const [form, setForm] = useState(emptyForm);
    const [file, setFile] = useState(null);
    const [editingID, setEditingID] = useState(null);

    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [formOpen, setFormOpen] = useState(false);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const isEvent = config.kind === "event";

    const loadRecords = useCallback(async () => {
        try {
            setLoading(true);
            const result = await getCampusUpdates(config);
            setRecords(result);
            setError("");
        } catch (err) {
            setError(
                err.response?.data?.message ||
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
        } catch (err) {
            setError(
                err.response?.data?.message ||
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
                record.targetGroup
            ].some((value) =>
                String(value || "").toLowerCase().includes(term)
            )
        );
    }, [records, search]);

    const updateField = (key, value) => {
        setForm((previous) => ({
            ...previous,
            [key]: value
        }));
    };

    const resetForm = () => {
        setForm(emptyForm());
        setFile(null);
        setEditingID(null);
        setFormOpen(false);
        setError("");
    };

    const openCreate = () => {
        setForm(emptyForm());
        setFile(null);
        setEditingID(null);
        setError("");
        setFormOpen(true);
    };

    const openEdit = (record) => {
        const values = {};

        config.fields.forEach((field) => {
            values[field.key] = record[field.key] ?? "";
        });

        values[config.descriptionField.key] =
            record[config.descriptionField.key] ?? "";

        setForm(values);
        setFile(null);
        setEditingID(record[config.idKey]);
        setError("");
        setFormOpen(true);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setNotice("");

        try {
            setSaving(true);

            if (editingID) {
                await updateCampusUpdate(
                    config,
                    editingID,
                    form,
                    file
                );

                setNotice(`${config.singular} updated successfully.`);
            } else {
                await createCampusUpdate(config, form, file);
                setNotice(`${config.singular} created successfully.`);
            }

            resetForm();
            await loadRecords();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.response?.data?.error ||
                `Could not save ${config.singular.toLowerCase()}.`
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (record) => {
        const id = record[config.idKey];

        if (!window.confirm(
            `Delete "${record.title}"? This action cannot be undone.`
        )) {
            return;
        }

        try {
            setError("");
            setNotice("");

            await deleteCampusUpdate(config, id);

            setNotice(`${config.singular} deleted successfully.`);
            await loadRecords();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                `Could not delete ${config.singular.toLowerCase()}.`
            );
        }
    };

    const getAudienceLabel = (value) => {
        const labels = {
            all: "Everyone",
            students: "Students",
            lecturers: "Lecturers"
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
        if (!value) return "Date not specified";

        const parsed = new Date(value);

        if (Number.isNaN(parsed.getTime())) return value;

        return parsed.toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    };

    const renderFields = () => (
        <div className="campus-fields-grid">
            {config.fields.map((field) => {
                const options = field.optionsKey
                    ? lookups[field.optionsKey] || []
                    : field.options || [];

                return (
                    <FloatingField
                        key={field.key}
                        label={field.label}
                        type={field.type || "text"}
                        value={form[field.key] ?? ""}
                        onChange={(value) =>
                            updateField(field.key, value)
                        }
                        required={field.required || false}
                        options={options}
                    />
                );
            })}
        </div>
    );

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
                        ? <PartyPopper size={25} />
                        : <Megaphone size={25} />}
                </div>
            </section>

            {error && (
                <div className="campus-alert campus-error">
                    <span>{error}</span>
                    <button onClick={() => setError("")}>
                        <X size={17} />
                    </button>
                </div>
            )}

            {notice && (
                <div className="campus-alert campus-success">
                    <span>{notice}</span>
                    <button onClick={() => setNotice("")}>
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

                    <section className="campus-list-card">
                        <div className="campus-list-heading">
                            <div>
                                <h2>Manage {config.plural}</h2>
                                <p>
                                    View, search, edit and publish campus updates.
                                </p>
                            </div>

                            <button
                                className="campus-primary-button"
                                onClick={openCreate}
                            >
                                <Plus size={17} />
                                Create {config.singular}
                            </button>
                        </div>

                        <div className="campus-toolbar">
                            <div className="campus-search">
                                <Search size={17} />
                                <input
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder={`Search ${config.plural.toLowerCase()}...`}
                                />

                                {search && (
                                    <button onClick={() => setSearch("")}>
                                        <X size={15} />
                                    </button>
                                )}
                            </div>

                            <button
                                className="campus-icon-button"
                                onClick={loadRecords}
                                disabled={loading}
                                title="Refresh"
                            >
                                <RefreshCw
                                    size={17}
                                    className={loading ? "campus-spin" : ""}
                                />
                            </button>
                        </div>

                        {loading ? (
                            <div className="campus-empty">
                                <RefreshCw className="campus-spin" size={23} />
                                <span>Loading {config.plural.toLowerCase()}...</span>
                            </div>
                        ) : filteredRecords.length === 0 ? (
                            <div className="campus-empty">
                                {isEvent
                                    ? <PartyPopper size={30} />
                                    : <Megaphone size={30} />}

                                <strong>No {config.plural.toLowerCase()} found</strong>
                                <span>
                                    Create a new record to get started.
                                </span>
                            </div>
                        ) : (
                            <div className="campus-record-list">
                                {filteredRecords.map((record) => (
                                    <article
                                        className="campus-record"
                                        key={record[config.idKey]}
                                    >
                                        <div className="campus-record-main">
                                            <div className="campus-record-icon">
                                                {isEvent
                                                    ? <CalendarDays size={20} />
                                                    : <Megaphone size={20} />}
                                            </div>

                                            <div className="campus-record-content">
                                                <div className="campus-record-title">
                                                    <h3>{record.title}</h3>
                                                    <span className="campus-audience">
                                                        {getAudienceLabel(record.targetGroup)}
                                                    </span>
                                                </div>

                                                {isEvent ? (
                                                    <div className="campus-record-meta">
                                                        <span>
                                                            <CalendarDays size={14} />
                                                            {formatDate(record.date)}
                                                        </span>

                                                        <span>
                                                            <MapPin size={14} />
                                                            {record.location || "Location not specified"}
                                                        </span>

                                                        {record.time && (
                                                            <span>{record.time}</span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="campus-record-meta">
                                                        <span>
                                                            {getSchoolName(record.schoolID)}
                                                        </span>
                                                        {record.createdAt && (
                                                            <span>
                                                                {formatDate(record.createdAt)}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                <p className="campus-record-description">
                                                    {record[config.descriptionField.key] ||
                                                        "No description provided."}
                                                </p>

                                                {record.fileUrl && (
                                                    <a
                                                        className="campus-attachment-link"
                                                        href={record.fileUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <Paperclip size={14} />
                                                        View attachment
                                                        <ExternalLink size={13} />
                                                    </a>
                                                )}
                                            </div>
                                        </div>

                                        <div className="campus-record-actions">
                                            <button
                                                className="campus-edit-button"
                                                onClick={() => openEdit(record)}
                                                title="Edit"
                                            >
                                                <Pencil size={16} />
                                            </button>

                                            <button
                                                className="campus-delete-button"
                                                onClick={() => handleDelete(record)}
                                                title="Delete"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                </>
            ) : (
                <section className="campus-form-card">
                    <button
                        className="campus-back-button"
                        onClick={resetForm}
                    >
                        <ArrowLeft size={17} />
                        Back to {config.plural}
                    </button>

                    <div className="campus-form-heading">
                        <span className="campus-eyebrow">
                            {config.eyebrow}
                        </span>

                        <h2>
                            {editingID
                                ? `Edit ${config.singular}`
                                : `Create ${config.singular}`}
                        </h2>

                        <p>
                            Complete the details below to{" "}
                            {editingID ? "update" : "publish"} this{" "}
                            {config.singular.toLowerCase()}.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="campus-form-section">
                            <h3>Basic information</h3>
                            {renderFields()}
                        </div>

                        <div className="campus-form-section">
                            <h3>{config.descriptionField.label}</h3>

                            <textarea
                                className="campus-textarea"
                                value={form[config.descriptionField.key] || ""}
                                onChange={(event) =>
                                    updateField(
                                        config.descriptionField.key,
                                        event.target.value
                                    )
                                }
                                required={config.descriptionField.required}
                                placeholder={`Write the ${config.singular.toLowerCase()} details here...`}
                                rows={6}
                            />
                        </div>

                        <div className="campus-form-section">
                            <h3>Attachment</h3>

                            <label className="campus-upload">
                                <Paperclip size={21} />

                                <span>
                                    <strong>
                                        {file
                                            ? file.name
                                            : config.attachmentLabel}
                                    </strong>

                                    <small>
                                        Optional. Select an image or document.
                                    </small>
                                </span>

                                <input
                                    type="file"
                                    accept={config.attachmentAccept}
                                    onChange={(event) =>
                                        setFile(event.target.files?.[0] || null)
                                    }
                                />
                            </label>

                            {file && (
                                <button
                                    type="button"
                                    className="campus-remove-file"
                                    onClick={() => setFile(null)}
                                >
                                    <X size={14} />
                                    Remove selected file
                                </button>
                            )}

                            {editingID && (
                                <p className="campus-file-note">
                                    Leave this empty to keep the existing attachment.
                                </p>
                            )}
                        </div>

                        <div className="campus-form-actions">
                            <button
                                type="submit"
                                className="campus-primary-button"
                                disabled={saving}
                            >
                                <Save size={17} />
                                {saving
                                    ? "Saving..."
                                    : editingID
                                        ? "Save changes"
                                        : `Publish ${config.singular}`}
                            </button>

                            <button
                                type="button"
                                className="campus-cancel-button"
                                onClick={resetForm}
                                disabled={saving}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </section>
            )}
        </div>
    );
}

export default CampusUpdatesManager;
