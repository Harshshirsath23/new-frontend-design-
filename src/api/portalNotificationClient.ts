import api from "./client";
import type { PortalNotification, PortalNotificationsFeed } from "../types/portalNotifications";

const READ_STORAGE_KEY = "hrms_portal_notifications_read_v1";

function readIdsFromStorage(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function persistReadIds(ids: Set<string>) {
  localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...ids]));
}

function isToday(isoDate: string): boolean {
  const d = new Date(isoDate);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function applyReadState(items: PortalNotification[]): PortalNotification[] {
  const readIds = readIdsFromStorage();
  return items.map((item) => ({
    ...item,
    read: readIds.has(item.id) || item.read,
  }));
}

/** Demo feed until admin bulletin / events API is wired for ESS. */
function buildDemoFeed(): PortalNotification[] {
  const now = new Date();
  const todayIso = now.toISOString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const items: PortalNotification[] = [
    {
      id: "evt-zumba",
      category: "event",
      title: "Zumba session this week",
      message: "Join the wellness Zumba batch on Friday, 6:00 PM at the cafeteria lawn. Bring your water bottle.",
      createdAt: todayIso,
      read: false,
    },
    {
      id: "ann-policy-flex",
      category: "announcement",
      title: "Flexible work policy update",
      message: "HR has published an updated hybrid work guideline. Review it under Documents → Policies.",
      createdAt: new Date(now.getTime() - 3_600_000).toISOString(),
      read: false,
    },
    {
      id: "evt-townhall",
      category: "event",
      title: "Quarterly townhall",
      message: "All-hands meeting on the last Friday of this month. Calendar invite will follow.",
      createdAt: new Date(now.getTime() - 86_400_000).toISOString(),
      read: false,
    },
    {
      id: "gen-cafeteria",
      category: "general",
      title: "Cafeteria extended hours",
      message: "The cafeteria will stay open until 9 PM during month-end payroll week.",
      createdAt: new Date(now.getTime() - 172_800_000).toISOString(),
      read: false,
    },
    {
      id: "hol-eid",
      category: "holiday",
      title: "Upcoming holiday",
      message: "Office will remain closed for the regional holiday next Monday. Plan your work accordingly.",
      createdAt: tomorrow.toISOString(),
      read: false,
    },
  ];

  const birthdaysToday = [
    { name: "Rajesh Kumar", code: "EMP003" },
    { name: "Ananya Singh", code: "EMP012" },
  ];

  for (const person of birthdaysToday) {
    items.unshift({
      id: `birthday-${person.code}`,
      category: "birthday",
      title: `Birthday today — ${person.name}`,
      message: `Wish ${person.name} a happy birthday! (${person.code})`,
      createdAt: todayIso,
      read: false,
    });
  }

  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

async function tryFetchRemoteFeed(): Promise<PortalNotification[] | null> {
  try {
    const response = await api.get("/employee/notifications/");
    const payload = response.data?.data ?? response.data;
    const items = payload?.items ?? payload;
    if (!Array.isArray(items) || items.length === 0) return null;
    return items.map((item: PortalNotification) => ({
      id: String(item.id),
      category: item.category ?? "general",
      title: item.title,
      message: item.message,
      createdAt: item.createdAt,
      read: Boolean(item.read),
      actionUrl: item.actionUrl,
    }));
  } catch {
    return null;
  }
}

export async function fetchPortalNotifications(): Promise<PortalNotificationsFeed> {
  const remote = await tryFetchRemoteFeed();
  const base = remote ?? buildDemoFeed();
  const items = applyReadState(base);
  const unreadCount = items.filter((item) => !item.read).length;
  return { items, unreadCount };
}

export function markPortalNotificationRead(notificationId: string): void {
  const readIds = readIdsFromStorage();
  readIds.add(notificationId);
  persistReadIds(readIds);
}

export function markAllPortalNotificationsRead(notificationIds: string[]): void {
  const readIds = readIdsFromStorage();
  for (const id of notificationIds) readIds.add(id);
  persistReadIds(readIds);
}

export function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (isToday(iso)) {
    return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}
