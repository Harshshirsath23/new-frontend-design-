import { useQuery } from "@tanstack/react-query";
import api from "@/api/client";
import { useAuthStore } from "@/store/authStore";

/**
 * @deprecated Sidebar nav is driven by `navConfig.ts` + `useVisibleNav`.
 * Do not use this hook for portal sidebars — `/security/auth/menu/` is no longer
 * the source of truth. Kept only for any legacy callers of the menu API.
 */
export interface MenuItemConfig {
  key: string;
  label: string;
  icon?: string;
  path: string;
  permissions?: string[];
  children?: MenuItemConfig[];
}

/** @deprecated Use `useVisibleNav` with `navConfig.ts` instead. */
export function useMenu() {
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin);

  return useQuery({
    queryKey: ["menu", isSuperAdmin],
    queryFn: async () => {
      const res = await api.get<MenuItemConfig[]>("/security/auth/menu/");
      return res.data;
    },
    staleTime: 1000 * 60 * 5,
  });
}
