import { useEffect } from "react";
import { useAuth } from "../app/context/AuthContext";
import { getMyPersonalDetails } from "../app/api/employeePersonalDetails";
import { resolveMediaUrl } from "../api/apiBase";

/** Load the logged-in employee's profile photo into auth state for header avatars. */
export function useAuthAvatarSync() {
  const { user, updateUserAvatar } = useAuth();

  useEffect(() => {
    if (!user?.employeeId && !user?.employeeCode) return;

    let cancelled = false;

    void (async () => {
      try {
        const details = await getMyPersonalDetails();
        if (cancelled || !details) return;
        const photo = details.passport_size_photo_url?.trim();
        updateUserAvatar(photo ? resolveMediaUrl(photo) : undefined);
      } catch {
        /* profile photo is optional */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.employeeId, user?.employeeCode, updateUserAvatar]);
}
