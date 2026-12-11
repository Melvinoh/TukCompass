import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Leaf,
  UserRound,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  UserPlus,
} from "lucide-react";

import FloatingField from "../../components/FloatingField/FloatingField";
import { registerAdmin } from "../../services/authService";
import "./AdminSignup.css";

function AdminSignup() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fname: "",
    sname: "",
    email: "",
    userID: "",
    password: "",
    confirmPassword: "",
    adminInviteCode: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showInviteCode, setShowInviteCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    if (!/^A[A-Z]{3}\/\d{5}$/.test(form.userID.trim().toUpperCase())) {
      setError("Enter a valid administrator ID, for example ACCI/00045.");
      return;
    }

    if (!form.adminInviteCode.trim()) {
      setError("The administrator invitation code is required.");
      return;
    }

    try {
      setLoading(true);

      await registerAdmin(form);

      navigate("/login", {
        replace: true,
        state: {
          success: "Administrator account created successfully. You can now sign in.",
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page signup-page">
      <section className="auth-card signup-card">
        <Link to="/login" className="signup-back-link">
          <ArrowLeft size={16} />
          Back to login
        </Link>

        <div className="auth-brand">
          <div className="auth-brand-icon">
            <Leaf size={28} />
          </div>

          <div>
            <h1>TukCompass</h1>
            <span>ADMINISTRATION PORTAL</span>
          </div>
        </div>

        <div className="auth-heading">
          <span className="auth-eyebrow">ADMINISTRATOR REGISTRATION</span>
          <h2>Create your account</h2>
          <p>
            Register an authorized administrator account for TukCompass.
          </p>
        </div>

        <div className="signup-security-banner">
          <ShieldCheck size={19} />
          <span>
            Administrator registration requires a valid invitation code.
          </span>
        </div>

        {error && (
          <div className="auth-error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="signup-name-grid">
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
          </div>
        
          <FloatingField
            label="Email address"
            type="email"
            value={form.email}
            onChange={(value) => updateField("email", value)}
            required
            autoComplete="email"
          />
        
          <FloatingField
            label="Administrator ID"
            value={form.userID}
            onChange={(value) => updateField("userID", value.toUpperCase())}
            required
            autoComplete="username"
          />
        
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
                onClick={() => setShowPassword(!showPassword)}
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
        
          <FloatingField
            label="Administrator invitation code"
            type={showInviteCode ? "text" : "password"}
            value={form.adminInviteCode}
            onChange={(value) => updateField("adminInviteCode", value)}
            required
            rightElement={
              <button
                type="button"
                onClick={() => setShowInviteCode(!showInviteCode)}
                aria-label={showInviteCode ? "Hide invitation code" : "Show invitation code"}
              >
                {showInviteCode ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            }
          />
        
          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? "Creating account..." : "Create administrator account"}
            {!loading && <UserPlus size={18} />}
          </button>
        </form>

        <p className="signup-login-prompt">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>

      <footer className="auth-footer">
        © {new Date().getFullYear()} TukCompass. All rights reserved.
      </footer>
    </main>
  );
}

export default AdminSignup;
