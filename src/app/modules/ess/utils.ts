export const maskSensitive = (key: string, value: string) => {
  const lower = key.toLowerCase();
  if (!value) return value;
  if (!["aadhaar", "pan", "accountnumber", "passport"].some((entry) => lower.includes(entry))) {
    return value;
  }
  if (value.length <= 4) return "*".repeat(value.length);
  return `${"*".repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
};

export { buildProfileDiffRows, buildProfileDiffRows as buildDiffRows } from "./profileRequestDiff";

export const isEqualPayload = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const validatePan = (value: string) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value.replace(/\s+/g, "").toUpperCase());

export const validateAadhaar = (value: string) => /^[0-9]{12}$/.test(value.replace(/\s+/g, ""));

export const detectDuplicateValues = (values: string[]) => {
  const clean = values.map((value) => value.trim()).filter(Boolean);
  return new Set(clean).size !== clean.length;
};
