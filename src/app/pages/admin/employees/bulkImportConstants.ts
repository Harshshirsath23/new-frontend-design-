/** Bulk import columns — keep in sync with backend bulk_import.py */

export const BULK_IMPORT_TEMPLATE_VERSION = "2.2";

export const BULK_IMPORT_HEADERS = [
  "Employee No",
  "First Name",
  "Last Name",
  "Email",
  "Mobile Number",
  "Date of Birth",
  "Gender",
  "Department",
  "Designation",
  "Employment Type",
  "Work Location",
  "Aadhaar Number",
  "Probation Period Days",
] as const;

// "Date of Joining" is intentionally excluded — it's optional and is left
// blank on the backend when not provided.
export const BULK_IMPORT_REQUIRED_HEADERS = [
  "Employee No",
  "First Name",
  "Last Name",
  "Email",
  "Mobile Number",
  "Date of Birth",
  "Gender",
  "Department",
  "Designation",
  "Employment Type",
  "Work Location",
] as const;

export const BULK_IMPORT_SAMPLE_ROW: Record<string, string> = {
  "Employee No": "EMP2026001",
  "First Name": "John",
  "Last Name": "Doe",
  "Email": "john.doe.import@example.com",
  "Mobile Number": "9123456701",
  "Date of Birth": "1990-05-15",
  "Gender": "Male",
  "Department": "Information Technology",
  "Designation": "Software Engineer",
  "Employment Type": "Permanent",
  "Work Location": "Delhi Office",
  "Aadhaar Number": "123456789012",
  "Probation Period Days": "90",
};
