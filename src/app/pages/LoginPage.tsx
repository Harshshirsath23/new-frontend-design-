import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Eye,
  EyeOff,
  ArrowRight,
  User,
  Lock,
  Moon,
  Sun,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import loginGraphic from "../../assets/login_graphic.png";
import { readPersistedTheme, setGlobalTheme } from "../../lib/theme";
import hrPattern from "../../assets/hr_pattern.png";
import hr_pattern_dark from "../../assets/hr_pattern_dark.png";
import companyLogo from "../../assets/logos/hrms.avif";

const BRAND = {
  primary: "#2B1555",
  primaryLight: "#4A2D8A",
  accent: "#8B5CF6",
  accentSoft: "rgba(139, 92, 246, 0.14)",
};

const COLORS = {
  light: {
    panel: "#FFFFFF",
    panelBorder: "rgba(43, 21, 85, 0.08)",
    inputBg: "#F8FAFC",
    text: "#0F172A",
    muted: "#64748B",
  },
  dark: {
    panel: "rgba(15, 23, 42, 0.92)",
    panelBorder: "rgba(255, 255, 255, 0.08)",
    inputBg: "rgba(255, 255, 255, 0.04)",
    text: "#F8FAFC",
    muted: "#94A3B8",
  },
};

const DEMO_ACCOUNTS = {
  admin: { empcode: "EMP007", password: "Password@123", label: "Super Admin" },
  hr: { empcode: "EMP008", password: "Password@123", label: "HR Admin" },
  manager: { empcode: "EMP001", password: "Password@123", label: "Manager" },
  employee: { empcode: "EMP005", password: "Password@123", label: "Employee" },
};

const LEFT_SUBTEXT =
  "A calm, secure command center for attendance, payroll, onboarding, approvals, and every employee moment.";

