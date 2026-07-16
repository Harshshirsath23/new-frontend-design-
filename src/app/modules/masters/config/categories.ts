import { z } from "zod";
import { LEAVE_MASTER_CATEGORY } from "../leave";
import { BASE_FIELDS, makeCategory } from "./helpers";
import { shiftMasterValidationSchema } from "./shiftMasterSchema";
import { attendanceStatusValidationSchema } from "./attendanceStatusSchema";
import { attendanceSchemeValidationSchema } from "./attendanceSchemeSchema";
import { attendancePolicyMasterOverrides } from "./attendancePolicyConfig";
import { BRANCH_FIELDS, COMPANY_EXTRA_FIELDS } from "./fieldPresets";
import type { MasterCategoryConfig, MasterFieldConfig, MasterTableColumnConfig } from "../types";

const nameBaseFields: MasterFieldConfig[] = [
  { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code", section: "Basic Details" },
  { key: "name", label: "Name", type: "text", required: true, placeholder: "Enter name", section: "Basic Details" },
  { key: "is_active", label: "Active", type: "boolean", section: "Status" },
];

const labelBaseFields: MasterFieldConfig[] = [
  { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code", section: "Basic Details" },
  { key: "label", label: "Label", type: "text", required: true, placeholder: "Enter label", section: "Basic Details" },
  { key: "is_active", label: "Active", type: "boolean", section: "Status" },
];

const rangeBaseFields: MasterFieldConfig[] = [
  { key: "code", label: "Code", type: "text", placeholder: "Optional code", section: "Basic Details" },
  { key: "label", label: "Label", type: "text", required: true, placeholder: "Enter label", section: "Basic Details" },
  { key: "min_months", label: "Minimum Months", type: "number", required: true, min: 0, section: "Range" },
  { key: "max_months", label: "Maximum Months", type: "number", min: 0, section: "Range" },
  { key: "is_active", label: "Active", type: "boolean", section: "Status" },
];

const sortOrderField: MasterFieldConfig = {
  key: "sort_order",
  label: "Sort Order",
  type: "number",
  defaultValue: 0,
  min: 0,
  section: "Display",
};

const attendanceMatrixLockConfigValidationSchema = z
  .object({
    criteria_name: z.string().trim().min(1, "Criteria Name is required."),
    category: z.enum(["MANUAL_LOCK", "MONTHLY_AUTO_LOCK"]),
    effective_date: z.string().optional().or(z.literal("")),
    from_date: z.string().optional().or(z.literal("")),
    to_date: z.string().optional().or(z.literal("")),
    lock_criteria: z.string().optional().or(z.literal("")),
    is_active: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.category === "MONTHLY_AUTO_LOCK") {
      if (!values.effective_date) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["effective_date"],
          message: "Effective Date is required.",
        });
      }
      return;
    }

    if (!values.from_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["from_date"],
        message: "From Date is required.",
      });
    }
    if (!values.to_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to_date"],
        message: "To Date is required.",
      });
    }
    if (values.from_date && values.to_date && values.from_date > values.to_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to_date"],
        message: "To Date must be greater than or equal to From Date.",
      });
    }
  });

const companyAuditColumns: Array<string | MasterTableColumnConfig> = [
  "code",
  { key: "name", label: "Name", altKeys: ["label"] },
  { key: "is_active", label: "Active", render: "status" },
];

const filterTypeOptions = [
  { value: "STATIC", label: "Static" },
  { value: "DYNAMIC", label: "Dynamic" },
];

const positionChangeTypeOptions = [
  { value: "PROMOTION", label: "Promotion" },
  { value: "TRANSFER", label: "Transfer" },
  { value: "CORRECTION", label: "Correction" },
  { value: "RESTRUCTURE", label: "Restructure" },
  { value: "DEMOTION", label: "Demotion" },
];

const documentSideOptions = [
  { value: "FULL", label: "Full" },
  { value: "FRONT", label: "Front" },
  { value: "BACK", label: "Back" },
  { value: "BOTH", label: "Both" },
];

const boardTypeOptions = [
  { value: "BOARD", label: "Board" },
  { value: "UNIVERSITY", label: "University" },
  { value: "INSTITUTE", label: "Institute" },
  { value: "OTHER", label: "Other" },
];

