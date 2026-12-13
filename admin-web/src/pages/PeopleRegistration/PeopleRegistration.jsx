import { useEffect, useState } from "react";
import {
  UserPlus,
  Users,
  GraduationCap,
  ShieldCheck,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";

import api from "../../services/api";
import FloatingField from "../../components/FloatingField/FloatingField";

import "./PeopleRegistration.css";

const roleDetails = {
  student: {
    title: "Student registration",
    description: "Register a student and generate their permanent registration number.",
    icon: GraduationCap,
  },
  lecturer: {
    title: "Lecturer registration",
    description: "Create a lecturer account and assign the lecturer to a department.",
    icon: Users,
  },
  admin: {
    title: "Administrator registration",
    description: "Create an administrator account using an authorized invitation code.",
    icon: ShieldCheck,
  },
};

const getLatestEnrolmentYear = () => {
  const now = new Date();
  return now.getMonth() + 1 >= 9
    ? now.getFullYear()
    : now.getFullYear() - 1;
};

const createEmptyForm = (role) => ({
  fname: "",
  sname: "",
  email: "",
  userID: "",
  password: "",
  confirmPassword: "",
  courseID: "",
  enrolmentYear: String(getLatestEnrolmentYear()),
  departmentID: "",
  adminInviteCode: "",
  role,
});

function PeopleRegistration({ role = "student" }) {
  const details = roleDetails[role] || roleDetails.student;
  const PageIcon = details.icon;

  const [form, setForm] = useState(() => createEmptyForm(role));

  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showInviteCode, setShowInviteCode] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [createdUser, setCreatedUser] = useState(null);

  useEffect(() => {
    setForm(createEmptyForm(role));
    setError("");
    setSuccess("");
    setCreatedUser(null);
  }, [role]);

  useEffect(() => {
    let cancelled = false;

    const loadOptions = async () => {
      if (role !== "student" && role !== "lecturer") {
        return;
      }

      try {
        setLoadingOptions(true);
        setError("");

        if (role === "student") {
          const response = await api.get("/registration/getCourses");

          if (!cancelled) {
            const items = response.data.courses || [];

            setCourses(
              items.map((item) => ({
                value: item.courseID,
                label: item.courseName,
              }))
            );
          }
        }

        if (role === "lecturer") {
          const response = await api.get(
            "/registration/getDepartments"
          );

          if (!cancelled) {
            const items = response.data.departments || [];

            setDepartments(
              items.map((item) => ({
                value: item.departmentID,
                label: item.departmentName,
              }))
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load the academic options."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingOptions(false);
        }
      }
    };

    loadOptions();

    return () => {
      cancelled = true;
    };
  }, [role]);

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: field === "userID"
        ? value.toUpperCase()
        : value,
    }));
  };

  const resetForm = () => {
    setForm(createEmptyForm(role));
    setError("");
    setSuccess("");
    setCreatedUser(null);
    setShowPassword(false);
    setShowInviteCode(false);
  };

  const validateForm = () => {
    if (!form.fname.trim() || !form.sname.trim()) {
      return "Enter the first name and surname.";
    }

    if (!form.email.trim()) {
      return "Email address is required.";
    }

    if (form.password.length < 8) {
      return "Password must contain at least 8 characters.";
    }

    if (form.password !== form.confirmPassword) {
      return "The passwords do not match.";
    }

    if (role === "student") {
      if (!form.courseID) {
        return "Select the student's course.";
      }

      if (!form.enrolmentYear) {
        return "Enter the enrolment year.";
      }
    }

    if (role === "lecturer") {
      if (!/^L[A-Z]{3}\/\d{5}$/.test(form.userID.trim())) {
        return "Lecturer ID must follow this format: LCCI/00086.";
      }

      if (!form.departmentID) {
        return "Select the lecturer's department.";
      }
    }

    if (role === "admin") {
      if (!/^A[A-Z]{3}\/\d{5}$/.test(form.userID.trim())) {
        return "Administrator ID must follow this format: ACCI/00045.";
      }

    }

    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setCreatedUser(null);

    const validationMessage = validateForm();

    if (validationMessage) {
      setError(validationMessage);
      return;
    }

    const payload = {
      fname: form.fname.trim(),
      sname: form.sname.trim(),
      email: form.email.trim(),
      password: form.password,
      role,
    };

    if (role === "student") {
      payload.courseID = form.courseID;
      payload.enrolmentYear = Number(form.enrolmentYear);
    }

    if (role === "lecturer") {
      payload.userID = form.userID.trim().toUpperCase();
      payload.departmentID = form.departmentID;
    }

    if (role === "admin") {
      payload.userID = form.userID.trim().toUpperCase();
    }

    try {
      setSaving(true);

      const response = await api.post(
        "/registration/admin-create",
        payload
      );

      setCreatedUser(response.data.user || null);

      setSuccess(
        response.data.message || "Registration completed successfully."
      );

      setForm(createEmptyForm(role));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Registration failed. Please check the supplied details."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="people-registration">
      <section className="people-registration-heading">
        <div>
          <span className="people-registration-eyebrow">
            PEOPLE MANAGEMENT
          </span>

          <h1>{details.title}</h1>

          <p>{details.description}</p>
        </div>

        <div className="people-registration-heading-icon">
          <PageIcon size={25} />
        </div>
      </section>

      <section className="people-registration-card">
        <div className="people-registration-card-heading">
          <div className="people-registration-card-icon">
            <UserPlus size={19} />
          </div>

          <div>
            <h2>Account information</h2>
            <p>
              Complete the required details to create the account.
            </p>
          </div>
        </div>

        {error && (
          <div className="people-registration-alert error">
            {error}
          </div>
        )}

        {success && (
          <div className="people-registration-alert success">
            <CheckCircle2 size={18} />

            <div>
              <strong>{success}</strong>

              {createdUser && (
                <div className="people-registration-result">
                  <span>Account ID:</span>
                  <strong>{createdUser.userID}</strong>
                </div>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="people-registration-section">
            <h3>Personal details</h3>

            <div className="people-registration-grid">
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
            </div>
          </div>

          {role === "student" && (
            <div className="people-registration-section">
              <h3>Academic placement</h3>

              <div className="people-registration-grid">
                <FloatingField
                  label="Course"
                  type="select"
                  value={form.courseID}
                  onChange={(value) => updateField("courseID", value)}
                  options={courses}
                  required
                />

                <FloatingField
                  label="Enrolment year"
                  type="number"
                  value={form.enrolmentYear}
                  onChange={(value) => updateField("enrolmentYear", value)}
                  required
                />
              </div>

              <div className="people-registration-note">
                The student's registration number is generated automatically
                from the faculty, school and course registration codes.
              </div>
            </div>
          )}

          {role === "lecturer" && (
            <div className="people-registration-section">
              <h3>Lecturer information</h3>

              <div className="people-registration-grid">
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

          {role === "admin" && (
            <div className="people-registration-section">
              <h3>Administrator information</h3>

              <div className="people-registration-grid">
                <FloatingField
                  label="Administrator ID (e.g. ACCI/00045)"
                  value={form.userID}
                  onChange={(value) => updateField("userID", value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="people-registration-section">
            <h3>Security</h3>

            <div className="people-registration-grid">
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
                    {showPassword
                      ? <EyeOff size={17} />
                      : <Eye size={17} />}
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

          {loadingOptions && (
            <div className="people-registration-loading">
              <RefreshCw size={15} />
              Loading academic options...
            </div>
          )}

          <div className="people-registration-actions">
            <button
              type="button"
              className="people-registration-reset"
              onClick={resetForm}
              disabled={saving}
            >
              Clear form
            </button>

            <button
              type="submit"
              className="people-registration-submit"
              disabled={saving || loadingOptions}
            >
              {saving ? (
                <>
                  <RefreshCw size={16} className="registration-spin" />
                  Registering...
                </>
              ) : (
                <>
                  <UserPlus size={17} />
                  Register {role}
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default PeopleRegistration;