export function LoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated, user, loading: authBootstrapping } = useAuth();

  const [theme, setThemeState] = useState<"light" | "dark">(() =>
    readPersistedTheme()
  );

  const c = COLORS[theme];
  const isLight = theme === "light";
  const patternImg = isLight ? hrPattern : hr_pattern_dark;

  const [empcode, setEmpcode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Already signed in (e.g. refreshed on /login) → go straight to the portal.
  useEffect(() => {
    if (authBootstrapping || !isAuthenticated || !user?.role) return;
    navigate(
      user.role === "admin"
        ? "/admin/dashboard"
        : user.role === "manager"
          ? "/manager/dashboard"
          : "/employee/dashboard",
      { replace: true }
    );
  }, [authBootstrapping, isAuthenticated, user?.role, navigate]);

  const handleThemeToggle = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setThemeState(nextTheme);
    setGlobalTheme(nextTheme);
  };

  const fillDemo = (type: keyof typeof DEMO_ACCOUNTS) => {
    setEmpcode(DEMO_ACCOUNTS[type].empcode);
    setPassword(DEMO_ACCOUNTS[type].password);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (authBootstrapping) {
      setError("Please wait while the session finishes loading.");
      return;
    }

    if (!empcode || !password) {
      setError("Please enter employee code and password.");
      return;
    }

    setLoading(true);
    setError("");

    const result = await login(empcode, password);
    setLoading(false);

    if (result.success) {
      try {
        const stored = JSON.parse(localStorage.getItem("hrms_user") || "{}");
        const role = stored.role || "employee";
        navigate(
          role === "admin"
            ? "/admin/dashboard"
            : role === "manager"
              ? "/manager/dashboard"
              : "/employee/dashboard",
          { replace: true }
        );
      } catch {
        navigate("/employee/dashboard", { replace: true });
      }
    } else {
      setError(result.message || "Invalid credentials.");
    }
  };

  return (
    <>
      <style>{`
      * { box-sizing: border-box; }

      body {
        margin: 0;
        font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      .login-root {
        min-height: 100vh;
        color: ${c.text};
        background: ${isLight
          ? "linear-gradient(145deg, #faf8ff 0%, #f3efff 42%, #eef2ff 100%)"
          : "linear-gradient(145deg, #0a0612 0%, #0f172a 50%, #120822 100%)"};
      }

      .login-container {
        display: grid;
        grid-template-columns: 40% 60%;
        width: 100%;
        min-height: 100vh;
        position: relative;
      }

      /* ── Left brand panel (40%) — match reference design ── */
      .left-panel {
        position: relative;
        overflow: hidden;
        isolation: isolate;
        z-index: 1;
        min-height: 100vh;
        clip-path: polygon(0 0, 88% 0, 100% 50%, 88% 100%, 0 100%);
        background: #0b1120;
      }

      .left-panel-bg {
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
      }

      .left-bg-img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center;
        filter: saturate(1.02) contrast(1.04) brightness(${isLight ? "1" : "0.9"});
        transform: scale(1.006);
      }

      .left-panel-bg::before {
        content: "";
        position: absolute;
        inset: 0;
        background:
          linear-gradient(90deg, rgba(8, 13, 24, 0.38) 0%, rgba(2, 6, 23, 0.28) 48%, rgba(2, 6, 23, 0.06) 100%),
          radial-gradient(circle at 20% 18%, rgba(255, 255, 255, 0.18), transparent 30%),
          linear-gradient(180deg, rgba(2, 6, 23, 0.1), rgba(2, 6, 23, 0.22));
        z-index: 1;
      }

      .left-panel-bg::after {
        content: "";
        position: absolute;
        inset: 0;
        background:
          repeating-linear-gradient(100deg, rgba(255, 255, 255, 0.035) 0px, rgba(255, 255, 255, 0.035) 1px, transparent 1px, transparent 7px),
          linear-gradient(180deg, transparent 0%, rgba(2, 6, 23, 0.18) 100%);
        mix-blend-mode: soft-light;
        opacity: ${isLight ? "0.38" : "0.52"};
        z-index: 2;
      }

      .left-panel-body {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-height: 100vh;
        width: 100%;
        padding: clamp(32px, 5vw, 68px) clamp(28px, 5.4vw, 82px);
        padding-right: clamp(40px, 7vw, 88px);
      }

      .brand,
      .left-content,
      .left-footer {
        position: relative;
        flex-shrink: 0;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .brand-icon {
        width: 52px;
        height: 52px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.18);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        flex-shrink: 0;
      }

      .brand-logo {
        width: 44px;
        height: 44px;
        object-fit: contain;
      }

      .brand-title {
        font-size: 15px;
        font-weight: 700;
        letter-spacing: -0.2px;
        color: #fff;
        margin: 0;
        text-shadow: 0 1px 18px rgba(2, 6, 23, 0.22);
      }

      .brand-sub {
        font-size: 11px;
        color: rgba(255, 255, 255, 0.74);
        font-weight: 500;
        margin: 0;
      }

      .left-content {
        max-width: 430px;
        width: 100%;
        margin-block: auto;
        padding: clamp(22px, 3vw, 34px);
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 18px;
        background: rgba(2, 6, 23, 0.22);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        box-shadow:
          0 24px 80px rgba(2, 6, 23, 0.22),
          inset 0 1px 0 rgba(255, 255, 255, 0.16);
      }

      .headline {
        font-size: clamp(30px, 3.4vw, 42px);
        line-height: 1.14;
        font-weight: 700;
        letter-spacing: -0.6px;
        color: #fff;
        margin: 0 0 14px;
        text-shadow: 0 16px 44px rgba(2, 6, 23, 0.34);
      }

      .headline span {
        color: rgba(255, 255, 255, 0.82);
      }

      .subtext {
        font-size: 14.5px;
        line-height: 1.65;
        color: rgba(255, 255, 255, 0.78);
        margin: 0;
      }

      .left-footer p {
        font-size: 11px;
        color: rgba(255, 255, 255, 0.66);
        margin: 0;
        font-weight: 500;
        text-shadow: 0 1px 14px rgba(2, 6, 23, 0.35);
      }

      /* ── Right panel (60%) ── */
      .right-panel {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: clamp(32px, 5vw, 56px) clamp(40px, 6vw, 80px);
        overflow: hidden;
        z-index: 2;
      }

      .right-panel::before {
        content: "";
        position: absolute;
        inset: 0;
        background-image: url(${patternImg});
        background-repeat: no-repeat;
        background-size: cover;
        background-position: center;
        opacity: ${isLight ? "0.22" : "0.16"};
        filter: ${isLight
          ? "contrast(1.2) saturate(0.9) brightness(0.88)"
          : "contrast(1.15) brightness(1.08)"};
        pointer-events: none;
        z-index: 0;
      }

      .right-panel::after {
        content: "";
        position: absolute;
        inset: 0;
        background: ${isLight
          ? "linear-gradient(135deg, rgba(250, 248, 255, 0.38) 0%, rgba(238, 232, 255, 0.22) 100%)"
          : "linear-gradient(135deg, rgba(10, 6, 18, 0.38) 0%, rgba(15, 23, 42, 0.28) 100%)"};
        pointer-events: none;
        z-index: 0;
      }

      .right-glow-a,
      .right-glow-b {
        position: absolute;
        border-radius: 50%;
        pointer-events: none;
        filter: blur(60px);
        z-index: 0;
      }

      .right-glow-a {
        width: 420px;
        height: 420px;
        top: -120px;
        right: -80px;
        background: radial-gradient(circle, rgba(139, 92, 246, ${isLight ? "0.14" : "0.12"}), transparent 70%);
      }

      .right-glow-b {
        width: 360px;
        height: 360px;
        bottom: -100px;
        left: -60px;
        background: radial-gradient(circle, rgba(43, 21, 85, ${isLight ? "0.08" : "0.15"}), transparent 70%);
      }

      .theme-toggle {
        position: absolute;
        top: clamp(16px, 3vw, 28px);
        right: clamp(16px, 3vw, 28px);
        width: 42px;
        height: 42px;
        border: 1px solid ${c.panelBorder};
        background: ${isLight ? "rgba(255,255,255,0.85)" : c.panel};
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: ${c.muted};
        transition: all 0.2s ease;
        z-index: 10;
        backdrop-filter: blur(12px);
        box-shadow: 0 4px 16px rgba(43, 21, 85, 0.06);
      }

      .theme-toggle:hover {
        color: ${BRAND.primary};
        border-color: rgba(43, 21, 85, 0.2);
      }

      .login-card-wrap {
        position: relative;
        z-index: 2;
        width: 100%;
        max-width: 440px;
      }

      .mobile-brand {
        display: none;
        align-items: center;
        gap: 12px;
        margin-bottom: 28px;
      }

      .mobile-brand-icon {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: ${BRAND.primary};
        padding: 6px;
        object-fit: contain;
      }

      .mobile-brand-title {
        font-size: 15px;
        font-weight: 700;
        color: ${c.text};
        margin: 0;
        letter-spacing: -0.2px;
      }

      .mobile-brand-sub {
        font-size: 11px;
        color: ${c.muted};
        margin: 2px 0 0;
      }

      .login-card {
        padding: clamp(32px, 4vw, 40px);
        background: ${c.panel};
        border: 1px solid ${c.panelBorder};
        border-radius: 24px;
        box-shadow: ${isLight
          ? "0 24px 64px -16px rgba(43, 21, 85, 0.14), 0 8px 24px -8px rgba(15, 23, 42, 0.08)"
          : "0 24px 64px -16px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255,255,255,0.04)"};
      }

      .signin-header {
        margin-bottom: 32px;
      }

      .signin-title {
        font-size: clamp(24px, 3vw, 28px);
        font-weight: 700;
        color: ${c.text};
        margin: 0 0 8px;
        letter-spacing: -0.5px;
      }

      .signin-sub {
        font-size: 14px;
        color: ${c.muted};
        margin: 0;
        line-height: 1.5;
      }

      .form-group {
        margin-bottom: 18px;
      }

      .label {
        display: block;
        font-size: 13px;
        font-weight: 600;
        color: ${c.text};
        margin-bottom: 8px;
      }

      .input-wrap {
        display: flex;
        align-items: stretch;
        min-height: 50px;
        border: 1px solid ${c.panelBorder};
        border-radius: 12px;
        background: ${c.inputBg};
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
        overflow: hidden;
      }

      .input-wrap:focus-within {
        border-color: rgba(43, 21, 85, 0.35);
        box-shadow: 0 0 0 3px rgba(43, 21, 85, 0.08);
      }

      .input-wrap.has-toggle {
        position: relative;
      }

      .input-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 50px;
        min-width: 50px;
        flex-shrink: 0;
        color: ${c.muted};
        border-right: 1px solid ${c.panelBorder};
        background: ${isLight ? "rgba(43, 21, 85, 0.03)" : "rgba(255,255,255,0.03)"};
      }

      .input {
        flex: 1;
        min-width: 0;
        width: 100%;
        border: none;
        outline: none;
        background: transparent;
        padding: 0 16px;
        font-size: 14px;
        color: ${c.text};
        height: 50px;
        line-height: 50px;
        font-family: inherit;
      }

      .input-wrap.has-toggle .input {
        padding-right: 48px;
      }

      .input::placeholder {
        color: ${c.muted};
      }

      .input:-webkit-autofill,
      .input:-webkit-autofill:hover,
      .input:-webkit-autofill:focus {
        -webkit-text-fill-color: ${c.text};
        -webkit-box-shadow: 0 0 0 1000px ${c.inputBg} inset;
        transition: background-color 5000s ease-in-out 0s;
      }

      .pw-toggle {
        position: absolute;
        right: 0;
        top: 0;
        bottom: 0;
        width: 48px;
        background: none;
        border: none;
        color: ${c.muted};
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: color 0.2s ease, background 0.2s ease;
      }

      .pw-toggle:hover {
        color: ${c.text};
        background: rgba(43, 21, 85, 0.06);
      }

      .extra {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 22px;
        font-size: 13px;
      }

      .remember {
        display: flex;
        align-items: center;
        gap: 8px;
        color: ${c.text};
        cursor: pointer;
        user-select: none;
      }

      .remember input {
        width: 16px;
        height: 16px;
        accent-color: ${BRAND.primary};
        cursor: pointer;
      }

      .forgot {
        color: ${BRAND.primaryLight};
        text-decoration: none;
        font-weight: 600;
        transition: color 0.2s ease;
      }

      .forgot:hover {
        color: ${BRAND.accent};
      }

      .submit-btn {
        width: 100%;
        height: 48px;
        background: linear-gradient(135deg, ${BRAND.primary} 0%, ${BRAND.primaryLight} 100%);
        color: #fff;
        border: none;
        border-radius: 12px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: transform 0.15s ease, box-shadow 0.2s ease, opacity 0.2s ease;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-family: inherit;
        box-shadow: 0 8px 24px -6px rgba(43, 21, 85, 0.45);
      }

      .submit-btn:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 12px 28px -6px rgba(43, 21, 85, 0.5);
      }

      .submit-btn:active:not(:disabled) {
        transform: translateY(0);
      }

      .submit-btn:disabled {
        opacity: 0.72;
        cursor: not-allowed;
      }

      .demo-divider {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 28px 0 16px;
      }

      .demo-divider-line {
        flex: 1;
        height: 1px;
        background: ${c.panelBorder};
      }

      .demo-divider-text {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: ${c.muted};
        white-space: nowrap;
      }

      .demo-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      .demo-chip {
        height: 36px;
        padding: 0 12px;
        background: ${isLight ? "rgba(43, 21, 85, 0.04)" : "rgba(255,255,255,0.04)"};
        border: 1px solid ${c.panelBorder};
        border-radius: 10px;
        color: ${isLight ? BRAND.primary : "#c4b5fd"};
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
        font-family: inherit;
      }

      .demo-chip:hover {
        background: ${isLight ? "rgba(43, 21, 85, 0.08)" : "rgba(139, 92, 246, 0.12)"};
        border-color: rgba(139, 92, 246, 0.35);
      }

      .error {
        margin-bottom: 16px;
        background: ${isLight ? "#FEF2F2" : "rgba(127, 29, 29, 0.35)"};
        border: 1px solid ${isLight ? "#FECACA" : "#7F1D1D"};
        color: ${isLight ? "#991B1B" : "#FCA5A5"};
        padding: 10px 12px;
        border-radius: 10px;
        font-size: 13px;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .spinner {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.25);
        border-top-color: #fff;
        animation: spin 0.6s linear infinite;
      }

      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      @media (max-width: 1024px) {
        .login-container {
          grid-template-columns: 1fr;
        }

        .left-panel {
          display: none;
        }

        .mobile-brand {
          display: flex;
        }

        .right-panel {
          min-height: 100vh;
          padding: 24px;
          margin-left: 0;
        }
      }
      `}</style>

      <div className="login-root">
        <div className="login-container">
          <div className="left-panel">
            <div className="left-panel-bg" aria-hidden="true">
              <img
                src={loginGraphic}
                alt=""
                className="left-bg-img"
              />
            </div>

            <div className="left-panel-body">
              <div className="brand">
                <div className="brand-icon">
                  <img src={companyLogo} alt="Company Logo" className="brand-logo" />
                </div>
                <div>
                  <h2 className="brand-title">HRMS Portal</h2>
                  <p className="brand-sub">Workforce Management Platform</p>
                </div>
              </div>

              <div className="left-content">
                <h1 className="headline">
                  Workforce clarity,
                  <br />
                  <span>beautifully controlled.</span>
                </h1>
                <p className="subtext">{LEFT_SUBTEXT}</p>
              </div>

              <div className="left-footer">
                <p>(c) 2026 HRMS Portal. All rights reserved.</p>
              </div>
            </div>
          </div>

          <div className="right-panel">
            <div className="right-glow-a" aria-hidden="true" />
            <div className="right-glow-b" aria-hidden="true" />

            <button
              className="theme-toggle"
              onClick={handleThemeToggle}
              aria-label="Toggle theme"
              type="button"
            >
              {isLight ? <Moon size={17} /> : <Sun size={17} />}
            </button>

            <div className="login-card-wrap">
              <div className="mobile-brand">
                <img src={companyLogo} alt="" className="mobile-brand-icon" />
                <div>
                  <p className="mobile-brand-title">HRMS Portal</p>
                  <p className="mobile-brand-sub">Workforce Management Platform</p>
                </div>
              </div>

              <div className="login-card">
                <div className="signin-header">
                  <h2 className="signin-title">Welcome back</h2>
                  <p className="signin-sub">
                    Enter your employee credentials to access your workspace.
                  </p>
                </div>

                <form onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label className="label" htmlFor="empcode">
                      Employee Code
                    </label>
                    <div className="input-wrap">
                      <span className="input-icon" aria-hidden="true">
                        <User size={17} />
                      </span>
                      <input
                        id="empcode"
                        type="text"
                        className="input"
                        placeholder="e.g. EMP001"
                        value={empcode}
                        onChange={(e) => setEmpcode(e.target.value)}
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="label" htmlFor="password">
                      Password
                    </label>
                    <div className="input-wrap has-toggle">
                      <span className="input-icon" aria-hidden="true">
                        <Lock size={17} />
                      </span>
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        className="input"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        className="pw-toggle"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <Eye size={16} /> : <EyeOff size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="extra">
                    <label className="remember">
                      <input type="checkbox" />
                      <span>Remember me</span>
                    </label>
                    <Link to="/forgot-password" className="forgot">
                      Forgot password?
                    </Link>
                  </div>

                  {error ? (
                    <div className="error" role="alert">
                      <span>{error}</span>
                    </div>
                  ) : null}

                  <button type="submit" className="submit-btn" disabled={loading || authBootstrapping}>
                    {loading ? (
                      <>
                        <div className="spinner" />
                        <span>Signing in...</span>
                      </>
                    ) : authBootstrapping ? (
                      <>
                        <div className="spinner" />
                        <span>Preparing session...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>

                <div className="demo-divider">
                  <span className="demo-divider-line" />
                  <span className="demo-divider-text">Quick demo access</span>
                  <span className="demo-divider-line" />
                </div>

                <div className="demo-actions">
                  {(Object.keys(DEMO_ACCOUNTS) as Array<keyof typeof DEMO_ACCOUNTS>).map(
                    (type) => (
                      <button
                        key={type}
                        className="demo-chip"
                        onClick={() => fillDemo(type)}
                        type="button"
                      >
                        {DEMO_ACCOUNTS[type].label}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
