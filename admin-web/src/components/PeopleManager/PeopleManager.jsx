import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  GraduationCap,
  Users,
  ShieldCheck,
  CheckCircle2,
  Pencil,
  Power,
  UserPlus,
  Upload,
  X,
} from "lucide-react";

import RegistrationForm from "../Forms/RegistrationForm";
import ManagementTable from "../Tables/ManagmentTable";
import FilterSelect from "../Filters/FilterSelect";
import FilterChips from "../Filters/FilterChips";

import peopleService from "../../services/peopleService";
import { peopleConfig } from "../../config/peopleConfig";

import "../../pages/PeopleRegistration/PeopleRegistration.css";
import "./PeopleManager.css";

const PAGE_SIZE = peopleConfig.pageSize || 20;
const MAX_BULK_ROWS = peopleConfig.maxBulkRows || 100;

const roleIcons = {
  student: GraduationCap,
  lecturer: Users,
  admin: ShieldCheck,
};

const emptyForm = (role) => ({
  fname: "",
  sname: "",
  email: "",
  mobile: "",
  password: "",
  confirmPassword: "",
  userID: "",
  schoolID: "",
  courseID: "",
  classID: "",
  role,
});

const emptyPerson = () => ({
  fname: "",
  sname: "",
  email: "",
  mobile: "",
  userID: "",
});

const normalizeOptions = (
  items,
  valueKey,
  labelKey,
  includeID = false
) =>
  (items || []).map((item) => ({
    value: String(item[valueKey] ?? ""),
    label: includeID
      ? `${item[labelKey]} (${item[valueKey]})`
      : String(item[labelKey] ?? ""),
  }));

