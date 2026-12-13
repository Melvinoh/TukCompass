import { useCallback, useEffect, useState } from "react";
import {
  UserPlus,
  Users,
  GraduationCap,
  ShieldCheck,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
  ArrowLeft,
  Save,
  Upload,
} from "lucide-react";

import api from "../../services/api";
import FloatingField from "../../components/FloatingField/FloatingField";
import PeopleTable from "./PeopleTable";
import BulkPeopleRegistration from "./BulkPeopleRegistration";
import { peopleConfig } from "../../config/peopleConfig";

import "./PeopleRegistration.css";

const emptyForm = (role) => ({
  fname: "",
  sname: "",
  email: "",
  password: "",
  confirmPassword: "",
  userID: "",
  departmentID: "",
  courseID: "",
  classID: "",
  mobile: "",
  role,
});

const roleIcons = {
  student: GraduationCap,
  lecturer: Users,
  admin: ShieldCheck,
};

function PeopleRegistration({ role = "student" }) {
  const details = peopleConfig.roles[role] || peopleConfig.roles.student;
  const PageIcon = roleIcons[role] || Users;

  const isStudent = role === "student";
  const isLecturer = role === "lecturer";
  const isAdmin = role === "admin";

  const [records, setRecords] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [schools, setSchools] = useState([]);

  const [form, setForm] = useState(() => emptyForm(role));
  const [editingID, setEditingID] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: peopleConfig.pageSize,
    total: 0,
    totalPages: 0,
  });

  const [selectedSchool, setSelectedSchool] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createdAccount, setCreatedAccount] = useState(null);

  const isEditing = editingID !== null;

  const loadPeople = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = {
        role,
        search: search.trim() || undefined,
        page,
        limit: peopleConfig.pageSize,
      };

      if (isStudent && selectedSchool) {
        params.schoolID = selectedSchool;
      }

      if (isStudent && selectedCourse) {
        params.courseID = selectedCourse;
      }

      const response = await api.get(peopleConfig.endpoint, {
        params,
      });

      setRecords(response.data.data || []);

      setPagination(
        response.data.pagination || {
          page,
          limit: peopleConfig.pageSize,
          total: 0,
          totalPages: 0,
        }
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load accounts."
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

  const loadDepartments = useCallback(async () => {
    try {
      setLoadingOptions(true);

      const response = await api.get(
        peopleConfig.options.departments
      );

      setDepartments(
        (response.data.data || []).map((item) => ({
          value: item.departmentID,
          label: item.departmentName,
        }))
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load departments."
      );
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  const loadSchools = useCallback(async () => {
    try {
      setLoadingOptions(true);

      const response = await api.get(
        peopleConfig.options.schools
      );

      setSchools(
        (response.data.data || []).map((item) => ({
          value: item.schoolID,
          label: item.schoolName,
        }))
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load schools."
      );
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  const loadCourses = useCallback(async (departmentID) => {
    if (!departmentID) {
      setCourses([]);
      return;
    }

    try {
      setLoadingOptions(true);
      setError("");

      const response = await api.get(
        peopleConfig.options.courses,
        { params: { departmentID } }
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
      setCourses([]);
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
      setError("");

      const response = await api.get(
        peopleConfig.options.classes,
        { params: { courseID } }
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
        err.response?.data?.message ||
          "Unable to load classes for this course."
      );
      setClasses([]);
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  const loadSchoolCourses = useCallback(async (schoolID) => {
    if (!schoolID) {
      setCourses([]);
      return;
    }

    try {
      setLoadingOptions(true);
      setError("");

      const departmentResponse = await api.get(
        peopleConfig.options.departments
      );

      const schoolDepartments = (
        departmentResponse.data.data || []
      ).filter(
        (department) =>
          String(department.schoolID) === String(schoolID)
      );

      const courseResponses = await Promise.all(
        schoolDepartments.map((department) =>
          api.get(peopleConfig.options.courses, {
            params: {
              departmentID: department.departmentID,
            },
          })
        )
      );

      const courseMap = new Map();

      courseResponses.forEach((response) => {
        (response.data.data || []).forEach((course) => {
          courseMap.set(course.courseID, {
            value: course.courseID,
            label: course.courseName,
          });
        });
      });

      setCourses(
        Array.from(courseMap.values()).sort((a, b) =>
          a.label.localeCompare(b.label)
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load courses for this school."
      );
      setCourses([]);
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    loadPeople();
  }, [loadPeople]);

  useEffect(() => {
    setForm(emptyForm(role));
    setFormOpen(false);
    setBulkOpen(false);
    setEditingID(null);

    setDepartments([]);
    setCourses([]);
    setClasses([]);
    setSchools([]);

    setSearch("");
    setPage(1);
    setSelectedSchool("");
    setSelectedCourse("");

    setCreatedAccount(null);
    setError("");
    setNotice("");

    if (role === "student") {
      loadSchools();
    }

    if (role === "student" || role === "lecturer") {
      loadDepartments();
    }
  }, [role, loadDepartments, loadSchools]);

  const updateField = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: key === "userID" ? value.toUpperCase() : value,
    }));
  };

  const openCreateForm = () => {
    setEditingID(null);
    setForm(emptyForm(role));
    setCourses([]);
    setClasses([]);
    setCreatedAccount(null);
    setError("");
    setNotice("");
    setShowPassword(false);
    setBulkOpen(false);
    setFormOpen(true);
  };

  const openBulkForm = () => {
    setFormOpen(false);
    setEditingID(null);
    setBulkOpen(true);
    setError("");
    setNotice("");
    setCreatedAccount(null);
  };

  const closeForm = () => {
    setFormOpen(false);
    setBulkOpen(false);
    setEditingID(null);
    setForm(emptyForm(role));
    setCourses([]);
    setClasses([]);
    setError("");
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

    setCreatedAccount(null);
    setError("");
    setNotice("");
    setBulkOpen(false);
    setFormOpen(true);
  };

  const validateForm = () => {
    if (!form.fname.trim() || !form.sname.trim()) {
      return "Enter the first name and surname.";
    }

    if (form.fname.trim().length > 15 || form.sname.trim().length > 15) {
      return "Names must not exceed 15 characters.";
    }

    if (!form.email.trim()) {
      return "Email address is required.";
    }

    if (
      form.email.trim().length > 30 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      return "Enter a valid email address of at most 30 characters.";
    }

    if (form.mobile.trim().length > 15) {
      return "Mobile number must not exceed 15 characters.";
    }

    if (!isEditing) {
      if (form.password.length < 8) {
        return "Password must contain at least 8 characters.";
      }

      if (form.password !== form.confirmPassword) {
        return "The passwords do not match.";
      }
    }

    if (!isEditing && isStudent) {
      if (!form.departmentID) return "Select a department.";
      if (!form.courseID) return "Select a course.";
      if (!form.classID) return "Select an existing class.";

      if (classes.length === 0) {
        return "No class is available for this course. Create a class in Academic Management first.";
      }
    }

    if (!isEditing && isLecturer) {
      if (!/^L[A-Z]{3}\/\d{5}$/.test(form.userID.trim())) {
        return "Lecturer ID must follow this format: LCCI/00086.";
      }

      if (!form.departmentID) {
        return "Select the lecturer's department.";
      }
    }

    if (!isEditing && isAdmin) {
      if (!/^A[A-Z]{3}\/\d{5}$/.test(form.userID.trim())) {
        return "Administrator ID must follow this format: ACCI/00045.";
      }
    }

    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setNotice("");
    setCreatedAccount(null);

    const validationMessage = validateForm();

    if (validationMessage) {
      setError(validationMessage);
      return;
    }

    try {
      setSaving(true);

      if (isEditing) {
        const payload = {
          fname: form.fname.trim(),
          sname: form.sname.trim(),
          email: form.email.trim(),
          mobile: form.mobile.trim(),
        };

        const response = await api.put(
          `${peopleConfig.endpoint}/${encodeURIComponent(editingID)}`,
          payload
        );

        setNotice(
          response.data.message || "Account updated successfully."
        );
      } else {
        const payload = {
          fname: form.fname.trim(),
          sname: form.sname.trim(),
          email: form.email.trim(),
          password: form.password,
          role,
        };

        if (isStudent) {
          payload.departmentID = form.departmentID;
          payload.courseID = form.courseID;
          payload.classID = form.classID;
        }

        if (isLecturer) {
          payload.userID = form.userID.trim().toUpperCase();
          payload.departmentID = form.departmentID;
        }

        if (isAdmin) {
          payload.userID = form.userID.trim().toUpperCase();
        }

        const response = await api.post(
          peopleConfig.createEndpoint,
          payload
        );

        setCreatedAccount(response.data.user || null);
        setNotice(
          response.data.message || "Account created successfully."
        );
      }

      setForm(emptyForm(role));
      setEditingID(null);
      setCourses([]);
      setClasses([]);
      setFormOpen(false);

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

  const handleDeactivate = async (record) => {
    const nextStatus =
      record.status === "active" ? "inactive" : "active";

    const action =
      nextStatus === "inactive" ? "deactivate" : "reactivate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} ${record.fname} ${record.sname} (${record.userID})?`
      )
    ) {
      return;
    }

    try {
      setError("");
      setNotice("");

      if (nextStatus === "inactive") {
        const response = await api.delete(
          `${peopleConfig.endpoint}/${encodeURIComponent(record.userID)}`
        );

        setNotice(
          response.data.message || "Account deactivated successfully."
        );
      } else {
        const response = await api.patch(
          `${peopleConfig.endpoint}/${encodeURIComponent(record.userID)}/status`,
          { status: "active" }
        );

        setNotice(
          response.data.message || "Account reactivated successfully."
        );
      }

      await loadPeople();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to change account status."
      );
    }
  };

  const handleDepartmentChange = async (departmentID) => {
    setForm((previous) => ({
      ...previous,
      departmentID,
      courseID: "",
      classID: "",
    }));

    setCourses([]);
    setClasses([]);

    if (isStudent && departmentID) {
      await loadCourses(departmentID);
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

  const handleSchoolFilterChange = async (schoolID) => {
    setSelectedSchool(schoolID);
    setSelectedCourse("");
    setPage(1);
    setCourses([]);

    if (schoolID) {
      await loadSchoolCourses(schoolID);
    }
  };

  const handleCourseFilterChange = (courseID) => {
    setSelectedCourse(courseID);
    setPage(1);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleBulkComplete = async (result) => {
    setBulkOpen(false);
    setNotice(
      result.message || "Bulk registration completed successfully."
    );
    setCreatedAccount(null);
    setPage(1);
    await loadPeople();
  };

  return (
    <div className="people-management">
      <section className="people-page-heading">
        <div>
          <span className="people-eyebrow">PEOPLE MANAGEMENT</span>
          <h1>{details.title}</h1>
          <p>{details.description}</p>
        </div>

        <div className="people-heading-icon">
          <PageIcon size={25} />
        </div>
      </section>

      {error && (
        <div className="people-alert people-error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {notice && (
        <div className="people-alert people-success">
          <CheckCircle2 size={17} />

          <div>
            <strong>{notice}</strong>

            {createdAccount && (
              <div className="people-created-id">
                Account ID: <strong>{createdAccount.userID}</strong>
              </div>
            )}
          </div>

          <button type="button" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}

      {bulkOpen ? (
        <BulkPeopleRegistration
          role={role}
          onCancel={closeForm}
          onComplete={handleBulkComplete}
        />
      ) : !formOpen ? (
        <>
          <div className="people-page-actions">
            <div className="people-record-count">
              <strong>{pagination.total}</strong>
              <span>Total matching accounts</span>
            </div>

            <div className="people-registration-buttons">
              <button
                type="button"
                className="people-secondary-button"
                onClick={openBulkForm}
              >
                <Upload size={16} />
                Bulk register
              </button>

              <button
                type="button"
                className="people-primary-button"
                onClick={openCreateForm}
              >
                <UserPlus size={17} />
                {details.createLabel}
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
            courses={courses}
            selectedCourse={selectedCourse}
            onCourseChange={handleCourseFilterChange}
            pagination={pagination}
            onPageChange={setPage}
          />
        </>
      ) : (
        <section className="people-form-card">
          <div className="people-form-header">
            <button
              type="button"
              className="people-back-button"
              onClick={closeForm}
            >
              <ArrowLeft size={17} />
              Back to {details.title}
            </button>

            <div>
              <span className="people-eyebrow">PEOPLE MANAGEMENT</span>
              <h2>{isEditing ? "Edit account" : details.createLabel}</h2>
              <p>
                {isEditing
                  ? "Update the selected account details."
                  : "Enter the account details below."}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="people-form-section">
              <h3>Personal information</h3>

              <div className="people-fields-grid">
                <FloatingField
                  label="First name"
                  value={form.fname}
                  onChange={(value) => updateField("fname", value)}
                  required
                  autoComplete="given-name"
                />

                <FloatingField
                  label="Surname"
                  value={form.sname}
                  onChange={(value) => updateField("sname", value)}
                  required
                  autoComplete="family-name"
                />

                <FloatingField
                  label="Email address"
                  type="email"
                  value={form.email}
                  onChange={(value) => updateField("email", value)}
                  required
                  autoComplete="email"
                />

                <FloatingField
                  label="Mobile number (optional)"
                  value={form.mobile}
                  onChange={(value) => updateField("mobile", value)}
                  autoComplete="tel"
                />
              </div>
            </div>

            {!isEditing && isStudent && (
              <div className="people-form-section">
                <h3>Student academic placement</h3>

                <div className="people-fields-grid">
                  <FloatingField
                    label="Department"
                    type="select"
                    value={form.departmentID}
                    onChange={handleDepartmentChange}
                    options={departments}
                    required
                  />

                  <FloatingField
                    label="Course"
                    type="select"
                    value={form.courseID}
                    onChange={handleCourseChange}
                    options={courses}
                    required
                    disabled={!form.departmentID || loadingOptions}
                  />

                  <FloatingField
                    label="Existing class"
                    type="select"
                    value={form.classID}
                    onChange={(value) => updateField("classID", value)}
                    options={classes}
                    required
                    disabled={!form.courseID || loadingOptions}
                  />
                </div>

                {!form.courseID && (
                  <p className="people-field-hint">
                    Select a department and course to load the available classes.
                  </p>
                )}

                {form.courseID && classes.length === 0 && !loadingOptions && (
                  <div className="people-no-classes">
                    No class is available for this course. Create a class in
                    Academic Management first.
                  </div>
                )}

                <div className="people-form-note">
                  The student registration number is generated automatically.
                  The enrolment year is taken from the selected class.
                </div>
              </div>
            )}

            {!isEditing && isLecturer && (
              <div className="people-form-section">
                <h3>Lecturer information</h3>

                <div className="people-fields-grid">
                  <FloatingField
                    label="Lecturer ID (e.g. LCCI/00086)"
                    value={form.userID}
                    onChange={(value) => updateField("userID", value)}
                    required
                  />

                  <FloatingField
                    label="Department"
                    type="select"
                    value={form.departmentID}
                    onChange={(value) => updateField("departmentID", value)}
                    options={departments}
                    required
                  />
                </div>
              </div>
            )}

            {!isEditing && isAdmin && (
              <div className="people-form-section">
                <h3>Administrator information</h3>

                <div className="people-fields-grid">
                  <FloatingField
                    label="Administrator ID (e.g. ACCI/00045)"
                    value={form.userID}
                    onChange={(value) => updateField("userID", value)}
                    required
                  />
                </div>
              </div>
            )}

            {!isEditing && (
              <div className="people-form-section">
                <h3>Account security</h3>

                <div className="people-fields-grid">
                  <FloatingField
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(value) => updateField("password", value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    }
                  />

                  <FloatingField
                    label="Confirm password"
                    type="password"
                    value={form.confirmPassword}
                    onChange={(value) => updateField("confirmPassword", value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}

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
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="people-primary-button"
                disabled={saving || loadingOptions}
              >
                {saving ? (
                  <>
                    <RefreshCw size={16} className="people-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    {isEditing ? <Save size={16} /> : <UserPlus size={16} />}
                    {isEditing ? "Save changes" : details.createLabel}
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

export default PeopleRegistration;
