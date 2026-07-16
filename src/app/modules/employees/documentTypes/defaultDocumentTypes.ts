import { EMPLOYEE_DOCUMENT_KEYS } from "../../../components/employees/mockData";
import type { DocumentTypeConfig } from "./types";
import type { DocumentTypeConfig } from "./types";
const LABELS: Record<string, string> = {
  panCard: "PAN Card",
  aadhaarCard: "Aadhaar Card",
  resume: "Resume",
  offerLetter: "Offer Letter",
  joiningDocuments: "Joining Documents",
  educationalCertificates: "Educational Certificates",
  salarySlips: "Salary Slips",
  experienceLetters: "Experience Letters",
  passport: "Passport",
  visa: "Visa",
  taxDocuments: "Tax Documents",
  insuranceDocuments: "Insurance Documents",
  relievingLetter: "Relieving Letter",
  appraisalLetters: "Appraisal Letters",
  incrementLetters: "Increment Letters",
  form16: "Form 16",
};

const CATEGORIES: Record<string, string> = {
  panCard: "KYC",
  aadhaarCard: "KYC",
  resume: "Onboarding",
  offerLetter: "Onboarding",
  joiningDocuments: "Onboarding",
  educationalCertificates: "Education",
  salarySlips: "Payroll",
  experienceLetters: "Employment",
  passport: "Travel",
  visa: "Travel",
  taxDocuments: "Tax",
  insuranceDocuments: "Insurance",
  relievingLetter: "Employment",
  appraisalLetters: "HR",
  incrementLetters: "HR",
  form16: "Tax",
};

const FRONT_BACK = new Set(["aadhaarCard"]);
const MULTIPLE = new Set(["joiningDocuments", "educationalCertificates", "salarySlips", "experienceLetters", "insuranceDocuments"]);

/** Form 16 entry (category from Document Category master when published). */
const FORM16_ENTRY: DocumentTypeConfig = {
  id: "form16",
  documentName: "Form 16",
  category: "Form 16",
  uploadType: "single",
  allowedFileTypes: ["pdf"],
  mandatory: false,
  allowEmployeeEdit: false,
  displayOrder: 100,
  status: "Active",
  isSystem: true,
};

export function buildDefaultDocumentTypes(): DocumentTypeConfig[] {
  return [];
}