export const MASTER_CATEGORIES: MasterCategoryConfig[] = [
  makeCategory(
    "employee",
    "Employee Masters",
    [
      "Gender",
      "Salutation",
      "MaritalStatus",
      "Religion",
      "Caste",
      "CasteCategory",
      "MotherTongue",
      "Nationality",
      "BloodGroup",
      "EmployeeType",
      "EmployeeStatus",
      "ResignationType",
      "EmployeeCategory",
      "Designation",
      "Department",
      "Grade",
      "SkillCategory",
      "ShiftGroup",
      "ReportingManagerMapping",
      "OfficeLocation",
      "HeadquarterLocation",
      "LocationType",
      "ProbationPolicy",
      "SeparationMode",
      "PositionChangeReason",
      "DocumentType",
      "DocumentSide",
      "Qualification",
      "EducationLevel",
      "EducationStatus",
      "Board",
      "Specialization",
      "EducationSpecialization",
      "StudyMode",
      "WorkExperienceRange",
      "RelevantExperienceRange",
      "LanguageProficiency",
      "ProficiencyLevel",
      "Language",
      "CertificationBody",
      "CertificationMaster",
      "EmployeeTag",
      "EmployeeNumberSeries",
      "SourceOfHire",
      "SourceOfHireType",
      "TransportType",
      "PayrollStatus",
      "PayrollMode",
      "PayrollGroup",
      "PolicyType",
      "InsuranceType",
      "CoverType",
      "PremiumFrequency",
      "InsuranceCompany",
      "NomineePurpose",
      "Relation",
      "Occupation",
      "Profession",
      "CommunicationChannel",
      "CommunicationTask",
      "EmployeeFilter",
      "ContractStatus",
      "VerificationStatus",
      "ResidentialStatus",
      "PassportCategory",
      "PassportStatus",
      "VisaType",
      "VisaStatus",
    ],
    {
      Gender: { formFields: labelBaseFields },
      Salutation: { formFields: labelBaseFields },
      MaritalStatus: { formFields: labelBaseFields },
      Religion: { formFields: labelBaseFields },
      Caste: { formFields: labelBaseFields },
      CasteCategory: { formFields: labelBaseFields },
      MotherTongue: { formFields: labelBaseFields },
      Nationality: { formFields: labelBaseFields },
      BloodGroup: { formFields: labelBaseFields },
      ReportingManagerMapping: {
        label: "Reporting Manager Mapping",
        formFields: [
          { key: "employee", label: "Manager Employee ID", type: "text", required: true, placeholder: "Enter employee id", section: "Manager" },
          { key: "designation", label: "Designation", type: "select", relationMaster: "Designation", section: "Manager" },
          { key: "department", label: "Department", type: "select", relationMaster: "Department", section: "Manager" },
          { key: "is_primary", label: "Primary Reporting Manager", type: "boolean", defaultValue: true, section: "Rules" },
          { key: "sort_order", label: "Sort Order", type: "number", defaultValue: 0, min: 0, section: "Rules" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          { key: "employee_name", label: "Employee", altKeys: ["manager_name", "employee", "employee_id"] },
          { key: "designation_name", label: "Designation", altKeys: ["designation_title", "designation", "designation_id"] },
          { key: "department_name", label: "Department", altKeys: ["department", "department_id"] },
          { key: "is_primary", label: "Primary", render: "boolean" },
          { key: "sort_order", label: "Sort Order" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      OfficeLocation: {
        label: "Office Location",
        formFields: [
          ...labelBaseFields,
          { key: "country_id", label: "Country", type: "select", relationMaster: "Country", required: true, section: "Address" },
          { key: "state_id", label: "State", type: "select", relationMaster: "State", required: true, section: "Address" },
          { key: "city_id", label: "City", type: "select", relationMaster: "City", required: true, section: "Address" },
          { key: "address_line1", label: "Address Line 1", type: "text", section: "Address" },
          { key: "address_line2", label: "Address Line 2", type: "text", section: "Address" },
          { key: "pincode", label: "Pincode", type: "text", section: "Address" },
          { key: "timezone", label: "Timezone", type: "text", defaultValue: "Asia/Kolkata", section: "Settings" },
          { key: "is_headquarter", label: "Headquarter", type: "boolean", defaultValue: false, section: "Settings" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Office Location", altKeys: ["name"] },
          { key: "city", label: "City", altKeys: ["city_name"] },
          { key: "state", label: "State", altKeys: ["state_name"] },
          { key: "country", label: "Country", altKeys: ["country_name"] },
          { key: "timezone", label: "Timezone" },
          { key: "is_headquarter", label: "HQ", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      HeadquarterLocation: {
        formFields: [
          ...labelBaseFields,
          { key: "country_id", label: "Country", type: "select", relationMaster: "Country", required: true, section: "Address" },
          { key: "state_id", label: "State", type: "select", relationMaster: "State", required: true, section: "Address" },
          { key: "city_id", label: "City", type: "select", relationMaster: "City", required: true, section: "Address" },
          { key: "address_line1", label: "Address Line 1", type: "text", section: "Address" },
          { key: "address_line2", label: "Address Line 2", type: "text", section: "Address" },
          { key: "pincode", label: "Pincode", type: "text", section: "Address" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Headquarter Location", altKeys: ["name"] },
          { key: "city", label: "City", altKeys: ["city_name"] },
          { key: "state", label: "State", altKeys: ["state_name"] },
          { key: "country", label: "Country", altKeys: ["country_name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Designation: {
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter designation code", section: "Basic Details" },
          { key: "title", label: "Title", type: "text", required: true, placeholder: "Enter designation title", section: "Basic Details" },
          { key: "grade", label: "Grade", type: "select", relationMaster: "Grade", section: "Mapping" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "title", label: "Title", altKeys: ["label", "name"] },
          { key: "grade", label: "Grade", altKeys: ["grade_name", "grade_label"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Department: {
        parentFieldKey: "parent_department",
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter department code", section: "Basic Details" },
          { key: "name", label: "Name", type: "text", required: true, placeholder: "Enter department name", section: "Basic Details" },
          { key: "parent_department", label: "Parent Department", type: "select", relationMaster: "Department", section: "Hierarchy" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "parent_department", label: "Parent Department", altKeys: ["parent_department_name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Grade: {
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "L1 / L2 / SENIOR", section: "Basic Details" },
          { key: "label", label: "Label", type: "text", required: true, placeholder: "Enter grade label", section: "Basic Details" },
          { key: "level_number", label: "Level Number", type: "number", min: 1, section: "Ordering" },
          { key: "seniority_level", label: "Seniority Level", type: "text", placeholder: "Junior / Mid / Senior / Lead", section: "Classification" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label / Name", altKeys: ["name"] },
          { key: "level_number", label: "Level" },
          { key: "seniority_level", label: "Seniority" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      ShiftGroup: {
        label: "Shift Group",
        formFields: [
          { key: "shift_type_id", label: "Shift Type", type: "select", relationMaster: "ShiftType", section: "Shift Type" },
          { key: "code", label: "Code", type: "text", required: true, placeholder: "GEN / DAY / NITE", section: "Basic Details" },
          { key: "name", label: "Name", type: "text", required: true, placeholder: "Enter shift name", section: "Basic Details" },
          { key: "start_time", label: "Start Time", type: "time", required: true, section: "Timing" },
          { key: "end_time", label: "End Time", type: "time", required: true, section: "Timing" },
          { key: "grace_in_minutes", label: "Grace In Minutes", type: "number", defaultValue: 0, min: 0, section: "Timing" },
          { key: "grace_out_minutes", label: "Grace Out Minutes", type: "number", defaultValue: 0, min: 0, section: "Timing" },
          { key: "break_minutes", label: "Break Minutes", type: "number", defaultValue: 60, min: 0, section: "Timing" },
          { key: "weekly_off_days", label: "Weekly Off Days", type: "text", placeholder: "SAT,SUN", section: "Weekly Off" },
          { key: "is_overnight", label: "Overnight Shift", type: "boolean", defaultValue: false, section: "Rules" },
          { key: "is_flexible", label: "Flexible Shift", type: "boolean", defaultValue: false, section: "Rules" },
          { key: "ot_applicable", label: "OT Applicable", type: "boolean", defaultValue: true, section: "Rules" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "shift_type_id", label: "Shift Type", altKeys: ["shift_type_name", "shift_type"] },
          { key: "start_time", label: "Start" },
          { key: "end_time", label: "End" },
          { key: "weekly_off_days", label: "Weekly Off" },
          { key: "ot_applicable", label: "OT", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Qualification: { label: "Education Qualification" },
      Board: {
        formFields: [
          ...labelBaseFields,
          { key: "board_type", label: "Board Type", type: "select", options: boardTypeOptions, required: true, section: "Classification" },
          { key: "country_id", label: "Country", type: "select", relationMaster: "Country", section: "Classification" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label / Name", altKeys: ["name"] },
          { key: "board_type", label: "Board Type" },
          { key: "country_id", label: "Country", altKeys: ["country_name", "country"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Specialization: {
        formFields: [
          ...labelBaseFields,
          { key: "category", label: "Category", type: "text", placeholder: "Engineering / Management", section: "Classification" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label / Name", altKeys: ["name"] },
          { key: "category", label: "Category" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      EducationSpecialization: {
        formFields: [
          { key: "education_level_id", label: "Education Level", type: "select", relationMaster: "EducationLevel", required: true, section: "Education Level" },
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter specialization code", section: "Basic Details" },
          { key: "label", label: "Label", type: "text", required: true, placeholder: "Enter specialization name", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label / Name", altKeys: ["name"] },
          { key: "education_level_id", label: "Education Level", altKeys: ["education_level_name", "education_level"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Language: {
        formFields: [
          ...labelBaseFields,
          { key: "iso_639_2_code", label: "ISO 639-2 Code", type: "text", required: true, placeholder: "eng", section: "Language Code" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Language", altKeys: ["name"] },
          { key: "iso_639_2_code", label: "ISO 639-2" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      LanguageProficiency: {
        formFields: [
          ...labelBaseFields,
          { key: "level_order", label: "Level Order", type: "number", required: true, min: 1, max: 10, section: "Ordering" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "level_order", label: "Level Order" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      ProficiencyLevel: { formFields: labelBaseFields },
      NomineePurpose: { formFields: labelBaseFields },
      Relation: {
        formFields: [
          ...labelBaseFields,
          { key: "is_dependent", label: "Dependent Relation", type: "boolean", defaultValue: false, section: "Rules" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Relation", altKeys: ["name"] },
          { key: "is_dependent", label: "Dependent", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Occupation: { formFields: labelBaseFields },
      Profession: { formFields: labelBaseFields },
      CommunicationChannel: { formFields: labelBaseFields },
      CommunicationTask: { formFields: labelBaseFields },
      DocumentType: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
          { key: "is_expiry_required", label: "Expiry Required", type: "boolean", defaultValue: false, section: "Rules" },
          { key: "is_number_required", label: "Number Required", type: "boolean", defaultValue: true, section: "Rules" },
          { key: "sides_required", label: "Sides Required", type: "select", options: documentSideOptions, section: "Rules" },
          { key: "max_attachments", label: "Max Attachments", type: "number", defaultValue: 2, min: 1, section: "Rules" },
          { key: "is_identity_verifiable", label: "Identity Verifiable", type: "boolean", defaultValue: false, section: "Identity Verification" },
          { key: "identity_code", label: "Identity Code", type: "text", section: "Identity Verification" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Document Type", altKeys: ["name"] },
          { key: "sides_required", label: "Sides" },
          { key: "max_attachments", label: "Max Files" },
          { key: "is_identity_verifiable", label: "Verifiable", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      DocumentSide: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
          { key: "is_mandatory", label: "Mandatory", type: "boolean", defaultValue: true, section: "Rules" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Document Side", altKeys: ["name"] },
          { key: "is_mandatory", label: "Mandatory", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      EmployeeType: { formFields: labelBaseFields },
      ResignationType: { formFields: labelBaseFields },
      EmployeeCategory: { formFields: labelBaseFields },
      SourceOfHire: { formFields: labelBaseFields },
      SourceOfHireType: {
        formFields: [
          ...labelBaseFields,
          { key: "is_internal", label: "Internal Source", type: "boolean", defaultValue: false, section: "Classification" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "is_internal", label: "Internal", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      PayrollStatus: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "description", label: "Description" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      PayrollMode: { formFields: labelBaseFields },
      PayrollGroup: { formFields: labelBaseFields },
      TransportType: { formFields: labelBaseFields },
      PolicyType: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "description", label: "Description" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      InsuranceType: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
          { key: "is_group_policy", label: "Group Policy", type: "boolean", defaultValue: false, section: "Rules" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "is_group_policy", label: "Group Policy", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      CoverType: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
          { key: "is_family_based", label: "Family Based", type: "boolean", defaultValue: false, section: "Rules" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "is_family_based", label: "Family Based", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      PremiumFrequency: {
        formFields: [
          ...labelBaseFields,
          { key: "months_interval", label: "Months Interval", type: "number", required: true, min: 1, max: 12, section: "Frequency" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "months_interval", label: "Months Interval" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      InsuranceCompany: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
          { key: "irdai_code", label: "IRDAI Code", type: "text", section: "Regulatory" },
          { key: "registration_no", label: "Registration No", type: "text", section: "Regulatory" },
          { key: "country_id", label: "Country", type: "select", relationMaster: "Country", section: "Regulatory" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "irdai_code", label: "IRDAI Code" },
          { key: "registration_no", label: "Registration No" },
          { key: "country", label: "Country", altKeys: ["country_name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      EmployeeStatus: {
        label: "Employment Status",
        formFields: [
          ...labelBaseFields,
          { key: "is_terminal", label: "Terminal Status", type: "boolean", defaultValue: false, section: "Lifecycle" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "is_terminal", label: "Terminal", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      WorkExperienceRange: {
        label: "Experience Level",
        formFields: rangeBaseFields,
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "min_months", label: "Min Months" },
          { key: "max_months", label: "Max Months" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      RelevantExperienceRange: {
        formFields: rangeBaseFields,
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "min_months", label: "Min Months" },
          { key: "max_months", label: "Max Months" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      CertificationMaster: { label: "Certification Masters" },
      SeparationMode: {
        label: "Exit Reason",
        formFields: [
          ...nameBaseFields,
          { key: "is_voluntary", label: "Voluntary", type: "boolean", defaultValue: false, section: "Flags" },
          { key: "is_terminal", label: "Terminal Status", type: "boolean", defaultValue: true, section: "Flags" },
          sortOrderField,
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "is_voluntary", label: "Voluntary", render: "boolean" },
          { key: "is_terminal", label: "Terminal", render: "boolean" },
          { key: "sort_order", label: "Sort Order" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      PositionChangeReason: {
        formFields: [
          ...nameBaseFields,
          {
            key: "change_type",
            label: "Change Type",
            type: "select",
            required: true,
            options: positionChangeTypeOptions,
            section: "Position Change",
          },
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "change_type", label: "Change Type" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      EmployeeFilter: {
        formFields: [
          ...nameBaseFields,
          {
            key: "filter_type",
            label: "Filter Type",
            type: "select",
            required: true,
            options: filterTypeOptions,
            section: "Filter Rules",
          },
          { key: "description", label: "Description", type: "textarea", section: "Filter Rules" },
          { key: "is_system", label: "System Filter", type: "boolean", defaultValue: false, section: "Flags" },
          { key: "member_count", label: "Member Count", type: "number", defaultValue: 0, min: 0, section: "Filter Rules" },
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "filter_type", label: "Filter Type" },
          { key: "member_count", label: "Members" },
          { key: "is_system", label: "System", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      ContractStatus: {
        formFields: [
          ...nameBaseFields,
          { key: "display_color", label: "Display Color", type: "color", section: "Display" },
          { key: "is_terminal", label: "Terminal Status", type: "boolean", defaultValue: false, section: "Flags" },
          sortOrderField,
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "display_color", label: "Color" },
          { key: "is_terminal", label: "Terminal", render: "boolean" },
          { key: "sort_order", label: "Sort Order" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      VerificationStatus: {
        formFields: [
          ...nameBaseFields,
          { key: "is_positive", label: "Positive Status", type: "boolean", defaultValue: false, section: "Flags" },
          { key: "is_terminal", label: "Terminal Status", type: "boolean", defaultValue: false, section: "Flags" },
          sortOrderField,
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "is_positive", label: "Positive", render: "boolean" },
          { key: "is_terminal", label: "Terminal", render: "boolean" },
          { key: "sort_order", label: "Sort Order" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      ResidentialStatus: {
        formFields: [
          ...nameBaseFields,
          { key: "tax_regime_note", label: "Tax Regime Note", type: "textarea", section: "Tax" },
        ],
        listColumns: companyAuditColumns,
      },
      PassportCategory: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "description", label: "Description" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      PassportStatus: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "description", label: "Description" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      VisaType: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "description", label: "Description" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      VisaStatus: {
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Label", altKeys: ["name"] },
          { key: "description", label: "Description" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
    },
  ),
  makeCategory(
    "attendance",
    "Attendance Masters",
    [
      "Shift",
      "ShiftType",
      // TODO: Temporarily disabled Shift Rotation Master. Will be re-enabled after completing the execution layer.
      // "ShiftRotation",
      "AttendanceStatus",
      "AttendanceTrackingMode",
      "AttendanceScheme",
      "AttendancePolicy",
      "AttendanceMatrixLockConfig",
    ],
    {

      Shift: {
        label: "Shift Master",
        apiName: "ShiftMaster",
        validationSchema: shiftMasterValidationSchema,
        formFields: [
          { key: "code", label: "Shift Code", type: "text", required: true, placeholder: "e.g. GEN, NITE, MORN", section: "Basic Details" },
          { key: "name", label: "Shift Name", type: "text", required: true, placeholder: "e.g. General Shift", section: "Basic Details" },
          { key: "shift_type", label: "Shift Type", type: "select", relationMaster: "AttendanceShiftType", required: true, section: "Basic Details" },
          { key: "start_time", label: "Start Time", type: "time", required: true, section: "Timing" },
          { key: "end_time", label: "End Time", type: "time", required: true, section: "Timing" },
          { key: "total_mins", label: "Total Minutes", type: "number", required: true, min: 60, max: 1440, defaultValue: 480, section: "Timing" },
          { key: "grace_mins", label: "Grace Minutes", type: "number", min: 0, max: 60, defaultValue: 0, section: "Timing" },
          { key: "half_day_mins", label: "Half-Day Minutes", type: "number", min: 60, max: 720, defaultValue: 240, section: "Thresholds" },
          { key: "full_day_mins", label: "Full-Day Minutes", type: "number", min: 120, max: 1440, defaultValue: 480, section: "Thresholds" },
          { key: "ot_after_mins", label: "OT After Minutes", type: "number", min: 0, max: 1440, defaultValue: 480, section: "Overtime" },
          {
            key: "weekly_off_days",
            label: "Weekly Off Days",
            type: "multiselect",
            section: "Weekly Off",
            options: [
              { value: "SUN", label: "Sunday" },
              { value: "MON", label: "Monday" },
              { value: "TUE", label: "Tuesday" },
              { value: "WED", label: "Wednesday" },
              { value: "THU", label: "Thursday" },
              { value: "FRI", label: "Friday" },
              { value: "SAT", label: "Saturday" },
            ],
          },
          {
            key: "half_day_enabled",
            label: "Enable Half-Day",
            type: "boolean",
            defaultValue: false,
            section: "Half-Day Working Day",
          },
          {
            key: "half_day_day",
            label: "Half-Day Day",
            type: "select",
            section: "Half-Day Working Day",
            disabledWhen: { field: "half_day_enabled", equals: false },
            options: [
              { value: "MONDAY", label: "Monday" },
              { value: "TUESDAY", label: "Tuesday" },
              { value: "WEDNESDAY", label: "Wednesday" },
              { value: "THURSDAY", label: "Thursday" },
              { value: "FRIDAY", label: "Friday" },
              { value: "SATURDAY", label: "Saturday" },
              { value: "SUNDAY", label: "Sunday" },
            ],
          },
          {
            key: "half_day_session",
            label: "Half-Day Session",
            type: "select",
            section: "Half-Day Working Day",
            disabledWhen: { field: "half_day_enabled", equals: false },
            options: [
              { value: "FIRST_HALF", label: "First Half" },
              { value: "SECOND_HALF", label: "Second Half" },
            ],
          },
          { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
        ],
        formBehaviors: [
          {
            when: { field: "half_day_enabled", equals: false },
            set: { half_day_day: undefined, half_day_session: undefined },
          },
        ],
        listColumns: [
          { key: "code", label: "Code" },
          { key: "name", label: "Shift Name" },
          { key: "shift_type_label", label: "Shift Type", altKeys: ["shift_type"] },
          { key: "start_time", label: "Start" },
          { key: "end_time", label: "End" },
          { key: "total_mins", label: "Total Mins" },
          { key: "grace_mins", label: "Grace Mins" },
          { key: "weekly_off_days", label: "Weekly Off" },
          { key: "half_day_day", label: "Half-Day" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      ShiftType: {
        label: "Shift Type",
        searchPlaceholder: "Search by code or shift type name",
        formFields: [
          { key: "code", label: "Shift Type Code", type: "text", required: true, placeholder: "Enter shift type code", section: "Basic Details" },
          { key: "name", label: "Shift Type Name", type: "text", required: true, placeholder: "Enter shift type name", section: "Basic Details" },
          { key: "description", label: "Description", type: "textarea", placeholder: "Explain the purpose of this shift type", section: "Details" },
          { key: "sort_order", label: "Display Order", type: "number", defaultValue: 0, min: 0, section: "Display" },
          { key: "is_active", label: "Status", type: "boolean", defaultValue: true, section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "name", label: "Shift Type Name", altKeys: ["label"] },
          { key: "sort_order", label: "Display Order", sortable: true },
          { key: "is_active", label: "Status", render: "status" },
        ],
      },
      // TODO: Temporarily disabled Shift Rotation Master. Will be re-enabled after completing the execution layer.
      // ShiftRotation: {
      //   label: "Shift Rotation",
      //   searchPlaceholder: "Search by Code, Label, Rotation Type",
      //   formFields: [
      //     { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code", section: "Basic Details" },
      //     { key: "rotation_type", label: "Rotation Type", type: "select", required: true, options: [{ value: "CYCLIC", label: "Cyclic Rotation" }, { value: "FIXED", label: "Fixed Rotation" }, { value: "RANDOM", label: "Random Rotation" }], section: "Basic Details" },
      //     { key: "label", label: "Label / Name", type: "text", required: true, placeholder: "Enter label", section: "Basic Details" },
      //     { key: "pattern_string", label: "Pattern", type: "textarea", required: true, placeholder: "Enter pattern as JSON array", section: "Basic Details" },
      //     { key: "rotation_start_date", label: "Rotation Start Date", type: "date", required: true, section: "Rotation Configuration" },
      //     { key: "cycle_length_days", label: "Cycle Length (Days)", type: "number", required: true, min: 1, section: "Rotation Configuration" },
      //     { key: "priority", label: "Priority", type: "number", defaultValue: 0, section: "Rotation Configuration" },
      //     { key: "max_preview_days", label: "Maximum Preview Days", type: "number", defaultValue: 365, section: "Rotation Configuration" },
      //     { key: "is_default", label: "Default Rotation", type: "boolean", defaultValue: false, section: "Settings" },
      //     { key: "override_existing", label: "Override Existing", type: "boolean", defaultValue: false, section: "Settings" },
      //     { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Settings" },
      //   ],
      //   listColumns: [
      //     { key: "code", label: "Code" },
      //     { key: "label", label: "Label" },
      //     { key: "rotation_type", label: "Rotation Type" },
      //     { key: "cycle_length_days", label: "Cycle Length" },
      //     { key: "is_active", label: "Active", render: "status" },
      //   ],
      //   transformPayload: (payload: any) => {
      //     // Send pattern instead of pattern_string
      //     const p = { ...payload };
      //     p.pattern = p.pattern_string;
      //     delete p.pattern_string;
      //     return p;
      //   },
      // },
      AttendanceStatus: {
        label: "Attendance Status",
        validationSchema: attendanceStatusValidationSchema,
        formFields: [
          { key: "code", label: "Attendance Status Code", type: "text", required: true, placeholder: "PRESENT", section: "Basic Details" },
          { key: "label", label: "Attendance Status Name / Label", type: "text", required: true, placeholder: "Present", section: "Basic Details" },
          { key: "is_paid", label: "Paid Status", type: "boolean", defaultValue: true, section: "Attendance Behaviour" },
          { key: "counts_as_present", label: "Counts as Present", type: "boolean", defaultValue: false, section: "Attendance Behaviour" },
          { key: "requires_regularization", label: "Requires Regularization", type: "boolean", defaultValue: false, section: "Attendance Behaviour" },
          { key: "display_order", label: "Display Order", type: "number", required: true, min: 1, section: "Display Settings" },
          { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Name" },
          { key: "is_paid", label: "Paid", render: "boolean" },
          { key: "counts_as_present", label: "Counts Present", render: "boolean" },
          { key: "requires_regularization", label: "Needs Reg.", render: "boolean" },
          { key: "display_order", label: "Display Order" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      AttendanceTrackingMode: {
        label: "Attendance Tracking Mode",
        searchPlaceholder: "Search by code or label",
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "e.g. BIOMETRIC, MOBILE, WEB", section: "Basic Details" },
          { key: "label", label: "Label / Name", type: "text", required: true, placeholder: "e.g. Biometric, Mobile", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
        ],
        listColumns: [
          { key: "code", label: "Code" },
          { key: "label", label: "Name", altKeys: ["name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      AttendanceScheme: {
        label: "Attendance Scheme",
        validationSchema: attendanceSchemeValidationSchema,
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code", section: "Basic Details" },
          { key: "name", label: "Label / Name", type: "text", required: true, placeholder: "Enter label", section: "Basic Details" },
          {
            key: "attendance_policy_id",
            label: "Attendance Policy",
            type: "select",
            required: true,
            section: "Basic Details",
            relationMaster: "AttendancePolicy",
            relationLabelKey: "name",
          },
          { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
        ],
        listColumns: [
          { key: "code", label: "Code" },
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "attendance_policy_name", label: "Attendance Policy", altKeys: ["attendance_policy"] },
          { key: "is_active", label: "Status", render: "status" },
        ],
      },
      AttendancePolicy: attendancePolicyMasterOverrides,
      AttendanceMatrixLockConfig: {
        label: "Attendance Matrix Lock Configuration",
        searchPlaceholder: "Search by criteria, lock type, or dates",
        validationSchema: attendanceMatrixLockConfigValidationSchema,
        formFields: [
          { key: "criteria_name", label: "Criteria Name", type: "text", required: true, placeholder: "Month End Lock", section: "Basic Details" },
          {
            key: "category",
            label: "Lock Type",
            type: "select",
            required: true,
            options: [
              { value: "MANUAL_LOCK", label: "Manual Lock" },
              { value: "MONTHLY_AUTO_LOCK", label: "Monthly Auto Lock" },
            ],
            section: "Basic Details",
          },
          { key: "effective_date", label: "Effective Date", type: "date", section: "Monthly Auto Lock", hiddenWhen: { field: "category", notEquals: "MONTHLY_AUTO_LOCK" } },
          { key: "from_date", label: "From Date", type: "date", section: "Manual Lock", hiddenWhen: { field: "category", notEquals: "MANUAL_LOCK" } },
          { key: "to_date", label: "To Date", type: "date", section: "Manual Lock", hiddenWhen: { field: "category", notEquals: "MANUAL_LOCK" } },
          { key: "lock_criteria", label: "Lock Criteria", type: "textarea", placeholder: "Optional rule description", section: "Rules" },
          { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
        ],
        listColumns: [
          { key: "criteria_name", label: "Criteria Name" },
          { key: "category", label: "Lock Type" },
          { key: "effective_date", label: "Effective Date" },
          { key: "from_date", label: "From Date" },
          { key: "to_date", label: "To Date" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
    },
  ),
  LEAVE_MASTER_CATEGORY,
  makeCategory(
    "payroll",
    "Payroll Masters",
    [
      "PayComponentGroup",
      "PayComponent",
      "Band",
      "TaxRegime",
      "ReimbursementType",
      "PfScheme",
      "EsiScheme",
      "BonusRule",
      "DeductionType",
      "LoanType",
      "PayrollCycle",
      "SalaryStructure",
      "SalaryStructureComponent",
      "Bank",
      "PayrollApprovalWorkflow",
      "TdsSection",
      "ArrearType",
      "StatutoryComponent",
      "PtStateSlab",
      "LwfSlab",
      "LabourRegisterType",
      "BankStatus",
      "AccountType",
      "PaymentType",
    ],
    {
      PayComponentGroup: {
        label: "Salary Components",
        formFields: [...BASE_FIELDS, { key: "is_earning", label: "Is Earning", type: "boolean" }],
      },
      PayComponent: {
        formFields: [...BASE_FIELDS, { key: "pay_component_group", label: "Component Group", type: "select", relationMaster: "PayComponentGroup" }],
      },
      Band: { label: "Pay Grades" },
      PfScheme: { label: "PF Settings" },
      EsiScheme: { label: "ESI Settings" },
      SalaryStructure: { label: "Salary Structures" },
      Bank: { label: "Bank Master" },
    },
  ),
  makeCategory(
    "organization",
    "Organization Masters",
    [
      "Company",
      "Branch",
      "BusinessUnit",
      "DepartmentDivision",
      "CostCenter",
      "ProfitCenter",
      "Region",
      "Zone",
      "Country",
      "State",
      "City",
      "ProductionCell",
      "Floor",
      "SeatingZone",
      "Extension",
      "Batch",
      "Cab",
      "Route",
      "Client",
      "SupportToClientList",
      "Building",
      "Team",
      "EmployeeDocumentName",
      "DocumentCategory",
      "DocumentFileType",
    ],
    {
      Company: { formFields: COMPANY_EXTRA_FIELDS, listColumns: ["code", "label", "pan", "gstin"] },
      Branch: { formFields: BRANCH_FIELDS },
      BusinessUnit: { formFields: nameBaseFields },
      DepartmentDivision: {
        label: "Division",
        formFields: [
          { key: "department_id", label: "Department", type: "select", relationMaster: "Department", required: true, section: "Mapping" },
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter division code", section: "Basic Details" },
          { key: "label", label: "Division Name", type: "text", required: true, placeholder: "Enter division name", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Division Name", altKeys: ["name"] },
          { key: "department_name", label: "Department", altKeys: ["department", "department_id"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      CostCenter: { formFields: nameBaseFields },
      ProfitCenter: { formFields: nameBaseFields },
      State: {
        parentFieldKey: "country_id",
        formFields: [
          { key: "country_id", label: "Country", type: "select", relationMaster: "Country", required: true, section: "Location" },
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter state code", section: "Basic Details" },
          { key: "label", label: "State Name", type: "text", required: true, placeholder: "Enter state name", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "State Name", altKeys: ["name"] },
          { key: "country", label: "Country", altKeys: ["country_name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      City: {
        parentFieldKey: "state_id",
        formFields: [
          { key: "state_id", label: "State", type: "select", relationMaster: "State", required: true, section: "Location" },
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter city code", section: "Basic Details" },
          { key: "label", label: "City Name", type: "text", required: true, placeholder: "Enter city name", section: "Basic Details" },
          { key: "pincode", label: "Pincode", type: "text", placeholder: "Enter pincode", section: "Location" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "City Name", altKeys: ["name"] },
          { key: "state", label: "State", altKeys: ["state_name"] },
          { key: "pincode", label: "Pincode" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Country: {
        formFields: [
          { key: "code", label: "ISO Alpha-2 Code", type: "text", required: true, placeholder: "IN", section: "ISO Details" },
          { key: "iso3_code", label: "ISO Alpha-3 Code", type: "text", required: true, placeholder: "IND", section: "ISO Details" },
          { key: "numeric_code", label: "Numeric Code", type: "number", min: 1, section: "ISO Details" },
          { key: "label", label: "Country Name", type: "text", required: true, placeholder: "Enter country name", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "iso3_code", label: "ISO3" },
          { key: "numeric_code", label: "Numeric" },
          { key: "label", label: "Country Name", altKeys: ["name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      HeadquarterLocation: {
        formFields: [
          ...labelBaseFields,
          { key: "country_id", label: "Country", type: "select", relationMaster: "Country", required: true, section: "Address" },
          { key: "state_id", label: "State", type: "select", relationMaster: "State", required: true, section: "Address" },
          { key: "city_id", label: "City", type: "select", relationMaster: "City", required: true, section: "Address" },
          { key: "address_line1", label: "Address Line 1", type: "text", section: "Address" },
          { key: "address_line2", label: "Address Line 2", type: "text", section: "Address" },
          { key: "pincode", label: "Pincode", type: "text", section: "Address" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Location", altKeys: ["name"] },
          { key: "city", label: "City", altKeys: ["city_name"] },
          { key: "state", label: "State", altKeys: ["state_name"] },
          { key: "country", label: "Country", altKeys: ["country_name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      OfficeLocation: {
        label: "Work Location",
        formFields: [
          ...labelBaseFields,
          { key: "country_id", label: "Country", type: "select", relationMaster: "Country", required: true, section: "Address" },
          { key: "state_id", label: "State", type: "select", relationMaster: "State", required: true, section: "Address" },
          { key: "city_id", label: "City", type: "select", relationMaster: "City", required: true, section: "Address" },
          { key: "address_line1", label: "Address Line 1", type: "text", section: "Address" },
          { key: "address_line2", label: "Address Line 2", type: "text", section: "Address" },
          { key: "pincode", label: "Pincode", type: "text", section: "Address" },
          { key: "timezone", label: "Timezone", type: "text", defaultValue: "Asia/Kolkata", section: "Settings" },
          { key: "is_headquarter", label: "Headquarter", type: "boolean", defaultValue: false, section: "Settings" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Location", altKeys: ["name"] },
          { key: "city", label: "City", altKeys: ["city_name"] },
          { key: "timezone", label: "Timezone" },
          { key: "is_headquarter", label: "HQ", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      ProductionCell: {
        formFields: [
          ...labelBaseFields,
          { key: "office_location", label: "Office Location", type: "select", relationMaster: "OfficeLocation", required: true, section: "Mapping" },
          { key: "department", label: "Department", type: "select", relationMaster: "Department", section: "Mapping" },
          { key: "capacity", label: "Capacity", type: "number", min: 1, section: "Mapping" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Cell", altKeys: ["name"] },
          { key: "office_location", label: "Office Location", altKeys: ["office_location_name"] },
          { key: "department", label: "Department", altKeys: ["department_name"] },
          { key: "capacity", label: "Capacity" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Floor: {
        label: "Floor / Wing",
        formFields: [
          { key: "office_location", label: "Office Location", type: "select", relationMaster: "OfficeLocation", section: "Mapping" },
          { key: "floor_number", label: "Floor Number", type: "number", required: true, section: "Basic Details" },
          { key: "label", label: "Floor Label", type: "text", required: true, placeholder: "Enter floor label", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          { key: "label", label: "Floor", altKeys: ["name"] },
          { key: "floor_number", label: "Floor Number" },
          { key: "office_location", label: "Office Location", altKeys: ["office_location_name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      LocationType: { formFields: labelBaseFields },
      Route: {
        label: "Route",
        formFields: labelBaseFields,
        listColumns: [
          "code",
          { key: "label", label: "Route Name", altKeys: ["name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Client: {
        label: "Client",
        formFields: labelBaseFields,
        listColumns: [
          "code",
          { key: "label", label: "Client Name", altKeys: ["name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      SupportToClientList: {
        label: "Support To Client List",
        formFields: labelBaseFields,
        listColumns: [
          "code",
          { key: "label", label: "Support To Client", altKeys: ["name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Building: {
        label: "Building",
        formFields: labelBaseFields,
        listColumns: [
          "code",
          { key: "label", label: "Building Name", altKeys: ["name"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Team: {
        label: "Team",
        formFields: [
          { key: "department_id", label: "Department", type: "select", relationMaster: "Department", section: "Mapping" },
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter team code", section: "Basic Details" },
          { key: "name", label: "Team Name", type: "text", required: true, placeholder: "Enter team name", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "name", label: "Team Name", altKeys: ["label"] },
          { key: "department_name", label: "Department", altKeys: ["department", "department_id"] },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      EmployeeDocumentName: {
        label: "Employee Document Name Master",
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code", section: "Basic Details" },
          { key: "name", label: "Name", type: "text", required: true, placeholder: "Enter name", section: "Basic Details" },
          { key: "is_required", label: "Required", type: "checkbox", defaultValue: false, section: "Status" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          { key: "name", label: "Name", altKeys: ["label"] },
          { key: "is_required", label: "Required", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      DocumentCategory: {
        label: "Document Category Master",
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code", section: "Basic Details" },
          { key: "label", label: "Label", type: "text", required: true, placeholder: "Enter label", section: "Basic Details" },
          { key: "is_visible", label: "Show as Tab", type: "checkbox", defaultValue: true, section: "Status" },
          { key: "show_to_employee", label: "Show to Employee", type: "checkbox", defaultValue: false, section: "Status" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          "label",
          { key: "is_visible", label: "Show as Tab", render: "boolean" },
          { key: "show_to_employee", label: "Show to Employee", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      DocumentFileType: {
        label: "Document File Type Master",
        formFields: [
          { key: "code", label: "Code", type: "text", required: true, placeholder: "PDF", section: "Basic Details" },
          { key: "label", label: "Label", type: "text", required: true, placeholder: "PDF", section: "Basic Details" },
          { key: "extension", label: "Extension", type: "text", required: true, placeholder: ".pdf", section: "Basic Details" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          "code",
          "label",
          { key: "extension", label: "Extension" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
    },
  ),
  makeCategory(
    "recruitment",
    "Recruitment Masters",
    [
      "JobFunction",
      "InterviewRound",
      "CandidateSource",
      "OfferStatus",
      "PipelineStage",
      "OfferTemplate",
      "InterviewPanel",
      "RejectionReason",
      "SkillAssessmentType",
      "JobLevel",
    ],
    {
      JobFunction: { label: "Job Role" },
      InterviewRound: { label: "Interview Type" },
      CandidateSource: { label: "Hiring Source" },
      OfferStatus: { label: "Candidate Status" },
      PipelineStage: { label: "Recruitment Stage" },
    },
  ),
  makeCategory(
    "performance",
    "Performance Masters",
    [
      "KpiLibrary",
      "GoalCategory",
      "AppraisalCycle",
      "CompetencyGroup",
      "Competency",
      "RatingScale",
      "FeedbackTemplate",
      "KraLibrary",
      "PerformanceBand",
    ],
    {
      KpiLibrary: { label: "KPI Templates" },
      AppraisalCycle: { label: "Review Cycles" },
      CompetencyGroup: { label: "Competency Types" },
    },
  ),
  makeCategory(
    "training-asset",
    "Training & Asset Masters",
    [
      "TrainingCategory",
      "TrainingMode",
      "TrainerType",
      "Course",
      "AssetCategory",
      "AssetCondition",
      "AssetStatus",
      "AssetType",
      "AssetAllocationType",
      "Vendor",
    ],
    {
      AssetCondition: { label: "Asset Condition" },
      AssetStatus: { label: "Asset Status" },
      Vendor: { label: "Vendor Master" },
    },
  ),
  makeCategory(
    "workflow-security",
    "Workflow & Security Masters",
    [
      "WorkflowType",
      "SystemRole",
      "DefaultRole",
      "Permission",
      "NotificationTemplate",
      "EscalationType",
      "AuditEventType",
      "PasswordPolicy",
      "SessionPolicy",
      "NotificationChannel",
      "NotificationTrigger",
      "ApprovalAction",
      "MenuItem",
      "DataScopeType",
      "BulletinCategory",
      "PolicyCategory",
      "FormCategory",
      "ImportType",
      "LetterApprovalType",
      "ClearanceItemType",
      "CounterParty",
      "AuthorizedSignatory",
    ],
    {
      WorkflowType: { label: "Approval Workflow" },
      SystemRole: {
        label: "Role Master",
        formFields: [
          ...labelBaseFields,
          { key: "description", label: "Description", type: "textarea", section: "Details" },
        ],
        listColumns: [
          "code",
          { key: "label", label: "Role", altKeys: ["name"] },
          { key: "description", label: "Description" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      DefaultRole: {
        formFields: [
          { key: "role", label: "Role", type: "select", relationMaster: "SystemRole", required: true, section: "Role Mapping" },
          { key: "is_default", label: "Default Role", type: "boolean", defaultValue: true, section: "Role Mapping" },
          { key: "is_active", label: "Active", type: "boolean", section: "Status" },
        ],
        listColumns: [
          { key: "role", label: "Role", altKeys: ["role_name", "role_label"] },
          { key: "is_default", label: "Default", render: "boolean" },
          { key: "is_active", label: "Active", render: "status" },
        ],
      },
      Permission: { label: "Permission Groups" },
      EscalationType: { label: "Escalation Rules" },
      AuditEventType: { label: "Audit Categories" },
      PasswordPolicy: { label: "Access Policies" },
    },
  ),
  // LEAVE_MASTER_CATEGORY,
];
 
 
