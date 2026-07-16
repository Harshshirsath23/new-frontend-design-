/**
 * @deprecated Sidebar nav is driven by `navConfig.ts` + `useVisibleNav`.
 * This helper filtered the legacy `/security/auth/menu/` tree and fell back to a
 * static nav when the menu was empty — that fallback caused every role to see
 * the full sidebar. Do not use.
 */
import { useMemo } from "react";
import { useMenu, type MenuItemConfig } from "./useMenu";
import { usePermission } from "./usePermission";

export interface NavItem {
  icon?: React.ElementType;
  label: string;
  path: string;
  permissions: string[];
}

/** @deprecated Use `useVisibleNav` instead. */
export function useFilteredNav(
  fallback: NavItem[],
  iconMap: Record<string, React.ElementType> = {}
) {
  const { data: menuItems } = useMenu();
  const { hasPermission, hasAnyPermission, isSuperAdmin } = usePermission();

  return useMemo(() => {
    const fromMenu =
      menuItems?.length && menuItems.length > 0
        ? flattenMenu(menuItems, iconMap)
        : [];

    if (isSuperAdmin) {
      return fromMenu.length >= fallback.length ? fromMenu : fallback;
    }

    const source = fromMenu.length ? fromMenu : fallback;

    return source.filter((item) => {
      if (!item.permissions.length) return true;
      if (item.permissions.length === 1) {
        return hasPermission(item.permissions[0]);
      }
      return hasAnyPermission(item.permissions);
    });
  }, [menuItems, fallback, iconMap, hasPermission, hasAnyPermission, isSuperAdmin]);
}

function flattenMenu(
  items: MenuItemConfig[],
  iconMap: Record<string, React.ElementType>
): NavItem[] {
  return items.flatMap((item) => {
    const mapped: NavItem = {
      icon: item.icon ? iconMap[item.icon] : undefined,
      label: item.label,
      path: item.path,
      permissions: item.permissions ?? [],
    };
    const children = item.children?.length
      ? flattenMenu(item.children, iconMap)
      : [];
    return [mapped, ...children];
  });
}
