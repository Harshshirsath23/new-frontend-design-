import { Building2 } from "lucide-react";

type AppLoadingScreenProps = {
  /** Portal hint shown under the tagline */
  portal?: "admin" | "manager" | "employee";
};

const PORTAL_LABEL: Record<NonNullable<AppLoadingScreenProps["portal"]>, string> = {
  admin: "Admin Console",
  manager: "Manager Portal",
  employee: "Employee Portal",
};

function detectPortal(): AppLoadingScreenProps["portal"] | undefined {
  const path = window.location.pathname;
  if (path.startsWith("/admin") || path.startsWith("/superadmin")) return "admin";
  if (path.startsWith("/manager")) return "manager";
  if (path.startsWith("/employee")) return "employee";
  return undefined;
}

export function AppLoadingScreen({ portal }: AppLoadingScreenProps) {
  const resolvedPortal = portal ?? detectPortal();

  return (
    <div className="hrms-app-loader" role="status" aria-live="polite" aria-label="Loading application">
      <div className="hrms-app-loader__mesh" aria-hidden />
      <div className="hrms-app-loader__orb hrms-app-loader__orb--1" aria-hidden />
      <div className="hrms-app-loader__orb hrms-app-loader__orb--2" aria-hidden />

      <div className="hrms-app-loader__content">
        <div className="hrms-app-loader__mark">
          <div className="hrms-app-loader__ring" aria-hidden />
          <div className="hrms-app-loader__logo">
            <Building2 className="hrms-app-loader__logo-icon" strokeWidth={2.25} />
          </div>
        </div>

        <div className="hrms-app-loader__brand">
          <span className="hrms-app-loader__title">
            HR<span className="hrms-app-loader__title-accent">MS</span>
          </span>
          {resolvedPortal ? (
            <span className="hrms-app-loader__portal">{PORTAL_LABEL[resolvedPortal]}</span>
          ) : null}
        </div>

        <p className="hrms-app-loader__message">
          Preparing your workspace
          <span className="hrms-app-loader__dots" aria-hidden>
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </p>

        <div className="hrms-app-loader__track" aria-hidden>
          <div className="hrms-app-loader__bar" />
        </div>
      </div>
    </div>
  );
}
