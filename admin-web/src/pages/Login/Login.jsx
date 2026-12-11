import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Leaf,
  LockKeyhole,
  UserRound,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";

import { loginAdmin } from "../../services/authService";
import "./Login.css";
import FloatingField from "../../components/FloatingField/FloatingField";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [userID, setUserID] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const successMessage = location.state?.success;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!userID.trim() || !password) {
      setError("Please enter your administrator ID and password.");
      return;
    }

    try {
      setLoading(true);

      await loginAdmin(userID, password);

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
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
          <span className="auth-eyebrow">WELCOME BACK</span>
          <h2>Administrator Login</h2>
          <p>
            Sign in to manage your institution and campus activities.
          </p>
        </div>

        {successMessage && (
          <div className="auth-success">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="auth-error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
            <FloatingField
              label="Administrator ID"
              value={userID}
              onChange={(value) => setUserID(value.toUpperCase())}
              required
              autoComplete="username"
            />
          
            <FloatingField
              label="Password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={setPassword}
              required
              autoComplete="current-password"
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              }
            />
          
            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in to dashboard"}
              {!loading && <ArrowRight size={18} />}
            </button>
        </form>

        <div className="auth-divider">
          <span />
          <small>NEW ADMINISTRATOR?</small>
          <span />
        </div>

        <Link to="/admin-signup" className="auth-secondary-button">
          Create administrator account
        </Link>

        <p className="auth-security-note">
          <LockKeyhole size={14} />
          Secure administrator access
        </p>
      </section>

      <footer className="auth-footer">
        © {new Date().getFullYear()} TukCompass. All rights reserved.
      </footer>
    </main>
  );
}

export default Login;
