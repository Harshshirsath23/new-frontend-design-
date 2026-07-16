export type PortalNotificationCategory =
  | "announcement"
  | "event"
  | "birthday"
  | "holiday"
  | "general";

export interface PortalNotification {
  id: string;
  category: PortalNotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  actionUrl?: string;
}

export interface PortalNotificationsFeed {
  items: PortalNotification[];
  unreadCount: number;
}
