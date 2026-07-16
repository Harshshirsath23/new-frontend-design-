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
import { readPersistedTheme, setGlobalTheme } from "../../lib/theme";

const COLORS = {
  light: {
    rootBg:
      "radial-gradient(1100px 760px at 72% 26%, rgba(99, 132, 224, 0.16), transparent 62%), linear-gradient(160deg, #f7f8fc 0%, #eef1f8 58%, #f3f5fb 100%)",
    leftBg:
      "radial-gradient(900px 720px at 62% 42%, rgba(120, 150, 235, 0.18), transparent 60%), linear-gradient(150deg, #eef1f8 0%, #e6eaf4 52%, #eef1f8 100%)",
    markFrom: "#c3cbe0",
    markTo: "#7f8db3",
    beam: "rgba(120, 150, 235, 0.28)",
    panel: "#FFFFFF",
    panelBorder: "rgba(15, 23, 42, 0.08)",
    inputBg: "#F6F8FC",
    text: "#0F172A",
    muted: "#64748B",
    heroText: "#0F172A",
    heroMuted: "rgba(15, 23, 42, 0.62)",
  },
  dark: {
    rootBg:
      "radial-gradient(1100px 760px at 72% 26%, rgba(52, 78, 150, 0.16), transparent 62%), linear-gradient(160deg, #050608 0%, #0a0d14 58%, #070a11 100%)",
    leftBg:
      "radial-gradient(880px 720px at 60% 42%, rgba(58, 96, 190, 0.22), transparent 58%), linear-gradient(150deg, #06070a 0%, #090c13 52%, #060709 100%)",
    markFrom: "#3a4a68",
    markTo: "#8fa4d6",
    beam: "rgba(150, 178, 255, 0.22)",
    panel: "rgba(16, 20, 30, 0.72)",
    panelBorder: "rgba(255, 255, 255, 0.09)",
    inputBg: "rgba(255, 255, 255, 0.035)",
    text: "#F5F7FA",
    muted: "#8B93A7",
    heroText: "#F5F7FA",
    heroMuted: "rgba(245, 247, 250, 0.66)",
  },
};

const ACCENT = {
  from: "#3B82F6",
  to: "#2563EB",
  soft: "rgba(59, 130, 246, 0.16)",
  glow: "rgba(59, 130, 246, 0.45)",
};

const DEMO_ACCOUNTS = {
  admin: { empcode: "EMP007", password: "Password@123", label: "Super Admin" },
  hr: { empcode: "EMP008", password: "Password@123", label: "HR Admin" },
  manager: { empcode: "EMP001", password: "Password@123", label: "Manager" },
  employee: { empcode: "EMP005", password: "Password@123", label: "Employee" },
};

const LEFT_SUBTEXT =
  "A calm, secure command center for attendance, payroll, onboarding, approvals, and every employee moment.";

/**
 * Crisp geometric "A" mark: a thin left leg, a bold right leg with an open
 * apex, and a connecting crossbar. Rendered as vector paths so it stays sharp
 * at any scale (used both as the small brand icon and the giant watermark).
 */
