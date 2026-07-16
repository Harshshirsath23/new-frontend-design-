import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowRight, Check, Eye, EyeOff, Lock, X } from "lucide-react";

import { resetPassword } from "../../api/authClient";
import {
  getPasswordPolicyChecks,
  isPasswordPolicyValid,
  validatePasswordPolicy,
} from "../utils/passwordValidation";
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

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const theme = readPersistedTheme();
  const c = COLORS[theme];

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const policyChecks = useMemo(
    () => getPasswordPolicyChecks(password),
    [password],
  );
  const passwordValid = isPasswordPolicyValid(password);
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const confirmMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;
  const canSubmit = passwordValid && passwordsMatch && !loading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      return;
    }
    if (!token) {
      setError("Invalid or missing reset token.");
      return;
    }

    const policyError = validatePasswordPolicy(password);
    if (policyError) {
      setError(policyError);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");

    const result = await resetPassword(token, password);
    setLoading(false);

    if (!result.success) {
      setError(
        result.message || "Unable to reset password. The link may have expired.",
      );
      return;
    }

    setSuccess(true);
    window.setTimeout(() => navigate("/login", { replace: true }), 2000);
  };

  if (!token) {
    return (
      <div
        className="auth-root"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ marginBottom: 8 }}>Invalid reset link</h1>
          <p style={{ color: c.muted, marginBottom: 16 }}>
            This password reset link is invalid or has expired.
          </p>
          <Link
            to="/forgot-password"
            style={{ color: c.primary, fontWeight: 600 }}
          >
            Request a new reset link
          </Link>
        </div>
      </div>
    );
  }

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
        .input-wrap.invalid { border-color: #f87171; }
        .input-wrap.valid { border-color: #34d399; }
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
        .input.has-toggle {
          padding-right: 44px;
        }
        .pw-toggle {
          position: absolute;
          right: 0;
          top: 0;
          bottom: 0;
          width: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: none;
          background: transparent;
          color: ${c.muted};
          cursor: pointer;
          flex-shrink: 0;
        }
        .pw-toggle:hover { color: ${c.text}; }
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
          transition: opacity 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
          box-shadow: 0 2px 8px rgba(99, 102, 241, 0.25);
        }
        .submit-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
          box-shadow: none;
        }
        .submit-btn:not(:disabled):hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.35);
        }
        .policy-list {
          margin-top: 10px;
          padding: 10px 12px;
          border-radius: 8px;
          background: ${theme === "light" ? "rgba(15,23,42,0.03)" : "rgba(255,255,255,0.04)"};
          border: 1px solid ${c.border};
        }
        .policy-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          line-height: 1.5;
          color: ${c.muted};
          margin-bottom: 4px;
        }
        .policy-item:last-child { margin-bottom: 0; }
        .policy-item.passed { color: #059669; }
        .policy-item.failed { color: ${c.muted}; }
        .field-hint {
          margin-top: 6px;
          font-size: 12px;
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .field-hint.error { color: #dc2626; }
        .field-hint.success { color: #059669; }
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
          <h1 className="auth-title">Reset password</h1>
          <p className="auth-sub">Choose a new password for your HRMS account.</p>

          {success ? (
            <div className="success">
              Password reset successful. Redirecting you to sign in...
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="label" htmlFor="password">
                  New password
                </label>
                <div className="input-wrap">
                  <div className="input-icon">
                    <Lock size={16} />
                  </div>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    className="input has-toggle"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                </div>

                {password.length > 0 && (
                  <div className="policy-list" aria-live="polite">
                    {policyChecks.map((check) => (
                      <div
                        key={check.id}
                        className={`policy-item ${check.passed ? "passed" : "failed"}`}
                      >
                        {check.passed ? (
                          <Check size={14} strokeWidth={2.5} />
                        ) : (
                          <X size={14} strokeWidth={2.5} />
                        )}
                        <span>{check.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="label" htmlFor="confirmPassword">
                  Confirm password
                </label>
                <div
                  className={`input-wrap${
                    confirmPassword.length > 0
                      ? passwordsMatch
                        ? " valid"
                        : " invalid"
                      : ""
                  }`}
                >
                  <div className="input-icon">
                    <Lock size={16} />
                  </div>
                  <input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    className="input"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError("");
                    }}
                    autoComplete="new-password"
                    required
                  />
                </div>
                {confirmMismatch && (
                  <p className="field-hint error">Passwords do not match.</p>
                )}
                {passwordsMatch && (
                  <p className="field-hint success">
                    <Check size={14} />
                    Passwords match
                  </p>
                )}
              </div>

              {error && <div className="error">{error}</div>}

              <button
                type="submit"
                className="submit-btn"
                disabled={!canSubmit}
                aria-disabled={!canSubmit}
              >
                {loading ? (
                  <>
                    <div className="spinner" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <span>Reset password</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
