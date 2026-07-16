import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";

import { forgotPassword } from "../../api/authClient";
import { readPersistedTheme } from "../../lib/theme";

const COLORS = {
  light: {
    bg: "#F8FAFC",
    panel: "rgba(255,255,255,0.92)",
    border: "rgba(15,23,42,0.08)",
    primary: "#6366F1",
    text: "#0F172A",
    muted: "#64748B",
  },
  dark: {
    bg: "#020617",
    panel: "rgba(15,23,42,0.88)",
    border: "rgba(255,255,255,0.06)",
    primary: "#818CF8",
    text: "#F8FAFC",
    muted: "#94A3B8",
  },
};

export function ForgotPasswordPage() {
  const theme = readPersistedTheme();
  const c = COLORS[theme];

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    setError("");

    const result = await forgotPassword(email.trim());
    setLoading(false);

    if (!result.success) {
      setError(result.message || "Unable to process your request. Please try again.");
      return;
    }

    setSuccessMessage(
      result.message ||
        "If an account with that email exists, a password reset link has been sent.",
    );
    setSubmitted(true);
  };

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
        .auth-root {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: ${c.bg};
          color: ${c.text};
          padding: 24px;
        }
        .auth-card {
          width: 100%;
          max-width: 420px;
          background: ${c.panel};
          border: 1px solid ${c.border};
          border-radius: 16px;
          padding: 32px;
          box-shadow: 0 10px 40px rgba(15, 23, 42, 0.08);
        }
        .auth-title { font-size: 28px; font-weight: 700; margin: 0 0 8px 0; letter-spacing: -0.02em; }
        .auth-sub { margin: 0 0 24px 0; color: ${c.muted}; font-size: 14px; line-height: 1.5; }
        .form-group { margin-bottom: 18px; }
        .label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 8px; color: ${c.muted}; text-transform: uppercase; letter-spacing: 0.04em; }
        .input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          height: 44px;
          border: 1px solid ${c.border};
          border-radius: 10px;
          background: transparent;
          overflow: hidden;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .input-wrap:focus-within {
          border-color: ${c.primary};
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
        }
        .input-icon {
          width: 48px;
          min-width: 48px;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: ${c.muted};
          border-right: 1px solid ${c.border};
          background: rgba(99, 102, 241, 0.04);
          pointer-events: none;
          flex-shrink: 0;
        }
        .input {
          flex: 1;
          width: 100%;
          min-width: 0;
          height: 100%;
          border: none;
          outline: none;
          background: transparent;
          color: ${c.text};
          padding: 0 14px;
          font-size: 14px;
        }
        .input::placeholder { color: ${c.muted}; }
        .submit-btn {
          width: 100%;
          height: 44px;
          border: none;
          border-radius: 10px;
          background: ${c.primary};
          color: white;
          font-size: 14px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
        }
        .submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .back-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-top: 18px;
          color: ${c.primary};
          text-decoration: none;
          font-size: 13px;
          font-weight: 600;
        }
        .error, .success {
          margin-bottom: 14px;
          padding: 10px 12px;
          border-radius: 8px;
          font-size: 13px;
          line-height: 1.5;
        }
        .error {
          background: ${theme === "light" ? "#FEF2F2" : "#450A0A"};
          border: 1px solid ${theme === "light" ? "#FCA5A5" : "#7F1D1D"};
          color: ${theme === "light" ? "#991B1B" : "#FCA5A5"};
        }
        .success {
          background: ${theme === "light" ? "#ECFDF5" : "#052E16"};
          border: 1px solid ${theme === "light" ? "#6EE7B7" : "#14532D"};
          color: ${theme === "light" ? "#065F46" : "#A7F3D0"};
        }
        .spinner {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 2px solid rgba(255, 255, 255, 0.2);
          border-top-color: white;
          animation: spin 0.6s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div className="auth-root">
        <div className="auth-card">
          <h1 className="auth-title">Forgot password?</h1>
          <p className="auth-sub">
            Enter the email address linked to your HRMS account. We will send you a reset link if the account exists.
          </p>

          {submitted ? (
            <div className="success">{successMessage}</div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="label" htmlFor="email">
                  Email
                </label>
                <div className="input-wrap">
                  <div className="input-icon">
                    <Mail size={16} />
                  </div>
                  <input
                    id="email"
                    type="email"
                    className="input"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              {error && <div className="error">{error}</div>}

              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? (
                  <>
                    <div className="spinner" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <span>Send reset link</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          )}

          <Link to="/login" className="back-link">
            <ArrowLeft size={14} />
            Back to sign in
          </Link>
        </div>
      </div>
    </>
  );
}
