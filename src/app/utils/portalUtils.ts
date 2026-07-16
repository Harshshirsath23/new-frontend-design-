export type EmployeePortal = "admin" | "manager" | "employee";

export function portalFromPathname(pathname: string): EmployeePortal {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/manager")) return "manager";
  return "employee";
}