const parseCSV = (text) => {
  const rows = [];
  let row = [];
  let cell = "";
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];

    if (character === '"') {
      if (insideQuotes && next === '"') {
        cell += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === "," && !insideQuotes) {
      row.push(cell);
      cell = "";
    } else if (
      (character === "\n" || character === "\r") &&
      !insideQuotes
    ) {
      if (character === "\r" && next === "\n") {
        index += 1;
      }

      row.push(cell);

      if (row.some((value) => value.trim())) {
        rows.push(row);
      }

      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  row.push(cell);

  if (row.some((value) => value.trim())) {
    rows.push(row);
  }

  return rows;
};

const normalizeHeader = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

function PeopleManager({ role = "student" }) {
  const details =
    peopleConfig.roles[role] ||
    peopleConfig.roles.student;

  const PageIcon = roleIcons[role] || Users;

  const isStudent = role === "student";
  const isLecturer = role === "lecturer";
  const isAdmin = role === "admin";

  const [records, setRecords] = useState([]);

  const [schools, setSchools] = useState([]);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);

  const [form, setForm] = useState(() => emptyForm(role));
  const [bulkRows, setBulkRows] = useState([emptyPerson()]);

  const [formOpen, setFormOpen] = useState(false);
  const [mode, setMode] = useState("single");
  const [editingID, setEditingID] = useState(null);

  const [csvFile, setCsvFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const [selectedSchool, setSelectedSchool] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [createdAccount, setCreatedAccount] = useState(null);

  const isEditing = editingID !== null;

  const loadPeople = useCallback(async () => {
    try {
      setLoading(true);

      const params = {
        role,
        search: search.trim() || undefined,
        page,
        limit: PAGE_SIZE,
      };

      if (
        (isStudent || isLecturer) &&
        selectedSchool
      ) {
        params.schoolID = selectedSchool;
      }

      if (isStudent && selectedCourse) {
        params.courseID = selectedCourse;
      }

      const response = await peopleService.getPeople(params);
      const loadedRecords = response.data || [];

      setRecords(loadedRecords);

      setPagination(
        response.pagination || {
          page,
          limit: PAGE_SIZE,
          total: loadedRecords.length,
          totalPages: Math.max(
            1,
            Math.ceil(loadedRecords.length / PAGE_SIZE)
          ),
        }
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        "Unable to load registered accounts."
      );
    } finally {
      setLoading(false);
    }
  }, [
    role,
    search,
    page,
    isStudent,
    isLecturer,
    selectedSchool,
    selectedCourse,
  ]);

  const loadSchools = useCallback(async () => {
    try {
      const response = await peopleService.getSchools();

      setSchools(
        normalizeOptions(
          response.data,
          "schoolID",
          "schoolName"
        )
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        "Unable to load schools."
      );
    }
  }, []);

  const loadCourses = useCallback(async (params = {}) => {
    if (!params.schoolID) {
      setCourses([]);
      return;
    }

    try {
      setLoadingOptions(true);

      const response = await peopleService.getCourses(params);

      setCourses(
        normalizeOptions(
          response.data,
          "courseID",
          "courseName",
          true
        )
      );
    } catch (requestError) {
      setCourses([]);

      setError(
        requestError.response?.data?.message ||
        "Unable to load courses."
      );
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  const loadClasses = useCallback(async (courseID) => {
    if (!courseID) {
      setClasses([]);
      return;
    }

    try {
      setLoadingOptions(true);

      const response =
        await peopleService.getClasses(courseID);

      setClasses(
        (response.data || []).map((item) => ({
          value: String(item.classID),
          label: `${item.classID} — Enrolled ${item.enrolmentYear}${
            item.academicYear
              ? ` (${item.academicYear})`
              : ""
          }`,
        }))
      );
    } catch (requestError) {
      setClasses([]);

      setError(
        requestError.response?.data?.message ||
        "Unable to load classes."
      );
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    loadPeople();
  }, [loadPeople]);

  useEffect(() => {
    setForm(emptyForm(role));
    setBulkRows([emptyPerson()]);

    setFormOpen(false);
    setMode("single");
    setEditingID(null);

    setSearch("");
    setPage(1);

    setSelectedSchool("");
    setSelectedCourse("");

    setSchools([]);
    setCourses([]);
    setClasses([]);

    setCsvFile(null);
    setError("");
    setNotice("");
    setImportNotice("");
    setCreatedAccount(null);

    if (isStudent || isLecturer) {
      loadSchools();
    }
  }, [role, isStudent, isLecturer, loadSchools]);

  const updateForm = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]:
        key === "userID"
          ? String(value).toUpperCase()
          : value,
    }));
  };

  const resetForm = () => {
    setForm(emptyForm(role));
    setBulkRows([emptyPerson()]);

    setEditingID(null);
    setMode("single");
    setFormOpen(false);

    setCsvFile(null);
    setCourses([]);
    setClasses([]);

    setError("");
    setImportNotice("");
  };

  const openCreateForm = (selectedMode = "single") => {
    setForm(emptyForm(role));
    setBulkRows([emptyPerson()]);

    setEditingID(null);
    setMode(selectedMode);
    setFormOpen(true);

    setCsvFile(null);
    setCourses([]);
    setClasses([]);

    setError("");
    setNotice("");
    setImportNotice("");
    setCreatedAccount(null);
  };

  const startEdit = (record) => {
    setEditingID(record.userID);

    setForm({
      ...emptyForm(role),
      fname: record.fname || "",
      sname: record.sname || "",
      email: record.email || "",
      mobile: record.mobile || "",
    });

    setMode("edit");
    setFormOpen(true);

    setError("");
    setNotice("");
    setCreatedAccount(null);
  };

  const handleSchoolChange = async (schoolID) => {
    setForm((previous) => ({
      ...previous,
      schoolID,
      courseID: "",
      classID: "",
    }));

    setCourses([]);
    setClasses([]);

    if (isStudent && schoolID) {
      await loadCourses({ schoolID });
    }
  };

  const handleCourseChange = async (courseID) => {
    setForm((previous) => ({
      ...previous,
      courseID,
      classID: "",
    }));

    setClasses([]);

    if (courseID) {
      await loadClasses(courseID);
    }
  };

  const validatePerson = (person, index = null) => {
    const prefix =
      index === null ? "" : `Record ${index + 1}: `;

    const fname = String(person.fname || "").trim();
    const sname = String(person.sname || "").trim();
    const email = String(person.email || "").trim().toLowerCase();
    const mobile = String(person.mobile || "").trim();

    if (!fname || !sname) {
      return `${prefix}Enter the first name and surname.`;
    }

    if (fname.length > 15 || sname.length > 15) {
      return `${prefix}Names must not exceed 15 characters.`;
    }

    if (
      !email ||
      email.length > 30 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return `${prefix}Enter a valid email address of at most 30 characters.`;
    }

    if (mobile.length > 15) {
      return `${prefix}Mobile number must not exceed 15 characters.`;
    }

    if (isLecturer) {
      const userID = String(person.userID || "")
        .trim()
        .toUpperCase();

      if (!/^L[A-Z]{3}\/\d{5}$/.test(userID)) {
        return `${prefix}Lecturer ID must follow this format: LCCI/00086.`;
      }
    }

    if (isAdmin) {
      const userID = String(person.userID || "")
        .trim()
        .toUpperCase();

      if (!/^A[A-Z]{3}\/\d{5}$/.test(userID)) {
        return `${prefix}Administrator ID must follow this format: ACCI/00045.`;
      }
    }

    return "";
  };

  const validateSingleForm = () => {
    const personError = validatePerson(form);

    if (personError) return personError;

    if (!isEditing) {
      if (form.password.length < 8) {
        return "Password must contain at least 8 characters.";
      }

      if (form.password !== form.confirmPassword) {
        return "The passwords do not match.";
      }

      if (isStudent) {
        if (!form.schoolID) {
          return "Select the student's school.";
        }

        if (!form.courseID) {
          return "Select the student's course.";
        }

        if (!form.classID) {
          return "Select an existing class.";
        }

        if (!classes.length) {
          return "No class is available for this course. Create a class in Academic Management first.";
        }
      }

      if (isLecturer && !form.schoolID) {
        return "Select the lecturer's primary school.";
      }
    }

    return "";
  };

  const handleSingleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setNotice("");
    setCreatedAccount(null);

    const validationError = validateSingleForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setSaving(true);

      if (isEditing) {
        const response = await peopleService.updatePerson(
          editingID,
          {
            fname: form.fname.trim(),
            sname: form.sname.trim(),
            email: form.email.trim(),
            mobile: form.mobile.trim(),
          }
        );

        setNotice(
          response.message || "Account updated successfully."
        );
      } else {
        const payload = {
          fname: form.fname.trim(),
          sname: form.sname.trim(),
          email: form.email.trim(),
          mobile: form.mobile.trim(),
          password: form.password,
          role,
        };

        if (isStudent) {
          payload.schoolID = form.schoolID;
          payload.courseID = form.courseID;
          payload.classID = form.classID;
        }

        if (isLecturer) {
          payload.userID = form.userID.trim().toUpperCase();
          payload.schoolID = form.schoolID;
        }

        if (isAdmin) {
          payload.userID = form.userID.trim().toUpperCase();
        }

        const response =
          await peopleService.createPerson(payload);

        setCreatedAccount(response.user || null);

        setNotice(
          response.message || "Account created successfully."
        );
      }

      resetForm();
      setPage(1);

      await loadPeople();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        requestError.response?.data?.error ||
        "Unable to save this account."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (record) => {
    const nextStatus =
      record.status === "active" ? "inactive" : "active";

    const action =
      nextStatus === "inactive" ? "deactivate" : "reactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${record.fname} ${record.sname} (${record.userID})?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setNotice("");

      const response =
        nextStatus === "inactive"
          ? await peopleService.deactivatePerson(record.userID)
          : await peopleService.updatePersonStatus(
              record.userID,
              "active"
            );

      setNotice(
        response.message || `Account ${action}d successfully.`
      );

      await loadPeople();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        "Unable to change account status."
      );
    }
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleSchoolFilterChange = async (schoolID) => {
    setSelectedSchool(schoolID);
    setSelectedCourse("");
    setPage(1);
    setCourses([]);

    if (isStudent && schoolID) {
      await loadCourses({ schoolID });
    }
  };

  const updateBulkRows = (nextRows) => {
    if (nextRows.length > MAX_BULK_ROWS) {
      setError(
        `A maximum of ${MAX_BULK_ROWS} records is allowed per batch.`
      );
      return;
    }

    setBulkRows(nextRows);
    setImportNotice("");
    setError("");
  };

  const downloadTemplate = () => {
    const headers = ["fname", "sname", "email", "mobile"];

    if (isLecturer || isAdmin) {
      headers.push("userID");
    }

    const blob = new Blob(
      [`${headers.join(",")}\n`],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `${role}-registration-template.csv`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  const handleCSVImport = async () => {
    if (!csvFile) {
      setError("Choose a CSV file first.");
      return;
    }

    try {
      setImporting(true);
      setError("");
      setImportNotice("");

      if (!csvFile.name.toLowerCase().endsWith(".csv")) {
        throw new Error("Please select a CSV file.");
      }

      const parsed = parseCSV(await csvFile.text());

      if (parsed.length < 2) {
        throw new Error(
          "The CSV file must contain a header and at least one record."
        );
      }

      const headers = parsed[0].map(normalizeHeader);

      const requiredHeaders = ["fname", "sname", "email"];

      if (isLecturer || isAdmin) {
        requiredHeaders.push("userid");
      }

      const missingHeaders = requiredHeaders.filter(
        (header) => !headers.includes(header)
      );

      if (missingHeaders.length) {
        throw new Error(
          `Missing CSV column(s): ${missingHeaders.join(", ")}. Download the template and use its column names.`
        );
      }

      const importedRows = parsed.slice(1).map((cells) => {
        const record = {};

        headers.forEach((header, index) => {
          record[header] = cells[index] || "";
        });

        return {
          fname: record.fname || "",
          sname: record.sname || "",
          email: record.email || "",
          mobile: record.mobile || "",
          userID: record.userid || "",
        };
      });

      if (importedRows.length > MAX_BULK_ROWS) {
        throw new Error(
          `A maximum of ${MAX_BULK_ROWS} accounts can be imported in one batch.`
        );
      }

      setBulkRows(importedRows);
      setCsvFile(null);
      setMode("bulk");

      setImportNotice(
        `${importedRows.length} record(s) imported. Review the records before submitting.`
      );
    } catch (requestError) {
      setError(
        requestError.message ||
        "Unable to read this CSV file."
      );
    } finally {
      setImporting(false);
    }
  };

  const validateBulk = () => {
    const rows = bulkRows.filter((row) =>
      Object.values(row).some((value) =>
        String(value).trim()
      )
    );

    if (!rows.length) {
      return "Add or import at least one person.";
    }

    if (rows.length > MAX_BULK_ROWS) {
      return `A maximum of ${MAX_BULK_ROWS} people can be registered per batch.`;
    }

    if (form.password.length < 8) {
      return "The shared initial password must contain at least 8 characters.";
    }

    if (form.password !== form.confirmPassword) {
      return "The passwords do not match.";
    }

    if (isStudent) {
      if (!form.schoolID) {
        return "Select the students' school.";
      }

      if (!form.courseID) {
        return "Select the students' course.";
      }

      if (!form.classID) {
        return "Select an existing class.";
      }

      if (!classes.length) {
        return "No class is available for this course. Create a class in Academic Management first.";
      }
    }

    if (isLecturer && !form.schoolID) {
      return "Select the lecturers' primary school.";
    }

    const emails = [];
    const manualIDs = [];

    for (let index = 0; index < rows.length; index += 1) {
      const rowError = validatePerson(rows[index], index);

      if (rowError) return rowError;

      emails.push(rows[index].email.trim().toLowerCase());

      if (isLecturer || isAdmin) {
        manualIDs.push(
          rows[index].userID.trim().toUpperCase()
        );
      }
    }

    if (new Set(emails).size !== emails.length) {
      return "The batch contains duplicate email addresses.";
    }

    if (new Set(manualIDs).size !== manualIDs.length) {
      return "The batch contains duplicate account IDs.";
    }

    return "";
  };

  const handleBulkSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setNotice("");

    const validationError = validateBulk();

    if (validationError) {
      setError(validationError);
      return;
    }

    const rows = bulkRows.filter((row) =>
      Object.values(row).some((value) =>
        String(value).trim()
      )
    );

    try {
      setSaving(true);

      const payload = {
        role,
        password: form.password,

        items: rows.map((row) => ({
          fname: row.fname.trim(),
          sname: row.sname.trim(),
          email: row.email.trim().toLowerCase(),
          mobile: row.mobile.trim(),

          ...(isLecturer || isAdmin
            ? {
                userID: row.userID.trim().toUpperCase(),
              }
            : {}),
        })),
      };

      if (isStudent) {
        payload.schoolID = form.schoolID;
        payload.courseID = form.courseID;
        payload.classID = form.classID;
      }

      if (isLecturer) {
        payload.schoolID = form.schoolID;
      }

      const response =
        await peopleService.bulkCreatePeople(payload);

      setNotice(
        response.message ||
        "Bulk registration completed successfully."
      );

      setCreatedAccount(null);

      resetForm();
      setPage(1);

      await loadPeople();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        requestError.response?.data?.error ||
        "Bulk registration failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const populatedRows = useMemo(
    () =>
      bulkRows.filter((row) =>
        Object.values(row).some((value) =>
          String(value).trim()
        )
      ).length,
    [bulkRows]
  );

  const cellRenderers = {
    accountId: (record) => (
      <span className="people-id-cell">
        {record.userID || "—"}
      </span>
    ),

    fullName: (record) =>
      `${record.fname || ""} ${record.sname || ""}`.trim() || "—",

    email: (record) => record.email || "—",

    status: (record) => (
      <span
        className={`people-status ${
          record.status === "active" ? "active" : "inactive"
        }`}
      >
        {record.status || "Unknown"}
      </span>
    ),

    actions: (record) => (
      <div className="people-row-actions">
        <button
          type="button"
          className="people-edit-action"
          onClick={() => startEdit(record)}
          title="Edit account"
          aria-label={`Edit ${record.userID}`}
        >
          <Pencil size={15} />
        </button>

        <button
          type="button"
          className="people-deactivate-action"
          onClick={() => handleDeactivate(record)}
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
    ),
  };

  const filterConfig = peopleConfig.filters[role];

  const tableFilters = filterConfig?.primary ? (
    <div className="people-student-filters">
      <div className="people-school-filter">
        <FilterSelect
          label={filterConfig.primary.label}
          value={selectedSchool}
          onChange={handleSchoolFilterChange}
          options={schools}
        />
      </div>

      {filterConfig.secondary && (
        <div className="people-course-filter">
          <FilterChips
            label={filterConfig.secondary.label}
            value={selectedCourse}
            onChange={setSelectedCourse}
            options={courses}
            allLabel={filterConfig.secondary.allLabel}
            disabled={!selectedSchool}
            emptyMessage={
              selectedSchool
                ? "No courses found in this school."
                : "Select a school to view its courses."
            }
          />
        </div>
      )}
    </div>
  ) : null;

  const handleFormModeChange = (nextMode) => {
    setMode(nextMode);
    setError("");
    setImportNotice("");
    setCsvFile(null);
  };

  const handleFormSubmit =
    mode === "bulk" ? handleBulkSubmit : handleSingleSubmit;

  const formVariant = isEditing ? "edit" : mode;

  return (
    <div className="people-management academic-manager">
      <section className="academic-page-heading">
        <div>
          <span className="academic-eyebrow">
            PEOPLE MANAGEMENT
          </span>

          <h1>{details.title}</h1>
          <p>{details.description}</p>
        </div>

        <div className="academic-heading-icon">
          <PageIcon size={25} />
          <strong>{pagination.total || 0}</strong>
        </div>
      </section>

      {!formOpen && error && (
        <div className="academic-alert error-alert" role="alert">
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
        <div className="academic-alert success-alert" role="status">
          <CheckCircle2 size={17} />

          <div>
            <strong>{notice}</strong>

            {createdAccount?.userID && (
              <div className="people-created-id">
                Account ID:{" "}
                <strong>{createdAccount.userID}</strong>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {!formOpen ? (
        <ManagementTable
          title="Registered accounts"
          description="Search, filter, edit or deactivate accounts."
          records={records}
          columns={peopleConfig.table.columns}
          cellRenderers={cellRenderers}
          loading={loading}
          search={search}
          onSearchChange={handleSearchChange}
          searchPlaceholder={
            peopleConfig.filters.search.placeholder
          }
          onRefresh={loadPeople}
          filters={tableFilters}
          pagination={pagination}
          onPageChange={setPage}
          rowKey={peopleConfig.table.rowKey}
          className="people-shared-table"
          emptyTitle="No accounts found"
          emptyMessage="Try another search or change the filters."
          actions={
            <div className="academic-toolbar-actions">
              <button
                type="button"
                className="academic-primary-button"
                onClick={() => openCreateForm("single")}
              >
                <UserPlus size={17} />
                {details.createLabel}
              </button>

              <button
                type="button"
                className="academic-secondary-button"
                onClick={() => openCreateForm("bulk")}
              >
                <Upload size={16} />
                Bulk register
              </button>
            </div>
          }
        />
      ) : (
        <RegistrationForm
          config={details}
          variant={formVariant}
          values={form}
          onChange={updateForm}
          rows={bulkRows}
          onRowsChange={updateBulkRows}
          maxRows={MAX_BULK_ROWS}
          lookups={{
            schools,
            courses,
            classes,
          }}
          fieldStates={{
            schoolMissing: !form.schoolID,
            courseMissing: !form.courseID,
          }}
          csvFile={csvFile}
          onCsvFileChange={setCsvFile}
          onDownloadTemplate={downloadTemplate}
          onImportCsv={handleCSVImport}
          csvDescription={`Import up to ${MAX_BULK_ROWS} ${details.title.toLowerCase()} in one batch. Review the imported records before submitting.`}
          onBack={resetForm}
          onCancel={resetForm}
          onSubmit={mode === "csv" ? undefined : handleFormSubmit}
          title={
            isEditing
              ? "Edit account"
              : mode === "bulk"
                ? details.bulkLabel
                : mode === "csv"
                  ? "Import accounts from CSV"
                  : details.createLabel
          }
          description={
            isEditing
              ? "Update the selected account details."
              : "Register accounts using the shared registration form."
          }
          eyebrow="PEOPLE MANAGEMENT"
          backLabel={`Back to ${details.title}`}
          submitLabel={
            isEditing
              ? "Save changes"
              : mode === "bulk"
                ? `Register ${populatedRows} people`
                : "Register account"
          }
          showModeTabs={!isEditing}
          mode={mode}
          onModeChange={handleFormModeChange}
          modeOptions={[
            { value: "single", label: "Single registration" },
            { value: "bulk", label: "Bulk registration" },
            { value: "csv", label: "CSV import" },
          ]}
          saving={saving}
          importing={importing}
          disabled={loadingOptions}
          error={error}
          notice={importNotice}
          className="people-registration-form"
        />
      )}
    </div>
  );
}

export default PeopleManager;
