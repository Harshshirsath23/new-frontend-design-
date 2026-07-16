import { useCallback, useEffect, useState } from "react";
import {
  fetchPortalNotifications,
  markAllPortalNotificationsRead,
  markPortalNotificationRead,
} from "../api/portalNotificationClient";
import type { PortalNotification } from "../types/portalNotifications";

export function usePortalNotifications(enabled = true) {
  const [items, setItems] = useState<PortalNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const feed = await fetchPortalNotifications();
      setItems(feed.items);
      setUnreadCount(feed.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = useCallback((id: string) => {
    markPortalNotificationRead(id);
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
    setUnreadCount((count) => Math.max(0, count - 1));
  }, []);

  const markAllRead = useCallback(() => {
    const ids = items.map((item) => item.id);
    markAllPortalNotificationsRead(ids);
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    setUnreadCount(0);
  }, [items]);

  return {
    items,
    unreadCount,
    loading,
    error,
    reload: load,
    markRead,
    markAllRead,
  };
}