function LogoMark({
  className,
  gradientId,
  from,
  to,
}: {
  className?: string;
  gradientId: string;
  from: string;
  to: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      fill={`url(#${gradientId})`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <polygon points="46,18 54,18 28,86 20,86" />
      <polygon points="58,18 72,18 96,86 80,86" />
      <polygon points="37,58 72,58 72,67 37,67" />
    </svg>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated, user, loading: authBootstrapping } = useAuth();

  const [theme, setThemeState] = useState<"light" | "dark">(() =>
    readPersistedTheme()
  );

  const c = COLORS[theme];
  const isLight = theme === "light";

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
        background: ${c.rootBg};
      }

      .login-container {
        display: grid;
        grid-template-columns: 48% 52%;
        width: 100%;
        min-height: 100vh;
        position: relative;
      }

      /* ── Left brand panel — sleek watermark canvas ── */
      .left-panel {
        position: relative;
        overflow: hidden;
        isolation: isolate;
        min-height: 100vh;
        background: ${c.leftBg};
        border-right: 1px solid ${c.panelBorder};
      }

      /* soft blue radial glow behind the mark */
      .left-glow {
        position: absolute;
        width: 70%;
        aspect-ratio: 1;
        top: 50%;
        left: 52%;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        background: radial-gradient(circle, ${ACCENT.glow}, transparent 68%);
        filter: blur(80px);
        opacity: ${isLight ? "0.5" : "0.65"};
        pointer-events: none;
        z-index: 0;
      }

      /* diagonal light beam, echoing the reference sheen */
      .left-beam {
        position: absolute;
        inset: -20% -30%;
        background: linear-gradient(118deg, transparent 46%, ${c.beam} 60%, transparent 74%);
        pointer-events: none;
        z-index: 1;
        mix-blend-mode: ${isLight ? "multiply" : "screen"};
      }

      /* massive faded "A" watermark */
      .watermark {
        position: absolute;
        height: 118%;
        width: auto;
        top: 50%;
        left: 54%;
        transform: translate(-50%, -50%) rotate(-2deg);
        z-index: 1;
        opacity: ${isLight ? "0.4" : "0.42"};
        -webkit-mask-image: linear-gradient(115deg, transparent 8%, #000 44%, #000 66%, transparent 96%);
        mask-image: linear-gradient(115deg, transparent 8%, #000 44%, #000 66%, transparent 96%);
        filter: drop-shadow(0 30px 80px rgba(0, 0, 0, ${isLight ? "0.08" : "0.5"}));
        pointer-events: none;
      }

      .left-panel-body {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-height: 100vh;
        width: 100%;
        padding: clamp(32px, 5vw, 68px) clamp(28px, 5vw, 76px);
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .brand-icon {
        width: 46px;
        height: 46px;
        border-radius: 12px;
        background: linear-gradient(135deg, ${ACCENT.from}, ${ACCENT.to});
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 9px;
        box-shadow: 0 10px 26px -8px ${ACCENT.glow};
        flex-shrink: 0;
      }

      .brand-icon svg {
        width: 100%;
        height: 100%;
      }

      .brand-title {
        font-size: 15px;
        font-weight: 700;
        letter-spacing: -0.2px;
        color: ${c.heroText};
        margin: 0;
      }

      .brand-sub {
        font-size: 11px;
        color: ${c.heroMuted};
        font-weight: 500;
        margin: 2px 0 0;
      }

      .left-content {
        max-width: 440px;
        width: 100%;
        margin-block: auto;
      }

      .headline {
        font-size: clamp(32px, 3.6vw, 46px);
        line-height: 1.1;
        font-weight: 700;
        letter-spacing: -1px;
        color: ${c.heroText};
        margin: 0 0 18px;
      }

      .headline span {
        background: linear-gradient(120deg, ${ACCENT.from}, ${ACCENT.to});
        -webkit-background-clip: text;
        background-clip: text;
        -webkit-text-fill-color: transparent;
      }

      .subtext {
        font-size: 15px;
        line-height: 1.68;
        color: ${c.heroMuted};
        margin: 0;
        max-width: 400px;
      }

      .left-footer p {
        font-size: 11px;
        color: ${c.heroMuted};
        margin: 0;
        font-weight: 500;
      }

      /* ── Right panel — the form ── */
      .right-panel {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: clamp(32px, 5vw, 56px) clamp(40px, 6vw, 80px);
        overflow: hidden;
      }

      .theme-toggle {
        position: absolute;
        top: clamp(16px, 3vw, 28px);
        right: clamp(16px, 3vw, 28px);
        width: 42px;
        height: 42px;
        border: 1px solid ${c.panelBorder};
        background: ${isLight ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.05)"};
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: ${c.muted};
        transition: all 0.2s ease;
        z-index: 10;
        backdrop-filter: blur(12px);
      }

      .theme-toggle:hover {
        color: ${ACCENT.to};
        border-color: ${ACCENT.soft};
      }

      .login-card-wrap {
        position: relative;
        z-index: 2;
        width: 100%;
        max-width: 420px;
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
        background: linear-gradient(135deg, ${ACCENT.from}, ${ACCENT.to});
        padding: 9px;
        flex-shrink: 0;
      }

      .mobile-brand-icon svg { width: 100%; height: 100%; }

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
        padding: clamp(30px, 4vw, 40px);
        background: ${c.panel};
        border: 1px solid ${c.panelBorder};
        border-radius: 22px;
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        box-shadow: ${isLight
          ? "0 24px 64px -20px rgba(15, 23, 42, 0.18)"
          : "0 24px 70px -18px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255,255,255,0.05)"};
      }

      .signin-header {
        margin-bottom: 30px;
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
        border-color: ${ACCENT.to};
        box-shadow: 0 0 0 3px ${ACCENT.soft};
      }

      .input-wrap.has-toggle {
        position: relative;
      }

      .input-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 48px;
        min-width: 48px;
        flex-shrink: 0;
        color: ${c.muted};
        border-right: 1px solid ${c.panelBorder};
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
        background: ${ACCENT.soft};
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
        accent-color: ${ACCENT.to};
        cursor: pointer;
      }

      .forgot {
        color: ${ACCENT.to};
        text-decoration: none;
        font-weight: 600;
        transition: color 0.2s ease;
      }

      .forgot:hover {
        color: ${ACCENT.from};
      }

      .submit-btn {
        width: 100%;
        height: 48px;
        background: linear-gradient(135deg, ${ACCENT.from} 0%, ${ACCENT.to} 100%);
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
        box-shadow: 0 10px 26px -8px ${ACCENT.glow};
      }

      .submit-btn:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 14px 30px -8px ${ACCENT.glow};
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
        background: ${isLight ? "rgba(37, 99, 235, 0.05)" : "rgba(255,255,255,0.04)"};
        border: 1px solid ${c.panelBorder};
        border-radius: 10px;
        color: ${isLight ? ACCENT.to : "#93b4fd"};
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
        font-family: inherit;
      }

      .demo-chip:hover {
        background: ${ACCENT.soft};
        border-color: ${ACCENT.soft};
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
        }
      }
      `}</style>

      <div className="login-root">
        <div className="login-container">
          <div className="left-panel">
            <div className="left-glow" aria-hidden="true" />
            <div className="left-beam" aria-hidden="true" />
            <LogoMark
              className="watermark"
              gradientId="watermark-grad"
              from={c.markFrom}
              to={c.markTo}
            />

            <div className="left-panel-body">
              <div className="brand">
                <div className="brand-icon">
                  <LogoMark gradientId="brand-grad" from="#ffffff" to="#dbe6ff" />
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
                <div className="mobile-brand-icon">
                  <LogoMark gradientId="mobile-grad" from="#ffffff" to="#dbe6ff" />
                </div>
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
