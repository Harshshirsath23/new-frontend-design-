/**
 * Mock user profiles until backend provides role + reporting manager mapping.
 * Keyed by normalized employee code (e.g. EMP001, EMP005).
 */
export interface MockUserProfile {
  employeeId: string;
  displayName: string;
  department?: string;
  designation?: string;
  isManager: boolean;
  managerId?: string;
  managerName?: string;
}

function norm(code: string): string {
  return code.replace(/-/g, "").toUpperCase();
}

export const MOCK_USER_PROFILES: Record<string, MockUserProfile> = {
  EMP001: {
    employeeId: "EMP-001",
    displayName: "Priya Nair",
    department: "Human Resources",
    designation: "HR Manager",
    isManager: true,
    managerId: "EMP-000",
    managerName: "Vikram Nair",
  },
  EMP005: {
    employeeId: "EMP-005",
    displayName: "Rajesh Kumar",
    department: "Engineering",
    designation: "DevOps Engineer",
    isManager: false,
    managerId: "EMP-001",
    managerName: "Priya Nair",
  },
  EMP007: {
    employeeId: "EMP-007",
    displayName: "Karthik Reddy",
    department: "Executive",
    designation: "Super Admin",
    isManager: true,
    managerId: "EMP-000",
    managerName: "Vikram Nair",
  },
  EMP008: {
    employeeId: "EMP-008",
    displayName: "Anita Sharma",
    department: "Human Resources",
    designation: "HR Admin",
    isManager: true,
    managerId: "EMP-001",
    managerName: "Priya Nair",
  },
};

export function getMockUserProfile(
  employeeCode?: string,
  employeeId?: string
): MockUserProfile | undefined {
  const keys = [employeeCode, employeeId].filter(Boolean) as string[];
  for (const key of keys) {
    const profile = MOCK_USER_PROFILES[norm(key)];
    if (profile) return profile;
  }
  return undefined;
}
