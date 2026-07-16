import { useMemo } from "react";
import { usePermission } from "@/hooks/usePermission";
import type { NavItemConfig } from "@/config/navConfig";

export type VisibleNavResult = {
  /** null while permissions have not loaded yet; never use a fallback nav. */
  visible: NavItemConfig[] | null;
};

function filterNavTree(
  items: NavItemConfig[],
  hasAnyPermission: (perms: string[]) => boolean,
  isSuperAdmin: boolean,
): NavItemConfig[] {
  if (isSuperAdmin) return items;

  const result: NavItemConfig[] = [];

  for (const item of items) {
    const children = item.children
      ? filterNavTree(item.children, hasAnyPermission, isSuperAdmin)
      : undefined;

    const selfOk =
      !item.anyOf?.length || hasAnyPermission(item.anyOf as string[]);
    const childOk = Boolean(children && children.length > 0);

    if (!selfOk && !childOk) continue;

    result.push({
      ...item,
      ...(children ? { children } : {}),
    });
  }

  return result;
}

/**
 * Filters a portal nav config through the current user's permissions.
 * - visible: null only when no permission data is available yet (show skeleton)
 * - visible: [] is valid for a fully restricted role (do NOT fall back)
 * - isSuperAdmin bypasses all anyOf checks
 * - Uses JWT / persisted permissions immediately while server revalidates
 */
export function useVisibleNav(config: NavItemConfig[]): VisibleNavResult {
  const {
    hasAnyPermission,
    isSuperAdmin,
    permissionsLoaded,
    permissions,
    roleSlugs,
  } = usePermission();

  const visible = useMemo(() => {
    const hasProvisionalAccess =
      isSuperAdmin ||
      permissions.length > 0 ||
      roleSlugs.length > 0;

    if (!permissionsLoaded && !hasProvisionalAccess) return null;
    return filterNavTree(config, hasAnyPermission, isSuperAdmin);
  }, [
    config,
    permissionsLoaded,
    hasAnyPermission,
    isSuperAdmin,
    permissions.length,
    roleSlugs.length,
  ]);

  return { visible };
}
