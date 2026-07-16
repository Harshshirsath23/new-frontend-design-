import { useEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  Cake,
  CalendarDays,
  Loader2,
  Megaphone,
  PartyPopper,
  Sparkles,
} from "lucide-react";
import { cn } from "../../app/components/ui/utils";
import { formatNotificationTime } from "../../api/portalNotificationClient";
import type { PortalNotification, PortalNotificationCategory } from "../../types/portalNotifications";

type PortalNotificationMenuProps = {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLButtonElement | null>;
  items: PortalNotification[];
  unreadCount: number;
  loading?: boolean;
  error?: string | null;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onRefresh?: () => void;
};

function categoryMeta(category: PortalNotificationCategory) {
  switch (category) {
    case "birthday":
      return {
        icon: Cake,
        label: "Birthday",
        className: "bg-muted text-muted-foreground",
      };
    case "event":
      return {
        icon: PartyPopper,
        label: "Event",
        className: "bg-muted text-muted-foreground",
      };
    case "holiday":
      return {
        icon: CalendarDays,
        label: "Holiday",
        className: "bg-muted text-muted-foreground",
      };
    case "announcement":
      return {
        icon: Megaphone,
        label: "Announcement",
        className: "bg-muted text-muted-foreground",
      };
    default:
      return {
        icon: Sparkles,
        label: "Update",
        className: "bg-muted text-muted-foreground",
      };
  }
}

export function PortalNotificationMenu({
  open,
  onClose,
  anchorRef,
  items,
  unreadCount,
  loading,
  error,
  onMarkRead,
  onMarkAllRead,
  onRefresh,
}: PortalNotificationMenuProps) {
  const [position, setPosition] = useState({ top: 0, right: 16 });

  useEffect(() => {
    if (!open || !anchorRef.current) return;

    const updatePosition = () => {
      const rect = anchorRef.current!.getBoundingClientRect();
      setPosition({
        top: rect.bottom + 8,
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
    onRefresh?.();
  }, [open, onRefresh]);

  useEffect(() => {
    if (!open) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <>
      <div
        className="profile-dropdown-backdrop fixed inset-0"
        role="presentation"
        onClick={onClose}
      />
      <div
        className="profile-dropdown-menu fixed flex w-[min(100vw-16px,380px)] flex-col overflow-hidden rounded-xl border border-border shadow-xl"
        style={{ top: position.top, right: position.right }}
        role="dialog"
        aria-label="Notifications"
      >
        <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-semibold text-foreground">Notifications</p>
              <p className="text-[10px] text-muted-foreground">
                Company updates, events & birthdays
              </p>
            </div>
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-[11px] font-medium text-primary hover:underline"
            >
              Mark all read
            </button>
          ) : null}
        </div>

        <div className="max-h-[min(70vh,420px)] overflow-y-auto bg-card">
          {loading && items.length === 0 ? (
            <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          ) : error ? (
            <div className="px-4 py-8 text-center text-sm text-rose-600">{error}</div>
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Bell className="mx-auto h-8 w-8 text-muted-foreground/40" />
              <p className="mt-2 text-sm font-medium text-foreground">You're all caught up</p>
              <p className="mt-1 text-xs text-muted-foreground">No new notifications right now.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item) => {
                const meta = categoryMeta(item.category);
                const Icon = meta.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!item.read) onMarkRead(item.id);
                      }}
                      className={cn(
                        "flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40",
                      )}
                    >
                      <div
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                          meta.className,
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={cn(
                              "text-[13px] leading-snug text-foreground",
                              !item.read && "font-semibold",
                            )}
                          >
                            {item.title}
                          </p>
                          {!item.read ? (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                          {item.message}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-medium uppercase tracking-wide">
                            {meta.label}
                          </span>
                          <span>{formatNotificationTime(item.createdAt)}</span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-border bg-muted/20 px-4 py-2.5">
          <p className="text-[10px] text-muted-foreground">
            Announcements from HR and admin appear here. Leave alerts stay under My Leaves.
          </p>
        </div>
      </div>
    </>,
    document.body,
  );
}
