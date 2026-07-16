import { useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  applyUserThemeOverrides,
  readUserThemeOverrides,
} from "../../../lib/userTheme";

export function UserThemeApplier() {
  const user = useAuth().user;

  useEffect(() => {
    const email = user?.email ?? null;
    const saved = readUserThemeOverrides(email);
    applyUserThemeOverrides(saved);
  }, [user?.email]);

  return null;
}
