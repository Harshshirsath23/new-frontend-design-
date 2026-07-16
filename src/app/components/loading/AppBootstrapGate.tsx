import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useAuthStore } from "@/store/authStore";
import { AppLoadingScreen } from "./AppLoadingScreen";

const PUBLIC_PATHS = ["/", "/login", "/forgot-password", "/reset-password", "/unauthorized"];

function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some((p) => path === p || (p !== "/" && path.startsWith(`${p}/`)));
}

function shouldBootstrap(path: string): boolean {
  const hasToken = !!localStorage.getItem("hrms_access_token");
  // Never block the login entry routes — otherwise `/` stays blank while
  // the router is unmounted and cannot redirect to `/login`.
  return hasToken && !isPublicPath(path);
}

type AppBootstrapGateProps = {
  children: ReactNode;
};

/**
 * On protected routes, show a branded loader until auth + permissions are ready.
 * Public routes (including `/` → login) always render immediately.
 */
export function AppBootstrapGate({ children }: AppBootstrapGateProps) {
  const { loading: bootstrapping } = useAuth();
  const permissionsLoaded = useAuthStore((s) => s.permissionsLoaded);

  const path = typeof window !== "undefined" ? window.location.pathname : "/";
  const bootstrapNeeded = shouldBootstrap(path);
  const blocking = bootstrapNeeded && (bootstrapping || !permissionsLoaded);

  const [showLoader, setShowLoader] = useState(false);

  useEffect(() => {
    if (blocking) {
      setShowLoader(true);
      return;
    }
    if (!showLoader) return;
    const timer = window.setTimeout(() => setShowLoader(false), 420);
    return () => window.clearTimeout(timer);
  }, [blocking, showLoader]);

  // Public routes: always mount the router. Protected routes: still mount,
  // but overlay the loader so navigation can complete.
  return (
    <>
      <div className={blocking ? "hrms-app-enter hrms-app-enter--hidden" : "hrms-app-enter"}>
        {children}
      </div>
      {showLoader || blocking ? (
        <div
          className={
            blocking
              ? "hrms-app-loader-shell"
              : "hrms-app-loader-shell hrms-app-loader-shell--exit"
          }
        >
          <AppLoadingScreen />
        </div>
      ) : null}
    </>
  );
}
