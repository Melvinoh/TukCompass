import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  UserPlus,
  Users,
  GraduationCap,
  ShieldCheck,
  Upload,
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  X,
  Save,
} from "lucide-react";

import FloatingField from "../FloatingField/FloatingField";
import PeopleTable from "../../pages/PeopleRegistration/PeopleTable";
import peopleService from "../../services/peopleService";
import { peopleConfig } from "../../config/peopleConfig";

import "../../pages/PeopleRegistration/PeopleRegistration.css";
import "./PeopleManager.css";

const PAGE_SIZE = peopleConfig.pageSize || 20;
const MAX_BULK_ROWS = 100;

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

const roleIcons = {
  student: GraduationCap,
  lecturer: Users,
  admin: ShieldCheck,
};

const normalizeOptions = (
  items,
  valueKey,
  labelKey,
  includeID = false
) =>
  (items || []).map((item) => ({
    value: String(item[valueKey]),
    label: includeID
      ? `${item[labelKey]} (${item[valueKey]})`
      : String(item[labelKey]),
  }));

const parseCSV = (text) => {
  const rows = [];
  let row = [];
  let cell = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];
    const next = text[i + 1];

    if (character === '"') {
      if (insideQuotes && next === '"') {
        cell += '"';
        i += 1;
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
        i += 1;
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

  // --------------------------------------------------
  // STATE
  // --------------------------------------------------

  const [records, setRecords] = useState([]);

  const [schools, setSchools] = useState([]);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);

  const [form, setForm] = useState(() => emptyForm(role));

  const [bulkRows, setBulkRows] = useState([
    emptyPerson(),
  ]);

  const [formOpen, setFormOpen] = useState(false);
  const [mode, setMode] = useState("single");
  const [editingID, setEditingID] = useState(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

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
    totalPages: 0,
  });

  const [selectedSchool, setSelectedSchool] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [createdAccount, setCreatedAccount] = useState(null);

  const fileInputRef = useRef(null);

  const isEditing = editingID !== null;

  // --------------------------------------------------
  // LOAD PEOPLE
  // --------------------------------------------------

  const loadPeople = useCallback(async () => {
    try {
      setLoading(true);

      const params = {
        role,
        search: search.trim() || undefined,
        page,
        limit: PAGE_SIZE,
      };

      if (isStudent && selectedSchool) {
        params.schoolID = selectedSchool;
      }

      if (isStudent && selectedCourse) {
        params.courseID = selectedCourse;
      }

      const response =
        await peopleService.getPeople(params);

      const loadedRecords = response.data || [];

      setRecords(loadedRecords);

      setPagination(
        response.pagination || {
          page,
          limit: PAGE_SIZE,
          total: loadedRecords.length,
          totalPages: Math.ceil(
            loadedRecords.length / PAGE_SIZE
          ),
        }
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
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
    selectedSchool,
    selectedCourse,
  ]);

  // --------------------------------------------------
  // LOAD SCHOOLS
  // Used by BOTH students and lecturers.
  // --------------------------------------------------

  const loadSchools = useCallback(async () => {
    try {
      const response =
        await peopleService.getSchools();

      setSchools(
        normalizeOptions(
          response.data,
          "schoolID",
          "schoolName"
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load schools."
      );
    }
  }, []);

  // --------------------------------------------------
  // LOAD COURSES
  // Used only by student registration.
  // --------------------------------------------------

  const loadCourses = useCallback(async (params = {}) => {
    if (!params.schoolID) {
      setCourses([]);
      return;
    }

    try {
      setLoadingOptions(true);

      const response =
        await peopleService.getCourses(params);

      setCourses(
        normalizeOptions(
          response.data,
          "courseID",
          "courseName",
          true
        )
      );
    } catch (err) {
      setCourses([]);

      setError(
        err.response?.data?.message ||
        "Unable to load courses."
      );
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  // --------------------------------------------------
  // LOAD CLASSES
  // --------------------------------------------------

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
          label: `${item.classID} — Enrolled ${
            item.enrolmentYear
          }${
            item.academicYear
              ? ` (${item.academicYear})`
              : ""
          }`,
        }))
      );
    } catch (err) {
      setClasses([]);

      setError(
        err.response?.data?.message ||
        "Unable to load classes."
      );
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  // --------------------------------------------------
  // INITIAL LOADING
  // --------------------------------------------------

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

    setError("");
    setNotice("");
    setImportNotice("");
    setCreatedAccount(null);

    // Both students and lecturers need schools.
    if (isStudent || isLecturer) {
      loadSchools();
    }
  }, [
    role,
    isStudent,
    isLecturer,
    loadSchools,
  ]);

  // --------------------------------------------------
  // FORM HELPERS
  // --------------------------------------------------

  const updateForm = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]:
        key === "userID"
          ? String(value).toUpperCase()
          : value,
    }));
  };

  const updateBulkRow = (index, key, value) => {
    setBulkRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              [key]:
                key === "userID"
                  ? String(value).toUpperCase()
                  : value,
            }
          : row
      )
    );
  };

  const resetForm = () => {
    setForm(emptyForm(role));
    setBulkRows([emptyPerson()]);

    setEditingID(null);
    setMode("single");
    setFormOpen(false);

    setPassword("");
    setConfirmPassword("");

    setCourses([]);
    setClasses([]);

    setError("");
    setImportNotice("");
    setShowPassword(false);
  };

  const openCreateForm = (selectedMode = "single") => {
    setForm(emptyForm(role));
    setBulkRows([emptyPerson()]);

    setEditingID(null);

    setMode(selectedMode);
    setFormOpen(true);

    setPassword("");
    setConfirmPassword("");

    setCourses([]);
    setClasses([]);

    setError("");
    setNotice("");
    setImportNotice("");
    setCreatedAccount(null);
    setShowPassword(false);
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

    setMode("single");
    setFormOpen(true);

    setError("");
    setNotice("");
    setCreatedAccount(null);
  };

  // --------------------------------------------------
  // SCHOOL CHANGE
  //
  // Students: school change loads courses.
  // Lecturers: school change only selects primary school.
  // --------------------------------------------------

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

  // --------------------------------------------------
  // COURSE CHANGE
  // --------------------------------------------------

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

  // --------------------------------------------------
  // VALIDATE INDIVIDUAL PERSON
  // --------------------------------------------------

  const validatePerson = (person, index = null) => {
    const prefix =
      index === null
        ? ""
        : `Record ${index + 1}: `;

    const fname = String(person.fname || "").trim();
    const sname = String(person.sname || "").trim();
    const email = String(person.email || "")
      .trim()
      .toLowerCase();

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

  // --------------------------------------------------
  // SINGLE REGISTRATION VALIDATION
  // --------------------------------------------------

  const validateSingleForm = () => {
    const personError = validatePerson(form);

    if (personError) {
      return personError;
    }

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

        if (classes.length === 0) {
          return "No class is available for this course. Create a class in Academic Management first.";
        }
      }

      if (isLecturer && !form.schoolID) {
        return "Select the lecturer's primary school.";
      }
    }

    return "";
  };

  // --------------------------------------------------
  // SINGLE REGISTRATION SUBMISSION
  // --------------------------------------------------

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
        const response =
          await peopleService.updatePerson(
            editingID,
            {
              fname: form.fname.trim(),
              sname: form.sname.trim(),
              email: form.email.trim(),
              mobile: form.mobile.trim(),
            }
          );

        setNotice(
          response.message ||
          "Account updated successfully."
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

        // IMPORTANT:
        // Lecturer registration sends schoolID.
        // No departmentID is sent.
        if (isLecturer) {
          payload.userID = form.userID
            .trim()
            .toUpperCase();

          payload.schoolID = form.schoolID;
        }

        if (isAdmin) {
          payload.userID = form.userID
            .trim()
            .toUpperCase();
        }

        const response =
          await peopleService.createPerson(payload);

        setCreatedAccount(response.user || null);

        setNotice(
          response.message ||
          "Account created successfully."
        );
      }

      resetForm();

      setPage(1);

      await loadPeople();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to save this account."
      );
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // ACTIVATE / DEACTIVATE
  // --------------------------------------------------

  const handleDeactivate = async (record) => {
    const nextStatus =
      record.status === "active"
        ? "inactive"
        : "active";

    const action =
      nextStatus === "inactive"
        ? "deactivate"
        : "reactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${record.fname} ${record.sname} (${record.userID})?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setNotice("");

      const response =
        nextStatus === "inactive"
          ? await peopleService.deactivatePerson(
              record.userID
            )
          : await peopleService.updatePersonStatus(
              record.userID,
              "active"
            );

      setNotice(
        response.message ||
        `Account ${action}d successfully.`
      );

      await loadPeople();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to change account status."
      );
    }
  };

  // --------------------------------------------------
  // SEARCH AND FILTERS
  // --------------------------------------------------

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleSchoolFilterChange = async (schoolID) => {
    setSelectedSchool(schoolID);
    setSelectedCourse("");

    setPage(1);
    setCourses([]);

    if (schoolID) {
      await loadCourses({ schoolID });
    }
  };

  const handleCourseFilterChange = (courseID) => {
    setSelectedCourse(courseID);
    setPage(1);
  };

  // --------------------------------------------------
  // BULK ROW MANAGEMENT
  // --------------------------------------------------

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

  const addBulkRow = () => {
    if (bulkRows.length >= MAX_BULK_ROWS) {
      setError(
        `A maximum of ${MAX_BULK_ROWS} records is allowed per batch.`
      );
      return;
    }

    updateBulkRows([
      ...bulkRows,
      emptyPerson(),
    ]);
  };

  const removeBulkRow = (index) => {
    if (bulkRows.length === 1) {
      setBulkRows([emptyPerson()]);
      return;
    }

    updateBulkRows(
      bulkRows.filter(
        (_, rowIndex) => rowIndex !== index
      )
    );
  };

  // --------------------------------------------------
  // CSV TEMPLATE
  // --------------------------------------------------

  const downloadTemplate = () => {
    const headers = [
      "fname",
      "sname",
      "email",
      "mobile",
    ];

    if (isLecturer || isAdmin) {
      headers.push("userID");
    }

    const csv = `${headers.join(",")}\n`;

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `${role}-registration-template.csv`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  // --------------------------------------------------
  // CSV IMPORT
  // --------------------------------------------------

  const handleCSVImport = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      setImporting(true);
      setError("");
      setImportNotice("");

      if (!file.name.toLowerCase().endsWith(".csv")) {
        throw new Error("Please select a CSV file.");
      }

      const fileText = await file.text();
      const parsed = parseCSV(fileText);

      if (parsed.length < 2) {
        throw new Error(
          "The CSV file must contain a header and at least one record."
        );
      }

      const headers = parsed[0].map(normalizeHeader);

      const requiredHeaders = [
        "fname",
        "sname",
        "email",
      ];

      if (isLecturer || isAdmin) {
        requiredHeaders.push("userid");
      }

      const missingHeaders =
        requiredHeaders.filter(
          (header) => !headers.includes(header)
        );

      if (missingHeaders.length) {
        throw new Error(
          `Missing CSV column(s): ${missingHeaders.join(", ")}. Download the template and use its column names.`
        );
      }

      const importedRows = parsed
        .slice(1)
        .map((cells) => {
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

      setImportNotice(
        `${importedRows.length} record(s) imported. Review the records before submitting.`
      );
    } catch (err) {
      setError(
        err.message ||
        "Unable to read this CSV file."
      );
    } finally {
      setImporting(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // --------------------------------------------------
  // BULK VALIDATION
  // --------------------------------------------------

  const validateBulk = () => {
    const rows = bulkRows.filter((row) =>
      Object.values(row).some(
        (value) => String(value).trim()
      )
    );

    if (!rows.length) {
      return "Add or import at least one person.";
    }

    if (rows.length > MAX_BULK_ROWS) {
      return `A maximum of ${MAX_BULK_ROWS} people can be registered per batch.`;
    }

    if (password.length < 8) {
      return "The shared initial password must contain at least 8 characters.";
    }

    if (password !== confirmPassword) {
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

      if (classes.length === 0) {
        return "No class is available for this course. Create a class in Academic Management first.";
      }
    }

    // Lecturers use their primary school.
    if (isLecturer && !form.schoolID) {
      return "Select the lecturers' primary school.";
    }

    const emails = [];
    const manualIDs = [];

    for (let index = 0; index < rows.length; index += 1) {
      const rowError = validatePerson(
        rows[index],
        index
      );

      if (rowError) {
        return rowError;
      }

      emails.push(
        rows[index].email.trim().toLowerCase()
      );

      if (isLecturer || isAdmin) {
        manualIDs.push(
          rows[index].userID.trim().toUpperCase()
        );
      }
    }

    if (new Set(emails).size !== emails.length) {
      return "The batch contains duplicate email addresses.";
    }

    if (
      new Set(manualIDs).size !== manualIDs.length
    ) {
      return "The batch contains duplicate account IDs.";
    }

    return "";
  };

  // --------------------------------------------------
  // BULK SUBMISSION
  // --------------------------------------------------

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
      Object.values(row).some(
        (value) => String(value).trim()
      )
    );

    try {
      setSaving(true);

      const payload = {
        role,
        password,

        items: rows.map((row) => ({
          fname: row.fname.trim(),
          sname: row.sname.trim(),
          email: row.email.trim().toLowerCase(),
          mobile: row.mobile.trim(),

          ...(isLecturer || isAdmin
            ? {
                userID: row.userID
                  .trim()
                  .toUpperCase(),
              }
            : {}),
        })),
      };

      if (isStudent) {
        payload.schoolID = form.schoolID;
        payload.courseID = form.courseID;
        payload.classID = form.classID;
      }

      // IMPORTANT:
      // Bulk lecturer registration sends schoolID.
      // No departmentID is sent.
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
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Bulk registration failed."
      );
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // FILTER OPTIONS
  // --------------------------------------------------

  const courseFilterOptions = useMemo(
    () => courses,
    [courses]
  );

  const populatedRows = bulkRows.filter((row) =>
    Object.values(row).some(
      (value) => String(value).trim()
    )
  ).length;

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="people-management academic-manager">

      {/* PAGE HEADING */}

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
          <strong>
                {pagination.total || 0}
          </strong>
        </div>
      </section>

      {/* ERROR */}

      {error && (
        <div className="academic-alert error-alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUCCESS */}

      {notice && (
        <div className="academic-alert success-alert">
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
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* MAIN TABLE */}

      {!formOpen ? (
        <>
          <div className="academic-toolbar">
            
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
          </div>

          <PeopleTable
            records={records}
            loading={loading}
            search={search}
            onSearchChange={handleSearchChange}
            onRefresh={loadPeople}
            onEdit={startEdit}
            onDeactivate={handleDeactivate}
            isStudent={isStudent}
            schools={schools}
            selectedSchool={selectedSchool}
            onSchoolChange={handleSchoolFilterChange}
            courses={courseFilterOptions}
            selectedCourse={selectedCourse}
            onCourseChange={handleCourseFilterChange}
            pagination={pagination}
            onPageChange={setPage}
          />
        </>
      ) : (

        /* REGISTRATION FORM */

        <section className="academic-inline-form">

          <div className="academic-form-topbar">

            <button
              type="button"
              className="academic-back-button"
              onClick={resetForm}
              disabled={saving}
            >
              <ArrowLeft size={17} />
              Back to {details.title}
            </button>

            <div className="academic-form-heading">

              <span className="academic-eyebrow">
                PEOPLE MANAGEMENT
              </span>

              <h2>
                {isEditing
                  ? "Edit account"
                  : mode === "bulk"
                    ? details.bulkLabel
                    : details.createLabel}
              </h2>

              <p>
                {isEditing
                  ? "Update the selected account details."
                  : mode === "bulk"
                    ? "Add records manually or import a CSV spreadsheet."
                    : "Enter the account details below."}
              </p>

            </div>
          </div>

          {/* MODE TABS */}

          {!isEditing && (
            <div className="academic-mode-tabs">

              <button
                type="button"
                className={
                  mode === "single" ? "selected" : ""
                }
                onClick={() => {
                  setMode("single");
                  setError("");
                }}
              >
                <UserPlus size={15} />
                Single registration
              </button>

              <button
                type="button"
                className={
                  mode === "bulk" ? "selected" : ""
                }
                onClick={() => {
                  setMode("bulk");
                  setError("");
                }}
              >
                <Users size={15} />
                Bulk registration
              </button>

            </div>
          )}

          <div className="academic-inline-form-body">

            {/* ========================================
                SINGLE REGISTRATION
            ======================================== */}

            {mode === "single" || isEditing ? (

              <form onSubmit={handleSingleSubmit}>

                {/* PERSONAL INFORMATION */}

                <section className="academic-form-section">

                  <div className="academic-form-section-heading">
                    <h3>Personal information</h3>

                    <p>
                      Enter the person's basic account details.
                    </p>
                  </div>

                  <div className="academic-fields-grid">

                    <FloatingField
                      label="First name"
                      value={form.fname}
                      onChange={(value) =>
                        updateForm("fname", value)
                      }
                      required
                      disabled={saving}
                    />

                    <FloatingField
                      label="Surname"
                      value={form.sname}
                      onChange={(value) =>
                        updateForm("sname", value)
                      }
                      required
                      disabled={saving}
                    />

                    <FloatingField
                      label="Email address"
                      type="email"
                      value={form.email}
                      onChange={(value) =>
                        updateForm("email", value)
                      }
                      required
                      disabled={saving}
                    />

                    <FloatingField
                      label="Mobile number (optional)"
                      value={form.mobile}
                      onChange={(value) =>
                        updateForm("mobile", value)
                      }
                      disabled={saving}
                    />

                  </div>
                </section>

                {/* STUDENT INFORMATION */}

                {!isEditing && isStudent && (
                  <section className="academic-form-section">

                    <div className="academic-form-section-heading">
                      <h3>Student academic placement</h3>

                      <p>
                        Select the school, course and existing class.
                      </p>
                    </div>

                    <div className="academic-fields-grid">

                      <FloatingField
                        label="School"
                        type="select"
                        value={form.schoolID}
                        onChange={handleSchoolChange}
                        options={schools}
                        required
                        disabled={saving}
                      />

                      <FloatingField
                        label="Course"
                        type="select"
                        value={form.courseID}
                        onChange={handleCourseChange}
                        options={courses}
                        required
                        disabled={
                          !form.schoolID ||
                          loadingOptions ||
                          saving
                        }
                      />

                      <FloatingField
                        label="Existing class"
                        type="select"
                        value={form.classID}
                        onChange={(value) =>
                          updateForm("classID", value)
                        }
                        options={classes}
                        required
                        disabled={
                          !form.courseID ||
                          loadingOptions ||
                          saving
                        }
                      />

                    </div>

                    {!form.schoolID && (
                      <p className="academic-field-hint">
                        Select a school to load its courses.
                      </p>
                    )}

                    {form.courseID &&
                      classes.length === 0 &&
                      !loadingOptions && (
                        <div className="academic-alert error-alert">
                          No class is available for this course.
                          Create a class in Academic Management first.
                        </div>
                      )}

                    <div className="academic-form-note">
                      The student registration number is generated
                      automatically. The enrolment year is taken
                      from the selected class.
                    </div>

                  </section>
                )}

                {/* LECTURER INFORMATION */}

                {!isEditing && isLecturer && (
                  <section className="academic-form-section">

                    <div className="academic-form-section-heading">
                      <h3>Lecturer information</h3>

                      <p>
                        Provide the lecturer ID and select their
                        primary school.
                      </p>
                    </div>

                    <div className="academic-fields-grid">

                      <FloatingField
                        label="Lecturer ID (e.g. LCCI/00086)"
                        value={form.userID}
                        onChange={(value) =>
                          updateForm("userID", value)
                        }
                        required
                        disabled={saving}
                      />

                      <FloatingField
                        label="Primary School"
                        type="select"
                        value={form.schoolID}
                        onChange={handleSchoolChange}
                        options={schools}
                        required
                        disabled={saving}
                      />

                    </div>

                    <div className="academic-form-note">
                      The lecturer will be registered under the
                      selected school's ownership.
                    </div>

                  </section>
                )}

                {/* ADMINISTRATOR INFORMATION */}

                {!isEditing && isAdmin && (
                  <section className="academic-form-section">

                    <div className="academic-form-section-heading">
                      <h3>Administrator information</h3>

                      <p>
                        Provide the administrator's account ID.
                      </p>
                    </div>

                    <div className="academic-fields-grid">

                      <FloatingField
                        label="Administrator ID (e.g. ACCI/00045)"
                        value={form.userID}
                        onChange={(value) =>
                          updateForm("userID", value)
                        }
                        required
                        disabled={saving}
                      />

                    </div>

                  </section>
                )}

                {/* PASSWORD */}

                {!isEditing && (
                  <section className="academic-form-section">

                    <div className="academic-form-section-heading">
                      <h3>Account security</h3>

                      <p>
                        Set the initial password for this account.
                      </p>
                    </div>

                    <div className="academic-fields-grid">

                      <FloatingField
                        label="Password"
                        type={
                          showPassword ? "text" : "password"
                        }
                        value={form.password}
                        onChange={(value) =>
                          updateForm("password", value)
                        }
                        required
                        minLength={8}
                        disabled={saving}
                        autoComplete="new-password"
                        rightElement={
                          <button
                            type="button"
                            onClick={() =>
                              setShowPassword((value) => !value)
                            }
                            aria-label={
                              showPassword
                                ? "Hide password"
                                : "Show password"
                            }
                          >
                            {showPassword ? (
                              <EyeOff size={17} />
                            ) : (
                              <Eye size={17} />
                            )}
                          </button>
                        }
                      />

                      <FloatingField
                        label="Confirm password"
                        type="password"
                        value={form.confirmPassword}
                        onChange={(value) =>
                          updateForm(
                            "confirmPassword",
                            value
                          )
                        }
                        required
                        disabled={saving}
                        autoComplete="new-password"
                      />

                    </div>
                  </section>
                )}

                {/* SINGLE FORM ACTIONS */}

                <div className="academic-form-actions">

                  <button
                    type="button"
                    className="academic-secondary-button"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="academic-primary-button"
                    disabled={saving || loadingOptions}
                  >
                    {saving ? (
                      <RefreshCw
                        size={16}
                        className="people-spin"
                      />
                    ) : (
                      <Save size={16} />
                    )}

                    {saving
                      ? "Saving..."
                      : isEditing
                        ? "Save changes"
                        : "Register account"}
                  </button>

                </div>

              </form>

            ) : (

              /* ========================================
                 BULK REGISTRATION
              ======================================== */

              <form onSubmit={handleBulkSubmit}>

                {/* CSV IMPORT */}

                <section className="academic-form-section">

                  <div className="academic-form-section-heading">
                    <h3>Import from CSV</h3>

                    <p>
                      Download the template, fill it in and
                      upload the completed file.
                    </p>
                  </div>

                  <div className="people-csv-panel">

                    <div className="people-csv-description">

                      <FileSpreadsheet size={27} />

                      <div>
                        <strong>
                          Upload a CSV spreadsheet
                        </strong>

                        <p>
                          A maximum of 100 accounts can be
                          registered in one batch.
                        </p>
                      </div>

                    </div>

                    <div className="people-csv-actions">

                      <button
                        type="button"
                        className="academic-secondary-button"
                        onClick={downloadTemplate}
                        disabled={saving || importing}
                      >
                        <Download size={15} />
                        Download template
                      </button>

                      <button
                        type="button"
                        className="academic-primary-button"
                        onClick={() =>
                          fileInputRef.current?.click()
                        }
                        disabled={saving || importing}
                      >
                        <Upload size={15} />

                        {importing
                          ? "Importing..."
                          : "Choose CSV"}
                      </button>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,text/csv"
                        hidden
                        onChange={handleCSVImport}
                      />

                    </div>
                  </div>

                  {importNotice && (
                    <div className="academic-alert success-alert">
                      <FileSpreadsheet size={16} />
                      {importNotice}
                    </div>
                  )}

                </section>

                {/* BULK ACADEMIC PLACEMENT */}

                {(isStudent || isLecturer) && (
                  <section className="academic-form-section">

                    <div className="academic-form-section-heading">

                      <h3>
                        {isStudent
                          ? "Student placement"
                          : "Lecturer primary school"}
                      </h3>

                      <p>
                        {isStudent
                          ? "These academic details will apply to every student in this batch."
                          : "Select the primary school that will own every lecturer in this batch."}
                      </p>

                    </div>

                    <div className="academic-fields-grid">

                      {/* STUDENT PLACEMENT */}

                      {isStudent && (
                        <>

                          <FloatingField
                            label="School"
                            type="select"
                            value={form.schoolID}
                            onChange={handleSchoolChange}
                            options={schools}
                            required
                            disabled={saving}
                          />

                          <FloatingField
                            label="Course"
                            type="select"
                            value={form.courseID}
                            onChange={handleCourseChange}
                            options={courses}
                            required
                            disabled={
                              !form.schoolID ||
                              loadingOptions ||
                              saving
                            }
                          />

                          <FloatingField
                            label="Existing class"
                            type="select"
                            value={form.classID}
                            onChange={(value) =>
                              updateForm("classID", value)
                            }
                            options={classes}
                            required
                            disabled={
                              !form.courseID ||
                              loadingOptions ||
                              saving
                            }
                          />

                        </>
                      )}

                      {/* LECTURER SCHOOL */}

                      {isLecturer && (
                        <FloatingField
                          label="Primary School"
                          type="select"
                          value={form.schoolID}
                          onChange={handleSchoolChange}
                          options={schools}
                          required
                          disabled={saving}
                        />
                      )}

                    </div>

                    {isLecturer && (
                      <div className="academic-form-note">
                        All lecturers in this batch will be
                        assigned to the selected primary school.
                      </div>
                    )}

                  </section>
                )}

                {/* BULK PEOPLE */}

                <section className="academic-form-section">

                  <div className="academic-form-section-heading">

                    <h3>People in this batch</h3>

                    <p>
                      Add records manually or review records
                      imported from CSV.
                    </p>

                  </div>

                  <div className="people-bulk-toolbar">

                    <span>
                      {bulkRows.length} row(s)
                    </span>

                    <button
                      type="button"
                      className="academic-secondary-button"
                      onClick={addBulkRow}
                      disabled={
                        saving ||
                        bulkRows.length >= MAX_BULK_ROWS
                      }
                    >
                      <Plus size={15} />
                      Add person
                    </button>

                  </div>

                  <div className="people-bulk-records">

                    {bulkRows.map((row, index) => (

                      <div
                        className="people-bulk-record"
                        key={index}
                      >

                        <div className="people-bulk-record-heading">

                          <strong>
                            Person {index + 1}
                          </strong>

                          <button
                            type="button"
                            onClick={() => removeBulkRow(index)}
                            disabled={saving}
                            aria-label={
                              `Remove person ${index + 1}`
                            }
                          >
                            <Trash2 size={15} />
                          </button>

                        </div>

                        <div className="academic-fields-grid">

                          <FloatingField
                            label="First name"
                            value={row.fname}
                            onChange={(value) =>
                              updateBulkRow(
                                index,
                                "fname",
                                value
                              )
                            }
                            required
                            disabled={saving}
                          />

                          <FloatingField
                            label="Surname"
                            value={row.sname}
                            onChange={(value) =>
                              updateBulkRow(
                                index,
                                "sname",
                                value
                              )
                            }
                            required
                            disabled={saving}
                          />

                          <FloatingField
                            label="Email address"
                            type="email"
                            value={row.email}
                            onChange={(value) =>
                              updateBulkRow(
                                index,
                                "email",
                                value
                              )
                            }
                            required
                            disabled={saving}
                          />

                          <FloatingField
                            label="Mobile number (optional)"
                            value={row.mobile}
                            onChange={(value) =>
                              updateBulkRow(
                                index,
                                "mobile",
                                value
                              )
                            }
                            disabled={saving}
                          />

                          {(isLecturer || isAdmin) && (
                            <FloatingField
                              label={
                                isLecturer
                                  ? "Lecturer ID (e.g. LCCI/00086)"
                                  : "Administrator ID (e.g. ACCI/00045)"
                              }
                              value={row.userID}
                              onChange={(value) =>
                                updateBulkRow(
                                  index,
                                  "userID",
                                  value
                                )
                              }
                              required
                              disabled={saving}
                            />
                          )}

                        </div>
                      </div>

                    ))}

                  </div>

                </section>

                {/* SHARED PASSWORD */}

                <section className="academic-form-section">

                  <div className="academic-form-section-heading">

                    <h3>Shared account password</h3>

                    <p>
                      Every account in this batch will receive
                      this initial password.
                    </p>

                  </div>

                  <div className="academic-fields-grid">

                    <FloatingField
                      label="Initial password"
                      type="password"
                      value={password}
                      onChange={setPassword}
                      required
                      minLength={8}
                      disabled={saving}
                    />

                    <FloatingField
                      label="Confirm initial password"
                      type="password"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      required
                      disabled={saving}
                    />

                  </div>

                </section>

                {/* BULK ACTIONS */}

                <div className="academic-form-actions">

                  <button
                    type="button"
                    className="academic-secondary-button"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="academic-primary-button"
                    disabled={
                      saving ||
                      importing ||
                      loadingOptions
                    }
                  >
                    {saving ? (
                      <RefreshCw
                        size={16}
                        className="people-spin"
                      />
                    ) : (
                      <Users size={16} />
                    )}

                    {saving
                      ? "Registering..."
                      : `Register ${populatedRows} people`}
                  </button>

                </div>

              </form>
            )}

          </div>
        </section>
      )}

    </div>
  );
}

export default PeopleManager;
