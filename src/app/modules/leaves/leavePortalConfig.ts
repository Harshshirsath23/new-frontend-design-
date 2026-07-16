export type LeavePortalRole = "employee" | "manager";

export function leavePortalBasePath(role: LeavePortalRole): string {
  return role === "manager" ? "/manager/leaves" : "/employee/leaves";
}

/** Derive leave portal base path from the current URL (not auth role). */
export function leavePortalBasePathFromPathname(pathname: string): string {
  return pathname.startsWith("/manager") ? "/manager/leaves" : "/employee/leaves";
}

export function leavePortalTabs(basePath: string) {
  return [
    { label: "Apply Leave", path: `${basePath}/apply` },
    { label: "My Applications", path: `${basePath}/applications` },
    { label: "Holiday Calendar", path: `${basePath}/holidays` },
    { label: "Leave Policy", path: `${basePath}/policy` },
    { label: "Notifications", path: `${basePath}/notifications` },
  ];
}

export function leaveApplyNavTabs(basePath: string) {
  return [
    { label: "Apply", path: `${basePath}/apply` },
    { label: "Pending", path: `${basePath}/applications` },
    { label: "History", path: `${basePath}/applications` },
  ];
}
