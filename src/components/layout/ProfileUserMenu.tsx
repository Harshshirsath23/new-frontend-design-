import { useEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { ImageOff, LoaderCircle, LogOut, UserRoundCog } from "lucide-react";
import { removeMyProfilePicture } from "../../app/api/employeePersonalDetails";
import { useAuth } from "../../app/context/AuthContext";

type ProfileUserMenuProps = {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLButtonElement | null>;
  profilePath: string;
  userName?: string;
  userEmail?: string;
  onLogout: () => void;
};

export function ProfileUserMenu({
  open,
  onClose,
  anchorRef,
  profilePath,
  userName,
  userEmail,
  onLogout,
}: ProfileUserMenuProps) {
  const navigate = useNavigate();
  const { user, updateUserAvatar } = useAuth();
  const [position, setPosition] = useState({ top: 0, right: 16 });
  const [removingPicture, setRemovingPicture] = useState(false);
  const [removePictureError, setRemovePictureError] = useState("");

  useEffect(() => {
    if (!open) setRemovePictureError("");
  }, [open]);

  useEffect(() => {
    if (!open || !anchorRef.current) return;

    const updatePosition = () => {
      const rect = anchorRef.current!.getBoundingClientRect();
      setPosition({
        top: rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [open, onClose]);

  if (!open) return null;

  const handleProfile = () => {
    onClose();
    navigate(profilePath);
  };

  const handleSignOut = () => {
    onClose();
    onLogout();
  };

  const handleRemoveProfilePicture = async () => {
    if (removingPicture) return;
    const confirmed = window.confirm("Remove your profile picture?");
    if (!confirmed) return;

    setRemovingPicture(true);
    setRemovePictureError("");
    try {
      await removeMyProfilePicture();
      updateUserAvatar(undefined);
      onClose();
    } catch (error) {
      setRemovePictureError(
        error instanceof Error ? error.message : "Unable to remove profile picture."
      );
    } finally {
      setRemovingPicture(false);
    }
  };

  const hasProfilePicture = Boolean(user?.avatar);

  return createPortal(
    <>
      <div
        className="profile-dropdown-backdrop fixed inset-0"
        role="presentation"
        onClick={onClose}
      />
      <div
        className="profile-dropdown-menu fixed w-48 border border-border rounded-lg shadow-lg overflow-hidden"
        style={{ top: position.top, right: position.right }}
        role="menu"
      >
        <div className="px-3 py-2.5 border-b border-border bg-card">
          <p className="text-[12px] font-semibold text-foreground">{userName}</p>
          {userEmail ? (
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{userEmail}</p>
          ) : null}
        </div>
        <div className="p-1 bg-card">
          <button
            type="button"
            role="menuitem"
            onClick={handleProfile}
            className="profile-dropdown-item w-full text-left px-2.5 py-1.5 flex items-center gap-2 text-[12px] text-foreground hover:bg-secondary rounded-md transition-colors cursor-pointer"
          >
            <UserRoundCog className="w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            My Profile
          </button>
          {hasProfilePicture ? (
            <button
              type="button"
              role="menuitem"
              onClick={handleRemoveProfilePicture}
              disabled={removingPicture}
              className="profile-dropdown-item w-full text-left px-2.5 py-1.5 flex items-center gap-2 text-[12px] text-foreground hover:bg-secondary rounded-md transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {removingPicture ? (
                <LoaderCircle className="w-3.5 h-3.5 text-muted-foreground pointer-events-none animate-spin" />
              ) : (
                <ImageOff className="w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              )}
              {removingPicture ? "Removing..." : "Remove profile picture"}
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            className="profile-dropdown-item w-full text-left px-2.5 py-1.5 flex items-center gap-2 text-[12px] text-foreground hover:bg-secondary rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            Sign out
          </button>
          {removePictureError ? (
            <p className="px-2.5 pb-1 text-[10px] leading-snug text-destructive">
              {removePictureError}
            </p>
          ) : null}
        </div>
      </div>
    </>,
    document.body
  );
}
