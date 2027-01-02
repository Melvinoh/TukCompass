import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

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
  UserRound,
  Eye,
  Upload,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import RegistrationForm from "../Forms/RegistrationForm";
import ManagementTable from "../Tables/ManagmentTable";

import clubSportsService from "../../services/clubSportsService";
import { clubSportsConfig } from "../../config/clubSportsConfig";

import "./ClubSportsManager.css";

const EMPTY_FORM = {
  name: "",
  description: "",
  patron: "",
};

const PAGE_SIZE = 10;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function ClubSportsManager({ type }) {
  const isClub = type === "clubs";
  const singular = isClub ? "Club" : "Sport";
  const plural = isClub ? "Clubs" : "Sports";
  const PageIcon = isClub ? UsersRound : Trophy;

  const config =
    clubSportsConfig[type] || clubSportsConfig.clubs;

  const [records, setRecords] = useState([]);

  const [summary, setSummary] = useState({
    total: 0,
    clubs: 0,
    sports: 0,
  });

  const [patrons, setPatrons] = useState([]);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1,
    limit: PAGE_SIZE,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [files, setFiles] = useState({
    profile: null,
    cover: null,
  });

  const [previews, setPreviews] = useState({
    profile: "",
    cover: "",
  });

  const [membersOpen, setMembersOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await clubSportsService.getRecords(
        type,
        {
          search: search.trim(),
          page,
          limit: PAGE_SIZE,
        }
      );

      setRecords(data.data || []);

      setSummary(
        data.summary || {
          total: 0,
          clubs: 0,
          sports: 0,
        }
      );

      setPagination(
        data.pagination || {
          total: 0,
          totalPages: 1,
          limit: PAGE_SIZE,
        }
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        `Could not load ${plural.toLowerCase()}.`
      );
    } finally {
      setLoading(false);
    }
  }, [type, search, page, plural]);

  const loadPatrons = useCallback(async () => {
    try {
      const response = await clubSportsService.getPatrons();
      setPatrons(response.data || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        "Could not load available patrons."
      );
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    loadPatrons();
  }, [loadPatrons]);

  const patronOptions = useMemo(
    () =>
      patrons.map((patron) => ({
        value: String(patron.userID),
        label: `${patron.fname} ${patron.sname} · ${patron.role}`,
      })),
    [patrons]
  );

  const lookups = useMemo(
    () => ({
      patrons: patronOptions,
    }),
    [patronOptions]
  );

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const revokeBlobPreview = (preview) => {
    if (preview && preview.startsWith("blob:")) {
      URL.revokeObjectURL(preview);
    }
  };

  const clearImages = () => {
    Object.values(previews).forEach(revokeBlobPreview);

    setFiles({
      profile: null,
      cover: null,
    });

    setPreviews({
      profile: "",
      cover: "",
    });
  };

  const resetForm = () => {
    clearImages();

    setForm(EMPTY_FORM);
    setEditingRecord(null);
    setFormOpen(false);
    setError("");
  };

  const openCreateForm = () => {
    clearImages();

    setError("");
    setNotice("");
    setForm(EMPTY_FORM);
    setEditingRecord(null);
    setFormOpen(true);
  };

  const openEditForm = (record) => {
    clearImages();

    setError("");
    setNotice("");

    setEditingRecord(record);

    setForm({
      name: record.name || "",
      description: record.description || "",
      patron: record.patron || "",
    });

    setPreviews({
      profile: record.profileURL || "",
      cover: record.coverURL || "",
    });

    setFormOpen(true);
  };

  const handleFileChange = (field, file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError("Each image must be 5 MB or smaller.");
      return;
    }

    setError("");

    setFiles((previous) => ({
      ...previous,
      [field]: file,
    }));

    setPreviews((previous) => {
      revokeBlobPreview(previous[field]);

      return {
        ...previous,
        [field]: URL.createObjectURL(file),
      };
    });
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

    if (files.profile) {
      formData.append("profile", files.profile);
    }

    if (files.cover) {
      formData.append("cover", files.cover);
    }

    setSaving(true);
    setError("");

    try {
      if (editingRecord) {
        await clubSportsService.updateRecord(
          editingRecord.clubSportsID,
          formData
        );

        setNotice(`${singular} updated successfully.`);
      } else {
        await clubSportsService.createRecord(formData);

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
      await clubSportsService.deleteRecord(
        record.clubSportsID
      );

      setNotice(`${singular} deleted successfully.`);

      if (records.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await loadRecords();
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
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
      const response =
        await clubSportsService.getMembers(
          record.clubSportsID
        );

      setMembers(response.data || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        "Could not load members."
      );
    } finally {
      setMembersLoading(false);
    }
  };

  const closeMembers = () => {
    setMembersOpen(false);
    setSelectedRecord(null);
    setMembers([]);
  };

  const cellRenderers = {
    profile: (record) => (
      <div className="cs-table-profile">
        {record.profileURL ? (
          <img
            src={record.profileURL}
            alt={`${record.name} profile`}
            loading="lazy"
          />
        ) : (
          <UserRound size={19} />
        )}
      </div>
    ),
    
    cover: (record) => (
      <div className="cs-table-cover">
        {record.coverURL ? (
          <img
            src={record.coverURL}
            alt={`${record.name} cover`}
            loading="lazy"
          />
        ) : (
          <span>No cover</span>
        )}
      </div>
    ),  
    actions: (record) => (
      <div className="cs-record-actions">
        <button
          type="button"
          className="cs-view-button"
          onClick={() => openMembers(record)}
          title="View members"
        >
          <Eye size={15} />
          Members
        </button>

        <button
          type="button"
          className="cs-action-button"
          onClick={() => openEditForm(record)}
          title="Edit"
          aria-label={`Edit ${record.name}`}
        >
          <Pencil size={16} />
        </button>

        <button
          type="button"
          className="cs-action-button cs-delete-button"
          onClick={() => handleDelete(record)}
          title="Delete"
          aria-label={`Delete ${record.name}`}
        >
          <Trash2 size={16} />
        </button>
      </div>
    ),
  };

  const tablePagination = {
    page,
    limit: pagination.limit || PAGE_SIZE,
    total: pagination.total || 0,
    totalPages: pagination.totalPages || 1,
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

      {!formOpen && error && (
        <div className="cs-alert cs-alert-error" role="alert">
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

      {!formOpen && notice && (
        <div className="cs-alert cs-alert-success" role="status">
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
        <ManagementTable
          title={`Registered ${plural.toLowerCase()}`}
          description={`Browse, update and manage registered ${plural.toLowerCase()}.`}
          records={records}
          columns={config.tableColumns}
          cellRenderers={cellRenderers}
          loading={loading}
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          searchPlaceholder={`Search ${plural.toLowerCase()}...`}
          onRefresh={loadRecords}
          pagination={tablePagination}
          onPageChange={setPage}
          rowKey="clubSportsID"
          className="cs-shared-table"
          emptyTitle={`No ${plural.toLowerCase()} found`}
          emptyMessage={`Create your first ${singular.toLowerCase()} or try a different search.`}
          actions={
            <button
              type="button"
              className="cs-primary-button"
              onClick={openCreateForm}
            >
              <Plus size={17} />
              Add {singular}
            </button>
          }
        />
      ) : (
        <RegistrationForm
          config={config}
          variant="single"
          values={form}
          onChange={updateForm}
          lookups={lookups}
          files={files}
          previews={previews}
          onFileChange={handleFileChange}
          title={
            editingRecord
              ? `Edit ${singular}`
              : `Create ${singular}`
          }
          description={`Provide the details below to ${
            editingRecord ? "update" : "register"
          } this ${singular.toLowerCase()}.`}
          eyebrow="CAMPUS LIFE MANAGEMENT"
          backLabel={`Back to ${plural}`}
          onBack={resetForm}
          onCancel={resetForm}
          onSubmit={handleSubmit}
          submitLabel={
            editingRecord
              ? "Save changes"
              : `Create ${singular}`
          }
          saving={saving}
          error={error}
          className="cs-shared-form"
        />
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
