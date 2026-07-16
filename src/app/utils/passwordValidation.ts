export interface PasswordPolicyCheck {
  id: string;
  label: string;
  passed: boolean;
}

export function getPasswordPolicyChecks(password: string): PasswordPolicyCheck[] {
  return [
    {
      id: "length",
      label: "At least 8 characters",
      passed: password.length >= 8,
    },
    {
      id: "upper",
      label: "One uppercase letter (A-Z)",
      passed: /[A-Z]/.test(password),
    },
    {
      id: "lower",
      label: "One lowercase letter (a-z)",
      passed: /[a-z]/.test(password),
    },
    {
      id: "digit",
      label: "One number (0-9)",
      passed: /\d/.test(password),
    },
    {
      id: "special",
      label: "One special character (!@#$...)",
      passed: /[^A-Za-z0-9]/.test(password),
    },
  ];
}

export function isPasswordPolicyValid(password: string): boolean {
  if (!password) {
    return false;
  }
  return getPasswordPolicyChecks(password).every((check) => check.passed);
}

export function validatePasswordPolicy(password: string): string | null {
  if (!password) {
    return "Password is required.";
  }
  const failed = getPasswordPolicyChecks(password).find((check) => !check.passed);
  if (!failed) {
    return null;
  }
  return `Password must meet: ${failed.label.toLowerCase()}.`;
}
