import { useEffect, useState } from "react";
import {
    Search,
    Plus,
    RefreshCw,
    Pencil,
    Trash2,
    Users,
    Trophy,
    UsersRound,
    X,
    ImagePlus,
    ArrowLeft,
    Save,
    UserRound,
    Eye,
    Upload,
    AlertCircle,
    CheckCircle2
} from "lucide-react";

import api from "../../services/api";
import FloatingField from "../FloatingField/FloatingField";
import "./ClubSportsManager.css";

const EMPTY_FORM = {
    name: "",
    description: "",
    patron: ""
};

function ClubSportsManager({ type }) {
    const isClub = type === "clubs";
    const singular = isClub ? "Club" : "Sport";
    const plural = isClub ? "Clubs" : "Sports";
    const PageIcon = isClub ? UsersRound : Trophy;

    const [records, setRecords] = useState([]);
    const [summary, setSummary] = useState({
        total: 0,
        clubs: 0,
        sports: 0
    });

    const [patrons, setPatrons] = useState([]);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({
        total: 0,
        totalPages: 1,
        limit: 10
    });

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [editingRecord, setEditingRecord] = useState(null);

    const [form, setForm] = useState(EMPTY_FORM);
    const [profileFile, setProfileFile] = useState(null);
    const [coverFile, setCoverFile] = useState(null);
    const [profilePreview, setProfilePreview] = useState("");
    const [coverPreview, setCoverPreview] = useState("");

    const [membersOpen, setMembersOpen] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [members, setMembers] = useState([]);
    const [membersLoading, setMembersLoading] = useState(false);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadRecords = async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get("/clubSports/admin/list", {
                params: {
                    type,
                    search: search.trim(),
                    page,
                    limit: 10
                }
            });

            const data = response.data;

            setRecords(data.data || []);
            setSummary(data.summary || {
                total: 0,
                clubs: 0,
                sports: 0
            });

            setPagination(data.pagination || {
                total: 0,
                totalPages: 1,
                limit: 10
            });
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                `Could not load ${plural.toLowerCase()}.`
            );
        } finally {
            setLoading(false);
        }
    };

    const loadPatrons = async () => {
        try {
            const response = await api.get(
                "/clubSports/admin/patrons"
            );

            setPatrons(response.data.data || []);
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                "Could not load available patrons."
            );
        }
    };

    useEffect(() => {
        loadRecords();
      
    }, [type, search, page]);

    useEffect(() => {
        loadPatrons();
    }, []);

    const updateForm = (field, value) => {
        setForm((previous) => ({
            ...previous,
            [field]: value
        }));
    };

    const resetForm = () => {
        setForm(EMPTY_FORM);
        setProfileFile(null);
        setCoverFile(null);
        setProfilePreview("");
        setCoverPreview("");
        setEditingRecord(null);
        setFormOpen(false);
    };

    const openCreateForm = () => {
        setError("");
        setNotice("");
        setForm(EMPTY_FORM);
        setProfileFile(null);
        setCoverFile(null);
        setProfilePreview("");
        setCoverPreview("");
        setEditingRecord(null);
        setFormOpen(true);
    };

    const openEditForm = (record) => {
        setError("");
        setNotice("");

        setEditingRecord(record);
        setForm({
            name: record.name || "",
            description: record.description || "",
            patron: record.patron || ""
        });

        setProfileFile(null);
        setCoverFile(null);
        setProfilePreview(record.profileURL || "");
        setCoverPreview(record.coverURL || "");
        setFormOpen(true);
    };

    const handleImageChange = (event, imageType) => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setError("Please select a valid image file.");
            event.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError("Each image must be 5 MB or smaller.");
            event.target.value = "";
            return;
        }

        setError("");

        const preview = URL.createObjectURL(file);

        if (imageType === "profile") {
            setProfileFile(file);
            setProfilePreview(preview);
        } else {
            setCoverFile(file);
            setCoverPreview(preview);
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!form.name.trim()) {
            setError(`${singular} name is required.`);
            return;
        }

        if (form.name.trim().length > 30) {
            setError("Name cannot exceed 30 characters.");
            return;
        }

        const formData = new FormData();

        formData.append("name", form.name.trim());
        formData.append("type", type);
        formData.append("description", form.description.trim());
        formData.append("patron", form.patron);

        if (profileFile) {
            formData.append("profile", profileFile);
        }

        if (coverFile) {
            formData.append("cover", coverFile);
        }

        setSaving(true);
        setError("");

        try {
            if (editingRecord) {
                await api.patch(
                    `/clubSports/admin/${encodeURIComponent(
                        editingRecord.clubSportsID
                    )}`,
                    formData,
                    {
                        headers: {
                            "Content-Type": "multipart/form-data"
                        }
                    }
                );

                setNotice(`${singular} updated successfully.`);
            } else {
                await api.post(
                    "/clubSports/admin",
                    formData,
                    {
                        headers: {
                            "Content-Type": "multipart/form-data"
                        }
                    }
                );

                setNotice(`${singular} created successfully.`);
            }

            resetForm();
            await loadRecords();
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                `Could not save ${singular.toLowerCase()}.`
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (record) => {
        const confirmed = window.confirm(
            `Delete "${record.name}"? This action is only allowed when the ${singular.toLowerCase()} has no members or posts.`
        );

        if (!confirmed) return;

        setError("");
        setNotice("");

        try {
            await api.delete(
                `/clubSports/admin/${encodeURIComponent(
                    record.clubSportsID
                )}`
            );

            setNotice(`${singular} deleted successfully.`);

            if (records.length === 1 && page > 1) {
                setPage((current) => current - 1);
            } else {
                await loadRecords();
            }
        } catch (requestError) {
            const data = requestError.response?.data;

            setError(
                data?.message ||
                `Could not delete ${singular.toLowerCase()}.`
            );
        }
    };

    const openMembers = async (record) => {
        setSelectedRecord(record);
        setMembers([]);
        setMembersOpen(true);
        setMembersLoading(true);
        setError("");

        try {
            const response = await api.get(
                `/clubSports/admin/${encodeURIComponent(
                    record.clubSportsID
                )}/members`
            );

            setMembers(response.data.data || []);
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                "Could not load members."
            );
        } finally {
            setMembersLoading(false);
        }
    };

    const patronOptions = patrons.map((patron) => ({
        value: patron.userID,
        label: `${patron.fname} ${patron.sname} · ${patron.role}`
    }));

    const closeMembers = () => {
        setMembersOpen(false);
        setSelectedRecord(null);
        setMembers([]);
    };

    return (
        <div className="cs-manager">
            <section className="cs-page-heading">
                <div className="cs-heading-copy">
                    <span className="cs-eyebrow">
                        CAMPUS LIFE MANAGEMENT
                    </span>

                    <h1>{plural}</h1>

                    <p>
                        Manage {plural.toLowerCase()}, assign patrons
                        and monitor student membership.
                    </p>
                </div>

                <div className="cs-heading-icon">
                    <PageIcon size={27} />
                </div>
            </section>

            {error && (
                <div className="cs-alert cs-alert-error">
                    <AlertCircle size={17} />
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
                <div className="cs-alert cs-alert-success">
                    <CheckCircle2 size={17} />
                    <span>{notice}</span>

                    <button
                        type="button"
                        onClick={() => setNotice("")}
                        aria-label="Dismiss notice"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            <section className="cs-stat-grid">
                <article className="cs-stat-card">
                    <div className="cs-stat-icon">
                        <PageIcon size={20} />
                    </div>

                    <div>
                        <span>Total {plural.toLowerCase()}</span>
                        <strong>
                            {isClub ? summary.clubs : summary.sports}
                        </strong>
                    </div>
                </article>

                <article className="cs-stat-card">
                    <div className="cs-stat-icon cs-stat-icon-blue">
                        <Users size={20} />
                    </div>

                    <div>
                        <span>Displayed records</span>
                        <strong>{pagination.total}</strong>
                    </div>
                </article>
            </section>

            {!formOpen ? (
                <section className="cs-content-card">
                    <div className="cs-toolbar">
                        <div>
                            <h2>Registered {plural.toLowerCase()}</h2>
                            <p>
                                Browse, update and manage registered{" "}
                                {plural.toLowerCase()}.
                            </p>
                        </div>

                        <button
                            type="button"
                            className="cs-primary-button"
                            onClick={openCreateForm}
                        >
                            <Plus size={17} />
                            Add {singular}
                        </button>
                    </div>

                    <div className="cs-list-tools">
                        <div className="cs-search-box">
                            <Search size={18} />

                            <input
                                type="search"
                                value={search}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setPage(1);
                                }}
                                placeholder={`Search ${plural.toLowerCase()}...`}
                            />

                            {search && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch("");
                                        setPage(1);
                                    }}
                                    aria-label="Clear search"
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            className="cs-icon-button"
                            onClick={loadRecords}
                            disabled={loading}
                            title="Refresh"
                            aria-label="Refresh records"
                        >
                            <RefreshCw
                                size={17}
                                className={
                                    loading ? "cs-spinning" : ""
                                }
                            />
                        </button>
                    </div>

                    {loading ? (
                        <div className="cs-empty-state">
                            <RefreshCw
                                size={24}
                                className="cs-spinning"
                            />
                            <span>Loading {plural.toLowerCase()}...</span>
                        </div>
                    ) : records.length === 0 ? (
                        <div className="cs-empty-state">
                            <div className="cs-empty-icon">
                                <PageIcon size={27} />
                            </div>

                            <strong>No {plural.toLowerCase()} found</strong>

                            <span>
                                Create your first {singular.toLowerCase()}
                                {" "}or try a different search.
                            </span>

                            <button
                                type="button"
                                className="cs-primary-button"
                                onClick={openCreateForm}
                            >
                                <Plus size={16} />
                                Add {singular}
                            </button>
                        </div>
                    ) : (
                        <div className="cs-record-grid">
                            {records.map((record) => (
                                <article
                                    className="cs-record-card"
                                    key={record.clubSportsID}
                                >
                                    <div className="cs-record-cover">
                                        {record.coverURL ? (
                                            <img
                                                src={record.coverURL}
                                                alt={`${record.name} cover`}
                                            />
                                        ) : (
                                            <div className="cs-cover-placeholder">
                                                <PageIcon size={30} />
                                            </div>
                                        )}

                                        <span className="cs-record-type">
                                            {singular}
                                        </span>
                                    </div>

                                    <div className="cs-record-body">
                                        <div className="cs-record-title-row">
                                            <div className="cs-record-avatar">
                                                {record.profileURL ? (
                                                    <img
                                                        src={record.profileURL}
                                                        alt={record.name}
                                                    />
                                                ) : (
                                                    <PageIcon size={21} />
                                                )}
                                            </div>

                                            <div className="cs-record-title">
                                                <h3>{record.name}</h3>
                                                <span>
                                                    {record.clubSportsID}
                                                </span>
                                            </div>
                                        </div>

                                        <p className="cs-record-description">
                                            {record.description ||
                                                "No description provided."}
                                        </p>

                                        <div className="cs-record-meta">
                                            <span>
                                                <Users size={15} />
                                                {record.memberCount || 0} members
                                            </span>

                                            <span>
                                                <UserRound size={15} />
                                                {record.patron || "No patron"}
                                            </span>
                                        </div>

                                        <div className="cs-record-actions">
                                            <button
                                                type="button"
                                                className="cs-view-button"
                                                onClick={() =>
                                                    openMembers(record)
                                                }
                                            >
                                                <Eye size={15} />
                                                Members
                                            </button>

                                            <button
                                                type="button"
                                                className="cs-action-button"
                                                onClick={() =>
                                                    openEditForm(record)
                                                }
                                                title="Edit"
                                                aria-label={`Edit ${record.name}`}
                                            >
                                                <Pencil size={16} />
                                            </button>

                                            <button
                                                type="button"
                                                className="cs-action-button cs-delete-button"
                                                onClick={() =>
                                                    handleDelete(record)
                                                }
                                                title="Delete"
                                                aria-label={`Delete ${record.name}`}
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}

                    {!loading && pagination.total > 0 && (
                        <div className="cs-pagination">
                            <span>
                                Page <strong>{page}</strong> of{" "}
                                <strong>{pagination.totalPages}</strong>
                                {" · "}
                                {pagination.total} records
                            </span>

                            <div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPage((current) =>
                                            Math.max(1, current - 1)
                                        )
                                    }
                                    disabled={page <= 1}
                                >
                                    Previous
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setPage((current) =>
                                            Math.min(
                                                pagination.totalPages,
                                                current + 1
                                            )
                                        )
                                    }
                                    disabled={
                                        page >= pagination.totalPages
                                    }
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            ) : (
                <section className="cs-form-card">
                    <button
                        type="button"
                        className="cs-back-button"
                        onClick={resetForm}
                    >
                        <ArrowLeft size={17} />
                        Back to {plural}
                    </button>

                    <div className="cs-form-heading">
                        <span className="cs-eyebrow">
                            {editingRecord ? "UPDATE RECORD" : "NEW RECORD"}
                        </span>

                        <h2>
                            {editingRecord
                                ? `Edit ${singular}`
                                : `Create ${singular}`}
                        </h2>

                        <p>
                            Provide the details below to{" "}
                            {editingRecord ? "update" : "register"} this{" "}
                            {singular.toLowerCase()}.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="cs-form-section">
                            <h3>Basic information</h3>

                            <div className="cs-form-fields">
                                <FloatingField
                                    label={`${singular} name`}
                                    value={form.name}
                                    onChange={(value) =>
                                        updateForm("name", value)
                                    }
                                    required
                                />

                                <FloatingField
                                    label="Patron"
                                    type="select"
                                    value={form.patron}
                                    onChange={(value) =>
                                        updateForm("patron", value)
                                    }
                                    options={patronOptions}
                                />
                            </div>

                            <label className="cs-textarea-label">
                                Description
                                <textarea
                                    rows={4}
                                    maxLength={1000}
                                    value={form.description}
                                    onChange={(event) =>
                                        updateForm(
                                            "description",
                                            event.target.value
                                        )
                                    }
                                    placeholder={`Describe this ${singular.toLowerCase()}...`}
                                />
                                <span>
                                    {form.description.length}/1000
                                </span>
                            </label>
                        </div>

                        <div className="cs-form-section">
                            <h3>Images</h3>
                            <p className="cs-section-description">
                                Upload a profile image and a wider cover
                                image. Images must be 5 MB or smaller.
                            </p>

                            <div className="cs-image-upload-grid">
                                <div className="cs-image-upload">
                                    <span>Profile image</span>

                                    <div className="cs-image-preview cs-profile-preview">
                                        {profilePreview ? (
                                            <img
                                                src={profilePreview}
                                                alt="Profile preview"
                                            />
                                        ) : (
                                            <ImagePlus size={28} />
                                        )}
                                    </div>

                                    <label className="cs-upload-button">
                                        <Upload size={15} />
                                        Choose image
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(event) =>
                                                handleImageChange(
                                                    event,
                                                    "profile"
                                                )
                                            }
                                        />
                                    </label>
                                </div>

                                <div className="cs-image-upload">
                                    <span>Cover image</span>

                                    <div className="cs-image-preview cs-cover-preview">
                                        {coverPreview ? (
                                            <img
                                                src={coverPreview}
                                                alt="Cover preview"
                                            />
                                        ) : (
                                            <ImagePlus size={28} />
                                        )}
                                    </div>

                                    <label className="cs-upload-button">
                                        <Upload size={15} />
                                        Choose image
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(event) =>
                                                handleImageChange(
                                                    event,
                                                    "cover"
                                                )
                                            }
                                        />
                                    </label>
                                </div>
                            </div>
                        </div>

                        <div className="cs-form-actions">
                            <button
                                type="button"
                                className="cs-secondary-button"
                                onClick={resetForm}
                                disabled={saving}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="cs-primary-button"
                                disabled={saving}
                            >
                                <Save size={16} />
                                {saving
                                    ? "Saving..."
                                    : editingRecord
                                      ? "Save changes"
                                      : `Create ${singular}`}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            {membersOpen && (
                <div
                    className="cs-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeMembers();
                        }
                    }}
                >
                    <section
                        className="cs-members-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cs-members-title"
                    >
                        <div className="cs-modal-header">
                            <div>
                                <span className="cs-eyebrow">
                                    MEMBERSHIP
                                </span>

                                <h2 id="cs-members-title">
                                    {selectedRecord?.name}
                                </h2>

                                <p>
                                    Students registered in this{" "}
                                    {singular.toLowerCase()}.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="cs-modal-close"
                                onClick={closeMembers}
                                aria-label="Close members"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="cs-members-content">
                            {membersLoading ? (
                                <div className="cs-empty-state">
                                    <RefreshCw
                                        size={23}
                                        className="cs-spinning"
                                    />
                                    <span>Loading members...</span>
                                </div>
                            ) : members.length === 0 ? (
                                <div className="cs-empty-state">
                                    <Users size={28} />
                                    <strong>No members yet</strong>
                                    <span>
                                        Students who join this{" "}
                                        {singular.toLowerCase()} will appear here.
                                    </span>
                                </div>
                            ) : (
                                <div className="cs-member-list">
                                    {members.map((member) => {
                                        const user = member.user || {};

                                        return (
                                            <div
                                                className="cs-member-row"
                                                key={member.csMemberID}
                                            >
                                                <div className="cs-member-avatar">
                                                    {user.profileUrl ? (
                                                        <img
                                                            src={user.profileUrl}
                                                            alt=""
                                                        />
                                                    ) : (
                                                        <UserRound size={19} />
                                                    )}
                                                </div>

                                                <div className="cs-member-info">
                                                    <strong>
                                                        {user.fname || "Unknown"}{" "}
                                                        {user.sname || "user"}
                                                    </strong>

                                                    <span>
                                                        {user.userID || member.userID}
                                                    </span>
                                                </div>

                                                <span className="cs-member-role">
                                                    {user.role || "Student"}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="cs-modal-footer">
                            <span>
                                {members.length}{" "}
                                {members.length === 1 ? "member" : "members"}
                            </span>

                            <button
                                type="button"
                                className="cs-secondary-button"
                                onClick={closeMembers}
                            >
                                Close
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}

export default ClubSportsManager;
