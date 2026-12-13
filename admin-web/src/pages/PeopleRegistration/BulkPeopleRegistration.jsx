import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Trash2,
  RefreshCw,
  Layers3,
  Upload,
  Download,
  FileSpreadsheet,
  X,
} from "lucide-react";

import api from "../../services/api";
import FloatingField from "../../components/FloatingField/FloatingField";
import { peopleConfig } from "../../config/peopleConfig";

import "./BulkPeopleRegistration.css";

const emptyPerson = () => ({
  fname: "",
  sname: "",
  email: "",
  mobile: "",
  userID: "",
});

const parseCSV = (text) => {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const nextCharacter = text[index + 1];

    if (character === '"' && quoted && nextCharacter === '"') {
      value += '"';
      index += 1;
      continue;
    }

    if (character === '"') {
      quoted = !quoted;
      continue;
    }

    if (character === "," && !quoted) {
      row.push(value.trim());
      value = "";
      continue;
    }

    if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && nextCharacter === "\n") {
        index += 1;
      }

      row.push(value.trim());

      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
      continue;
    }

    value += character;
  }

  row.push(value.trim());

  if (row.some((cell) => cell !== "")) {
    rows.push(row);
  }

  return rows;
};

const normalizeHeader = (value) =>
  String(value || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

function BulkPeopleRegistration({ role, onCancel, onComplete }) {
  const isStudent = role === "student";
  const isLecturer = role === "lecturer";
  const isAdmin = role === "admin";

  const details = peopleConfig.roles[role];
  const fileInputRef = useRef(null);

  const [rows, setRows] = useState([emptyPerson()]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);

  const [departmentID, setDepartmentID] = useState("");
  const [courseID, setCourseID] = useState("");
  const [classID, setClassID] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [importNotice, setImportNotice] = useState("");

  const updateRow = (index, key, value) => {
    setRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              [key]: key === "userID" ? value.toUpperCase() : value,
            }
          : row
      )
    );
  };

  const loadDepartments = async () => {
    try {
      setLoadingOptions(true);
      setError("");

      const response = await api.get(
        peopleConfig.options.departments
      );

      setDepartments(
        (response.data.data || []).map((item) => ({
          value: item.departmentID,
          label: `${item.departmentName} (${item.departmentID})`,
        }))
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load departments."
      );
    } finally {
      setLoadingOptions(false);
    }
  };
  useEffect(() => {
    if (isStudent || isLecturer) {
      loadDepartments();
    }
  }, [role]);

  const handleDepartmentChange = async (value) => {
    setDepartmentID(value);
    setCourseID("");
    setClassID("");
    setCourses([]);
    setClasses([]);

    if (!isStudent || !value) return;

    try {
      setLoadingOptions(true);
      setError("");

      const response = await api.get(
        peopleConfig.options.courses,
        { params: { departmentID: value } }
      );

      setCourses(
        (response.data.data || []).map((item) => ({
          value: item.courseID,
          label: `${item.courseName} (${item.courseID})`,
        }))
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load courses."
      );
    } finally {
      setLoadingOptions(false);
    }
  };

  const handleCourseChange = async (value) => {
    setCourseID(value);
    setClassID("");
    setClasses([]);

    if (!value) return;

    try {
      setLoadingOptions(true);
      setError("");

      const response = await api.get(
        peopleConfig.options.classes,
        { params: { courseID: value } }
      );

      setClasses(
        (response.data.data || []).map((item) => ({
          value: item.classID,
          label: `${item.classID} — Enrolled ${item.enrolmentYear}${
            item.academicYear ? ` (${item.academicYear})` : ""
          }`,
        }))
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load classes."
      );
    } finally {
      setLoadingOptions(false);
    }
  };

  const downloadTemplate = () => {
    const headers = isStudent
      ? ["fname", "sname", "email", "mobile"]
      : ["fname", "sname", "email", "mobile", "userID"];

    const example = isStudent
      ? ["Mary", "Wanjiku", "mary@example.com", "0712345678"]
      : isLecturer
        ? ["John", "Kamau", "john@example.com", "0712345678", "LCCI/00086"]
        : ["Jane", "Achieng", "jane@example.com", "0712345678", "ACCI/00045"];

    const csv = [
      headers.join(","),
      example.map((cell) => `"${cell}"`).join(","),
    ].join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${role}-registration-template.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const importCSV = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setImportNotice("");

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please select a CSV file.");
      event.target.value = "";
      return;
    }

    try {
      setImporting(true);

      const text = await file.text();
      const parsed = parseCSV(text);

      if (parsed.length < 2) {
        throw new Error("The CSV file must contain a header and at least one record.");
      }

      const headers = parsed[0].map(normalizeHeader);
      const requiredHeaders = ["fname", "sname", "email"];

      if (isLecturer || isAdmin) {
        requiredHeaders.push("userid");
      }

      const missingHeaders = requiredHeaders.filter(
        (header) => !headers.includes(header)
      );

      if (missingHeaders.length > 0) {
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

      if (importedRows.length > 100) {
        throw new Error("A maximum of 100 accounts can be imported in one batch.");
      }

      if (importedRows.some((row) =>
        !row.fname && !row.sname && !row.email && !row.userID
      )) {
        throw new Error("The CSV contains an empty record. Remove blank rows and import again.");
      }

      setRows(importedRows);
      setImportNotice(
        `${importedRows.length} record(s) imported. Review the preview below before registering.`
      );
    } catch (err) {
      setError(err.message || "Unable to read this CSV file.");
    } finally {
      setImporting(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const validate = () => {
    if (rows.length === 0) {
      return "Add or import at least one person.";
    }

    if (rows.length > 100) {
      return "A maximum of 100 people can be registered per batch.";
    }

    if (password.length < 8) {
      return "The shared initial password must contain at least 8 characters.";
    }

    if (password !== confirmPassword) {
      return "The passwords do not match.";
    }

    if (isStudent) {
      if (!departmentID) return "Select a department.";
      if (!courseID) return "Select a course.";
      if (!classID) return "Select an existing class.";

      if (classes.length === 0) {
        return "No class is available for this course. Create a class in Academic Management first.";
      }
    }

    if (isLecturer && !departmentID) {
      return "Select a department for these lecturers.";
    }

    const emails = [];
    const manualIDs = [];

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const rowNumber = index + 1;

      if (!row.fname.trim() || !row.sname.trim()) {
        return `Record ${rowNumber}: Enter the first name and surname.`;
      }

      if (
        row.fname.trim().length > 15 ||
        row.sname.trim().length > 15
      ) {
        return `Record ${rowNumber}: Names must not exceed 15 characters.`;
      }

      const email = row.email.trim().toLowerCase();

      if (
        !email ||
        email.length > 30 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        return `Record ${rowNumber}: Enter a valid email address of at most 30 characters.`;
      }

      if (row.mobile.trim().length > 15) {
        return `Record ${rowNumber}: Mobile number must not exceed 15 characters.`;
      }

      emails.push(email);

      if (isLecturer) {
        const userID = row.userID.trim().toUpperCase();

        if (!/^L[A-Z]{3}\/\d{5}$/.test(userID)) {
          return `Record ${rowNumber}: Lecturer ID must use the format LCCI/00086.`;
        }

        manualIDs.push(userID);
      }

      if (isAdmin) {
        const userID = row.userID.trim().toUpperCase();

        if (!/^A[A-Z]{3}\/\d{5}$/.test(userID)) {
          return `Record ${rowNumber}: Administrator ID must use the format ACCI/00045.`;
        }

        manualIDs.push(userID);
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const validationError = validate();

    if (validationError) {
      setError(validationError);
      return;
    }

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
            ? { userID: row.userID.trim().toUpperCase() }
            : {}),
        })),
      };

      if (isStudent) {
        payload.departmentID = departmentID;
        payload.courseID = courseID;
        payload.classID = classID;
      }

      if (isLecturer) {
        payload.departmentID = departmentID;
      }

      const response = await api.post(
        peopleConfig.bulkEndpoint,
        payload
      );

      onComplete(response.data);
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

  const updateRowCount = (nextRows) => {
    if (nextRows.length <= 100) {
      setRows(nextRows);
      setImportNotice("");
    }
  };

  return (
    <section className="people-form-card bulk-people-card">
      <div className="people-form-header">
        <button
          type="button"
          className="people-back-button"
          onClick={onCancel}
          disabled={saving}
        >
          <ArrowLeft size={17} />
          Back to {details.title}
        </button>

        <div>
          <span className="people-eyebrow">PEOPLE MANAGEMENT</span>
          <h2>{details.bulkLabel}</h2>
          <p>
            Add records manually or import them from a CSV spreadsheet.
          </p>
        </div>
      </div>

      {error && (
        <div className="people-alert people-error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {importNotice && (
        <div className="people-alert people-success">
          <FileSpreadsheet size={17} />
          <span>{importNotice}</span>
          <button type="button" onClick={() => setImportNotice("")}>
            ×
          </button>
        </div>
      )}

      <div className="people-form-section">
        <h3>Import from CSV</h3>

        <div className="bulk-import-panel">
          <div className="bulk-import-description">
            <FileSpreadsheet size={25} />
            <div>
              <strong>Upload a CSV spreadsheet</strong>
              <p>
                Use the template to make sure your column names and
                information are formatted correctly.
              </p>
            </div>
          </div>

          <div className="bulk-import-actions">
            <button
              type="button"
              className="people-secondary-button"
              onClick={downloadTemplate}
              disabled={saving || importing}
            >
              <Download size={15} />
              Download template
            </button>

            <button
              type="button"
              className="people-primary-button"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving || importing}
            >
              {importing ? (
                <RefreshCw size={15} className="people-spin" />
              ) : (
                <Upload size={15} />
              )}
              {importing ? "Importing..." : "Choose CSV file"}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="bulk-hidden-file-input"
              onChange={importCSV}
            />
          </div>
        </div>

        <div className="people-form-note">
          Required columns: <strong>fname, sname, email</strong>.
          Lecturers and administrators also need <strong>userID</strong>.
          Students receive automatically generated registration numbers.
        </div>
      </div>

      {(isStudent || isLecturer) && (
        <div className="people-form-section">
          <h3>
            {isStudent ? "Student academic placement" : "Lecturer department"}
          </h3>

          <div className="people-fields-grid">
            <FloatingField
              label="Department"
              type="select"
              value={departmentID}
              onChange={handleDepartmentChange}
              options={departments}
              required
              disabled={loadingOptions}
            />

            {isStudent && (
              <>
                <FloatingField
                  label="Course"
                  type="select"
                  value={courseID}
                  onChange={handleCourseChange}
                  options={courses}
                  required
                  disabled={!departmentID || loadingOptions}
                />

                <FloatingField
                  label="Existing class"
                  type="select"
                  value={classID}
                  onChange={setClassID}
                  options={classes}
                  required
                  disabled={!courseID || loadingOptions}
                />
              </>
            )}
          </div>

          {isStudent && (
            <div className="people-form-note">
              Every student in this batch will be assigned to the selected
              course and existing class. Registration numbers are generated
              individually using the class enrolment year.
            </div>
          )}

          {isStudent && courseID && classes.length === 0 && !loadingOptions && (
            <div className="people-no-classes">
              No class is available for this course. Create a class in
              Academic Management first.
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="people-form-section">
          <div className="bulk-section-heading">
            <div>
              <h3>People in this batch</h3>
              <p>
                Review each imported record or enter people manually.
              </p>
            </div>

            <span className="bulk-count">{rows.length} / 100</span>
          </div>

          <div className="bulk-people-rows">
            {rows.map((row, index) => (
              <div className="bulk-person-row" key={index}>
                <div className="bulk-person-row-heading">
                  <strong>Person {index + 1}</strong>

                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="bulk-remove-button"
                      onClick={() =>
                        updateRowCount(
                          rows.filter((_, rowIndex) => rowIndex !== index)
                        )
                      }
                      disabled={saving}
                    >
                      <Trash2 size={14} />
                      Remove
                    </button>
                  )}
                </div>

                <div className="people-fields-grid">
                  <FloatingField
                    label="First name"
                    value={row.fname}
                    onChange={(value) => updateRow(index, "fname", value)}
                    required
                  />

                  <FloatingField
                    label="Surname"
                    value={row.sname}
                    onChange={(value) => updateRow(index, "sname", value)}
                    required
                  />

                  <FloatingField
                    label="Email address"
                    type="email"
                    value={row.email}
                    onChange={(value) => updateRow(index, "email", value)}
                    required
                  />

                  <FloatingField
                    label="Mobile number (optional)"
                    value={row.mobile}
                    onChange={(value) => updateRow(index, "mobile", value)}
                  />

                  {(isLecturer || isAdmin) && (
                    <FloatingField
                      label={
                        isLecturer
                          ? "Lecturer ID (e.g. LCCI/00086)"
                          : "Administrator ID (e.g. ACCI/00045)"
                      }
                      value={row.userID}
                      onChange={(value) => updateRow(index, "userID", value)}
                      required
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="bulk-add-row-button"
            onClick={() => updateRowCount([...rows, emptyPerson()])}
            disabled={saving || rows.length >= 100}
          >
            <Plus size={16} />
            Add another person
          </button>
        </div>

        <div className="people-form-section">
          <h3>Shared initial password</h3>

          <div className="people-fields-grid">
            <FloatingField
              label="Initial password"
              type="password"
              value={password}
              onChange={setPassword}
              required
              minLength={8}
            />

            <FloatingField
              label="Confirm initial password"
              type="password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              required
              minLength={8}
            />
          </div>

          <div className="people-form-note">
            All accounts in this batch will receive this initial password.
            Share it securely with the respective account holders.
          </div>
        </div>

        {loadingOptions && (
          <div className="people-options-loading">
            <RefreshCw size={15} className="people-spin" />
            Loading academic options...
          </div>
        )}

        <div className="people-form-actions">
          <button
            type="button"
            className="people-secondary-button"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="people-primary-button"
            disabled={saving || loadingOptions || importing}
          >
            {saving ? (
              <>
                <RefreshCw size={16} className="people-spin" />
                Registering...
              </>
            ) : (
              <>
                <Layers3 size={16} />
                Register {rows.length} accounts
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}

export default BulkPeopleRegistration;
