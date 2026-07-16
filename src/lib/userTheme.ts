export type UserThemeOverrides = Partial<{
  primary: string;
  sidebarBg: string;
  background: string;
  card: string;

  // optional
  ring: string;
  border: string;
  sidebarText: string;
}>;

const PREFIX = "hrms-user-theme:";

export function storageKeyForEmail(email?: string | null) {
  const safe = (email ?? "").trim().toLowerCase();
  return safe ? `${PREFIX}${safe}` : null;
}

export function readUserThemeOverrides(email?: string | null): UserThemeOverrides | null {
  const key = storageKeyForEmail(email);
  if (!key) return null;

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserThemeOverrides;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeUserThemeOverrides(
  email: string | null | undefined,
  overrides: UserThemeOverrides,
): void {
  const key = storageKeyForEmail(email);
  if (!key) return;

  try {
    window.localStorage.setItem(key, JSON.stringify(overrides ?? {}));
  } catch {
    // ignore
  }
}

export function clearUserThemeOverrides(email?: string | null) {
  const key = storageKeyForEmail(email);
  if (!key) return;

  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function setCssVar(name: string, value: string | undefined) {
  if (!value || typeof value !== "string") return;
  document.documentElement.style.setProperty(name, value);
}

/**
 * Applies overrides by writing CSS variables used by HRMS-web/src/styles/theme.css
 * so it affects sidebar background, card surfaces, and primary brand color.
 */
export function applyUserThemeOverrides(overrides: UserThemeOverrides | null | undefined) {
  if (typeof document === "undefined") return;
  if (!overrides) return;

  setCssVar("--primary", overrides.primary);
  setCssVar("--sidebar-bg", overrides.sidebarBg);
  setCssVar("--background", overrides.background);
  setCssVar("--card", overrides.card);

  setCssVar("--ring", overrides.ring);
  setCssVar("--border", overrides.border);
  setCssVar("--sidebar-text", overrides.sidebarText);
}
