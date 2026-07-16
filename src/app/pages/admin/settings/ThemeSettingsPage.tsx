import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronLeft } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import {
  applyUserThemeOverrides,
  readUserThemeOverrides,
  writeUserThemeOverrides,
  clearUserThemeOverrides,
  type UserThemeOverrides,
} from "../../../../lib/userTheme";

export function ThemeSettingsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const saved = useMemo<UserThemeOverrides | null>(() => {
    return readUserThemeOverrides(user?.email ?? null);
  }, [user?.email]);

  const [primary, setPrimary] = useState(saved?.primary ?? "#2b1555");
  const [sidebarBg, setSidebarBg] = useState(saved?.sidebarBg ?? "#2b1555");
  const [background, setBackground] = useState(saved?.background ?? "#fdfdfd");
  const [card, setCard] = useState(saved?.card ?? "#ffffff");

  useEffect(() => {
    const next = readUserThemeOverrides(user?.email ?? null);
    setPrimary(next?.primary ?? "#2b1555");
    setSidebarBg(next?.sidebarBg ?? "#2b1555");
    setBackground(next?.background ?? "#fdfdfd");
    setCard(next?.card ?? "#ffffff");
  }, [user?.email]);

  const overrides: UserThemeOverrides = { primary, sidebarBg, background, card };

  const onSave = () => {
    if (!user?.email) return;
    writeUserThemeOverrides(user.email, overrides);
    applyUserThemeOverrides(overrides);
  };

  const onReset = () => {
    if (!user?.email) return;
    clearUserThemeOverrides(user.email);
    applyUserThemeOverrides(null);
    setPrimary("#2b1555");
    setSidebarBg("#2b1555");
    setBackground("#fdfdfd");
    setCard("#ffffff");
  };

  return (
    <div className="portal-page admin-dashboard">
      {/* Page header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/admin/settings")}
          className="
            flex items-center justify-center h-8 w-8 rounded-lg
            border border-border bg-card text-muted-foreground
            hover:bg-secondary hover:text-foreground
            transition-colors duration-150 flex-shrink-0
          "
          aria-label="Back to Settings"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div>
          <h1 className="text-lg font-semibold text-foreground">Theme Settings</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage themes, colors and branding preferences.
          </p>
        </div>
      </div>

      {/* Theme controls */}
      <div className="flat-card bg-card p-5 max-w-xl">
        <h2 className="text-sm font-semibold text-foreground">Theme Colors</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Changes are saved locally per user account.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <div className="text-xs font-medium text-foreground">Primary</div>
            <input
              type="color"
              value={primary}
              onChange={(e) => setPrimary(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-card p-1 cursor-pointer"
            />
          </label>

          <label className="space-y-2">
            <div className="text-xs font-medium text-foreground">Sidebar background</div>
            <input
              type="color"
              value={sidebarBg}
              onChange={(e) => setSidebarBg(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-card p-1 cursor-pointer"
            />
          </label>

          <label className="space-y-2">
            <div className="text-xs font-medium text-foreground">App background</div>
            <input
              type="color"
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-card p-1 cursor-pointer"
            />
          </label>

          <label className="space-y-2">
            <div className="text-xs font-medium text-foreground">Card color</div>
            <input
              type="color"
              value={card}
              onChange={(e) => setCard(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-card p-1 cursor-pointer"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSave}
            disabled={!user?.email}
            className="btn-primary h-9 px-4 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save Theme
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={!user?.email}
            className="btn-secondary h-9 px-4 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Reset
          </button>
        </div>

        {!user?.email && (
          <div className="mt-3 text-xs text-muted-foreground">
            Login user not detected yet.
          </div>
        )}
      </div>
    </div>
  );
}
