import { useEffect, useRef, useState } from "react";
import { validateDocumentFileSize } from "@/app/utils/documentUpload";
import {
  User,
  FileText,
  CheckSquare,
  Clock,
  ClipboardCheck,
  Wallet,
  Upload,
  X,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Eye,
  RotateCcw,
  Trash2,
  Send,
  Check
} from "lucide-react";
import { employees } from "../../../../components/employees/mockData";
import { OffboardingData, DocumentFile } from "./types";
import { getAdminOffboardingEmployeeInformation } from "../../../../api/offboardingEmployeeInformation";
import {
  getAdminOffboardingResignationDetails,
  getAdminOffboardingResignationTypes,
  saveAdminOffboardingResignationDetails,
} from "../../../../api/offboardingResignationDetails";
import {
  getAdminOffboardingNoticePeriod,
  saveAdminOffboardingNoticePeriod,
} from "../../../../api/offboardingNoticePeriod";
import {
  getAdminOffboardingClearanceChecklist,
  saveAdminOffboardingClearanceChecklist,
} from "../../../../api/offboardingClearanceChecklist";
import type { OffboardingEmployeeInformationApi } from "../../../../api/offboardingEmployeeInformation";
import type { ResignationTypeChoiceApi } from "../../../../api/offboardingResignationDetails";
import {
  deleteAdminOffboardingDocument,
  getAdminOffboardingDocuments,
  sendAdminOffboardingDocuments,
  uploadAdminOffboardingDocument,
} from "../../../../api/offboardingDocuments";
import type { OffboardingDocumentType } from "../../../../api/offboardingDocuments";
import { openMediaFile } from "../../../../../api/apiBase";

const flatInputClass = "w-full px-4 py-3 text-sm font-bold border border-border rounded-xl bg-card focus:outline-none focus:ring-2 focus:ring-primary";

interface UploadedDocument extends DocumentFile {
  id?: string;
  documentType?: OffboardingDocumentType;
}

interface Props {
  onClose: () => void;
  onSave: (data: OffboardingData) => void;
  prefilledResignation?: any;
}

const createInitialFormData = (prefilledResignation?: any) => ({
  // Basic employee info
  employeeId: prefilledResignation?.employeeId || "",
  resignationDate: prefilledResignation?.resignationDate || "",
  lastWorkingDay: prefilledResignation?.requestedLastWorkingDay || prefilledResignation?.lastWorkingDay || "",
  noticePeriod: prefilledResignation?.noticePeriod || "",
  resignationTypeId: "",
  type: prefilledResignation?.type || "Termination",
  reason: prefilledResignation?.reason || "",

  // Step 3 - Approval Workflow
  reportingManagerApproval: (prefilledResignation?.managerStatus === "Approved" ? "Approved" : (prefilledResignation?.approvalWorkflow?.reportingManagerApproval || "Pending")) as "Pending" | "Approved" | "Rejected",
  reportingManagerRemarks: prefilledResignation?.managerRemarks || prefilledResignation?.approvalWorkflow?.reportingManagerRemarks || "",
  hrApproval: "Pending" as const,
  hrRemarks: "",
  itClearanceApproval: "Pending" as const,
  itRemarks: "",
  finalApprovalRemarks: "",

  // Step 4 - Notice Period
  noticeStartDate: prefilledResignation?.resignationDate || "",
  noticeEndDate: prefilledResignation?.requestedLastWorkingDay || prefilledResignation?.lastWorkingDay || "",
  buyoutRequired: false,
  noticePeriodWaiver: false,
  buyoutAmount: 0,
  earlyReleaseApproved: false,

  // Step 5 - Clearance Checklist
  laptopReturned: false,
  idCardReturned: false,
  knowledgeTransferDone: false,
  emailAccessDisabled: false,
  assetsCleared: false,
  clearanceRemarks: "",

  // Step 6 - Financial Settlement
  leaveEncashment: 0,
  deductions: 0,
  paymentStatus: "Pending" as const,
  paymentMethod: "",

  // Step 7 - Exit Interview
  exitInterviewDate: "",
  exitReason: "",
  employeeFeedback: "",
  wouldRejoin: false,
});
export function AddOffboardingForm({ onClose, onSave, prefilledResignation }: Props) {
  const [currentStep, setCurrentStep] = useState(1);
  const fileInputRefs = useRef<Record<string, HTMLInputElement>>({});
  const [uploadedDocuments, setUploadedDocuments] = useState<Record<string, UploadedDocument>>({});
  const [uploadingDocument, setUploadingDocument] = useState<string | null>(null);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [isSendingSelectedDocuments, setIsSendingSelectedDocuments] = useState(false);

  // Initialize with structured form data
  const [formData, setFormData] = useState(() => createInitialFormData(prefilledResignation));
  const totalSteps = 7;

  const [draftMeta, setDraftMeta] = useState<{ savedAt?: string; completedSteps?: number[] } | null>(null);

  const [apiEmployeeInformation, setApiEmployeeInformation] = useState<OffboardingEmployeeInformationApi[]>([]);
  const [resignationTypes, setResignationTypes] = useState<ResignationTypeChoiceApi[]>([]);
  const [isSavingResignationDetails, setIsSavingResignationDetails] = useState(false);
  const [resignationSaveError, setResignationSaveError] = useState<string | null>(null);
  const [isSavingNoticePeriod, setIsSavingNoticePeriod] = useState(false);
  const [noticePeriodSaveError, setNoticePeriodSaveError] = useState<string | null>(null);
  const [isSavingClearanceChecklist, setIsSavingClearanceChecklist] = useState(false);
  const [clearanceChecklistSaveError, setClearanceChecklistSaveError] = useState<string | null>(null);

  const offboardingEmployees = apiEmployeeInformation.map((info) => {
    const existingEmployee = employees.find((emp) => emp.employeeId === info.employee_id);
    const employeeName = info.employee_name || existingEmployee?.name || "";

    return {
      id: existingEmployee?.id ?? info.employee_id,
      employeeId: info.employee_id,
      name: employeeName,
      initials: existingEmployee?.initials ?? employeeName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
      avatarColor: existingEmployee?.avatarColor ?? "#64748b",
      department: info.department || "",
      designation: info.designation || "",
      reportingTo: info.reporting_manager || "HR Manager",
      joiningDate: info.date_of_joining || "",
      noticePeriodDays: info.notice_period_days,
    };
  });

  const selectedEmployee = offboardingEmployees.find(e => e.employeeId === formData.employeeId) || (prefilledResignation && prefilledResignation.employeeId === formData.employeeId ? {
    id: prefilledResignation.employeeId,
    employeeId: prefilledResignation.employeeId,
    name: prefilledResignation.name || "",
    initials: (prefilledResignation.name || "").split(" ").map((part: string) => part[0]).join("").slice(0, 2).toUpperCase(),
    avatarColor: "#64748b",
    department: prefilledResignation.department || "",
    designation: prefilledResignation.designation || "",
    reportingTo: prefilledResignation.reportingManager || "HR Manager",
    joiningDate: "N/A",
    noticePeriodDays: prefilledResignation.noticePeriod ?? null,
  } : undefined);

  const steps = [
    { id: 1, title: "Employee Information", icon: User },
    { id: 2, title: "Resignation Details", icon: FileText },
    { id: 3, title: "Approval Workflow", icon: CheckSquare },
    { id: 4, title: "Notice Period", icon: Clock },
    { id: 5, title: "Clearance Checklist", icon: ClipboardCheck },
    { id: 6, title: "Financial Settlement", icon: Wallet },
    { id: 7, title: "Documents", icon: Upload },
  ];

  useEffect(() => {
    let isMounted = true;

    getAdminOffboardingEmployeeInformation()
      .then((data) => {
        if (!isMounted) return;
        setApiEmployeeInformation(data);
        setFormData((prev: any) => {
          const employee = data.find((info) => info.employee_id === prev.employeeId);
          if (prev.noticePeriod || employee?.notice_period_days == null) return prev;
          return { ...prev, noticePeriod: String(employee.notice_period_days) };
        });
      })
      .catch((error) => {
        console.warn("Failed to load offboarding employee information", error);
      });

    getAdminOffboardingResignationTypes()
      .then((data) => {
        if (isMounted) {
          setResignationTypes(data);
          const termination = data.find((item) => item.code === "TERMINATION") ?? data[0];
          if (termination) {
            setFormData((prev: any) => prev.resignationTypeId ? prev : {
              ...prev,
              resignationTypeId: String(termination.id),
              type: termination.label,
            });
          }
        }
      })
      .catch((error) => {
        console.warn("Failed to load resignation type choices", error);
      });

    return () => {
      isMounted = false;
    };
  }, []);
  const handleInputChange = (field: string, value: string | boolean | number) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  const calculateLastWorkingDay = (resignationDate: string, noticePeriodDays: number | string | null | undefined) => {
    if (!resignationDate || noticePeriodDays === null || noticePeriodDays === undefined || noticePeriodDays === "") return "";

    const days = Number(noticePeriodDays);
    if (!Number.isFinite(days) || days < 0) return "";

    const [year, month, day] = resignationDate.split("-").map(Number);
    const lastWorkingDay = new Date(Date.UTC(year, month - 1, day));
    lastWorkingDay.setUTCDate(lastWorkingDay.getUTCDate() + days);
    return lastWorkingDay.toISOString().slice(0, 10);
  };

  const handleResignationDateChange = (resignationDate: string) => {
    setFormData((prev: any) => {
      const noticePeriodDays = selectedEmployee?.noticePeriodDays ?? prev.noticePeriod;
      return {
        ...prev,
        resignationDate,
        lastWorkingDay: calculateLastWorkingDay(resignationDate, noticePeriodDays),
        noticePeriod: noticePeriodDays == null ? prev.noticePeriod : String(noticePeriodDays),
      };
    });
  };

  const handleEmployeeChange = (employeeId: string) => {
    const configuredNoticePeriodDays = offboardingEmployees.find((employee) => employee.employeeId === employeeId)?.noticePeriodDays;
    const defaultResignationType = resignationTypes.find((item) => item.code === "TERMINATION") ?? resignationTypes[0];

    setUploadedDocuments({});
    setSelectedDocumentIds([]);
    setDraftMeta(null);
    setResignationSaveError(null);
    setNoticePeriodSaveError(null);
    setClearanceChecklistSaveError(null);
    setCurrentStep(employeeId ? (currentStep > 1 ? 2 : 1) : 1);
    setFormData({
      ...createInitialFormData(),
      employeeId,
      noticePeriod: configuredNoticePeriodDays == null ? "" : String(configuredNoticePeriodDays),
      resignationTypeId: defaultResignationType ? String(defaultResignationType.id) : "",
      type: defaultResignationType?.label ?? "Termination",
    });
  };
  const handleToggle = (field: string) => {
    setFormData((prev: any) => ({ ...prev, [field]: !prev[field] }));
  };

  const calculateNoticeDays = () => {
    if (formData.noticeStartDate && formData.noticeEndDate) {
      const start = new Date(formData.noticeStartDate);
      const end = new Date(formData.noticeEndDate);
      const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      return Math.max(0, days);
    }
    return 0;
  };

  const nextStep = () => currentStep < totalSteps && setCurrentStep(currentStep + 1);
  const prevStep = () => currentStep > 1 && setCurrentStep(currentStep - 1);

  // Document upload handlers
  const requiredDocuments = [
    "Relieving Letter",
    "Experience Letter",
    "Settlement Copy",
    "Form 16"
  ];

  const documentTypeByName: Record<string, OffboardingDocumentType> = {
    "Resignation Letter": "RESIGNATION_LETTER",
    "Clearance Form": "CLEARANCE_FORM",
    "Relieving Letter": "RELIEVING_LETTER",
    "Experience Letter": "EXPERIENCE_LETTER",
    "Settlement Copy": "SETTLEMENT_COPY",
    "Form 16": "FORM_16",
  };

  const handleDocumentUpload = async (docName: string, file: File) => {
    const sizeError = validateDocumentFileSize(file);
    if (sizeError) {
      alert(sizeError);
      return;
    }
    if (!selectedEmployee) {
      alert("Please select an employee before uploading documents.");
      return;
    }

    setUploadingDocument(docName);
    try {
      const saved = await uploadAdminOffboardingDocument(
        selectedEmployee.employeeId,
        documentTypeByName[docName],
        file,
      );
      setUploadedDocuments(prev => ({
        ...prev,
        [docName]: {
          id: saved.id,
          documentType: saved.document_type,
          name: docName,
          fileName: saved.file_name,
          fileSize: saved.file_size_bytes,
          uploadedAt: new Date(saved.updated_at).toLocaleString(),
          url: saved.file_url,
          uploadStatus: "Uploaded Successfully",
        }
      }));
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to upload document.");
    } finally {
      setUploadingDocument(null);
    }
  };

  const handleViewDocument = async (docName: string) => {
    const doc = uploadedDocuments[docName];
    if (doc?.url) {
      try {
        await openMediaFile(doc.url, doc.fileName);
      } catch (error) {
        alert(error instanceof Error ? error.message : "Failed to open document.");
      }
    }
  };

  const handleReplaceDocument = (docName: string) => {
    fileInputRefs.current[docName]?.click();
  };

  const handleDocumentSelection = (documentId: string, checked: boolean) => {
    setSelectedDocumentIds((current) => checked
      ? Array.from(new Set([...current, documentId]))
      : current.filter((id) => id !== documentId));
  };

  const handleSendSelectedDocuments = async () => {
    if (!selectedEmployee || selectedDocumentIds.length === 0) {
      alert("Select at least one uploaded document.");
      return;
    }

    setIsSendingSelectedDocuments(true);
    try {
      const result = await sendAdminOffboardingDocuments(
        selectedEmployee.employeeId,
        selectedDocumentIds,
      );
      alert(result.detail || "Selected documents sent successfully.");
      setSelectedDocumentIds([]);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to send selected documents.");
    } finally {
      setIsSendingSelectedDocuments(false);
    }
  };

  const handleDeleteDocument = async (docName: string) => {
    const document = uploadedDocuments[docName];
    if (!selectedEmployee || !document?.id) return;
    try {
      await deleteAdminOffboardingDocument(selectedEmployee.employeeId, document.id);
      setSelectedDocumentIds((current) => current.filter((id) => id !== document.id));
      setUploadedDocuments(prev => {
        const newDocs = { ...prev };
        delete newDocs[docName];
        return newDocs;
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to delete document.");
    }
  };

  const handleFileInputChange = (docName: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleDocumentUpload(docName, file);
    }
    event.target.value = '';
  };

  const allMandatoryUploaded = requiredDocuments.every(doc => uploadedDocuments[doc]);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const resolveResignationTypeId = () => {
    const explicit = Number(formData.resignationTypeId);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;

    const selected = resignationTypes.find((item) =>
      item.label === formData.type || item.code === formData.type
    );
    return selected?.id ?? null;
  };

  const persistResignationDetails = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee first.");
      setCurrentStep(1);
      return null;
    }
    if (!formData.resignationDate || !formData.lastWorkingDay) {
      alert("Please enter resignation date and last working day.");
      setCurrentStep(2);
      return null;
    }

    const resignationTypeId = resolveResignationTypeId();
    if (!resignationTypeId) {
      alert("Please select a resignation type.");
      setCurrentStep(2);
      return null;
    }

    setIsSavingResignationDetails(true);
    setResignationSaveError(null);
    try {
      const saved = await saveAdminOffboardingResignationDetails({
        employee_id: selectedEmployee.employeeId,
        resignationDate: formData.resignationDate,
        lastWorkingDay: formData.lastWorkingDay,
        noticePeriodDays: Number(formData.noticePeriod) || 0,
        resignationType: resignationTypeId,
        reasonForLeaving: formData.reason,
      });

      setFormData((prev: any) => ({
        ...prev,
        resignationDate: saved.resignation_date ?? prev.resignationDate,
        lastWorkingDay: saved.last_working_day ?? prev.lastWorkingDay,
        noticePeriod: String(saved.notice_period_days ?? prev.noticePeriod ?? ""),
        resignationTypeId: String(saved.resignation_type ?? resignationTypeId),
        type: saved.resignation_type_label ?? prev.type,
        reason: saved.reason_for_leaving ?? prev.reason,
      }));
      return saved;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save resignation details.";
      setResignationSaveError(message);
      alert(message);
      return null;
    } finally {
      setIsSavingResignationDetails(false);
    }
  };
  const persistNoticePeriodDetails = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee first.");
      setCurrentStep(1);
      return null;
    }
    if (!formData.noticeStartDate || !formData.noticeEndDate) {
      alert("Please enter notice start date and notice end date.");
      setCurrentStep(4);
      return null;
    }

    setIsSavingNoticePeriod(true);
    setNoticePeriodSaveError(null);
    try {
      const saved = await saveAdminOffboardingNoticePeriod({
        employee_id: selectedEmployee.employeeId,
        noticeStartDate: formData.noticeStartDate,
        noticeEndDate: formData.noticeEndDate,
        buyoutRequired: Boolean(formData.buyoutRequired),
        noticePeriodWaiver: Boolean(formData.noticePeriodWaiver),
        earlyReleaseApproved: Boolean(formData.earlyReleaseApproved),
      });

      setFormData((prev: any) => ({
        ...prev,
        noticeStartDate: saved.notice_start_date ?? prev.noticeStartDate,
        noticeEndDate: saved.notice_end_date ?? prev.noticeEndDate,
        buyoutRequired: Boolean(saved.buyout_required),
        noticePeriodWaiver: Boolean(saved.notice_period_waiver),
        earlyReleaseApproved: Boolean(saved.early_release_approved),
      }));
      return saved;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save notice period details.";
      setNoticePeriodSaveError(message);
      alert(message);
      return null;
    } finally {
      setIsSavingNoticePeriod(false);
    }
  };
  const persistClearanceChecklistDetails = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee first.");
      setCurrentStep(1);
      return null;
    }

    setIsSavingClearanceChecklist(true);
    setClearanceChecklistSaveError(null);
    try {
      const saved = await saveAdminOffboardingClearanceChecklist({
        employee_id: selectedEmployee.employeeId,
        laptopReturned: Boolean(formData.laptopReturned),
        idCardReturned: Boolean(formData.idCardReturned),
        knowledgeTransferDone: Boolean(formData.knowledgeTransferDone),
        emailAccessDisabled: Boolean(formData.emailAccessDisabled),
        assetsCleared: Boolean(formData.assetsCleared),
        clearanceRemarks: formData.clearanceRemarks,
      });

      setFormData((prev: any) => ({
        ...prev,
        laptopReturned: Boolean(saved.laptop_returned),
        idCardReturned: Boolean(saved.id_card_returned),
        knowledgeTransferDone: Boolean(saved.knowledge_transfer_done),
        emailAccessDisabled: Boolean(saved.email_access_disabled),
        assetsCleared: Boolean(saved.assets_cleared),
        clearanceRemarks: saved.clearance_remarks ?? prev.clearanceRemarks,
      }));
      return saved;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save clearance checklist details.";
      setClearanceChecklistSaveError(message);
      alert(message);
      return null;
    } finally {
      setIsSavingClearanceChecklist(false);
    }
  };

  const handleSave = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee first.");
      setCurrentStep(1);
      return;
    }
    if (!allMandatoryUploaded) {
      alert("Please upload all required documents.");
      return;
    }

    const savedResignationDetails = await persistResignationDetails();
    if (!savedResignationDetails) return;
    const savedNoticePeriodDetails = await persistNoticePeriodDetails();
    if (!savedNoticePeriodDetails) return;

    const savedClearanceChecklistDetails = await persistClearanceChecklistDetails();
    if (!savedClearanceChecklistDetails) return;

    // Calculate notice days
    const noticeStartDate = new Date(formData.noticeStartDate);
    const noticeEndDate = new Date(formData.noticeEndDate);
    const noticeDays = Math.ceil(
      (noticeEndDate.getTime() - noticeStartDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    // Calculate clearance progress
    const clearanceItems = [
      formData.laptopReturned,
      formData.idCardReturned,
      formData.knowledgeTransferDone,
      formData.emailAccessDisabled,
      formData.assetsCleared
    ];
    const clearanceProgress = Math.round((clearanceItems.filter(Boolean).length / clearanceItems.length) * 100);

    // Calculate financial settlement
    const finalSettlementAmount = (formData.leaveEncashment || 0) - (formData.deductions || 0);

    // Convert uploaded documents to DocumentFile format
    const documentsRecord: Record<string, DocumentFile> = {};
    Object.entries(uploadedDocuments).forEach(([key, doc]) => {
      documentsRecord[key] = {
        name: doc.name,
        fileName: doc.fileName,
        fileSize: doc.fileSize,
        uploadedAt: doc.uploadedAt,
        uploadStatus: "Uploaded Successfully"
      };
    });

    // Create structured offboarding data
    const offboardingId = `OFF_${selectedEmployee.employeeId}_${Date.now()}`;
    const now = new Date().toISOString();
    const completedSteps = calculateCompletedSteps();

    const offboardingData: OffboardingData = {
      // Basic Info
      offboardingId,
      employeeId: selectedEmployee.employeeId,
      name: selectedEmployee.name,
      initials: selectedEmployee.initials,
      avatarColor: selectedEmployee.avatarColor,
      department: selectedEmployee.department,
      designation: selectedEmployee.designation,
      reportingManager: selectedEmployee.reportingTo || "HR Manager",
      reportingTo: selectedEmployee.reportingTo,

      // Resignation Info
      resignationDate: formData.resignationDate,
      lastWorkingDay: formData.lastWorkingDay,
      noticePeriod: parseInt(formData.noticePeriod) || 0,
      type: formData.type,
      reason: formData.reason,

      // Step 3: Approval Workflow
      approvalWorkflow: {
        reportingManagerApproval: formData.reportingManagerApproval,
        reportingManagerRemarks: formData.reportingManagerRemarks,
        hrApproval: formData.hrApproval,
        hrRemarks: formData.hrRemarks,
        itClearanceApproval: formData.itClearanceApproval,
        itRemarks: formData.itRemarks,
        finalApprovalRemarks: formData.finalApprovalRemarks,
      },

      // Step 4: Notice Period
      noticeDetails: {
        noticeStartDate: formData.noticeStartDate,
        noticeEndDate: formData.noticeEndDate,
        noticeDays,
        buyoutRequired: formData.buyoutRequired,
        buyoutAmount: formData.buyoutAmount || 0,
        earlyReleaseApproved: formData.earlyReleaseApproved,
      },

      // Step 5: Clearance Checklist
      clearanceChecklist: {
        laptopReturned: formData.laptopReturned,
        idCardReturned: formData.idCardReturned,
        knowledgeTransferDone: formData.knowledgeTransferDone,
        emailAccessDisabled: formData.emailAccessDisabled,
        assetsCleared: formData.assetsCleared,
        clearanceRemarks: formData.clearanceRemarks,
        clearanceProgress,
      },

      // Step 6: Financial Settlement
      financialSettlement: {
        leaveEncashment: formData.leaveEncashment || 0,
        deductions: formData.deductions || 0,
        finalSettlementAmount,
        paymentStatus: formData.paymentStatus,
        paymentMethod: formData.paymentMethod,
      },

      // Step 7: Exit Interview
      exitInterview: {
        exitInterviewDate: formData.exitInterviewDate,
        exitReason: formData.exitReason,
        employeeFeedback: formData.employeeFeedback,
        wouldRejoin: formData.wouldRejoin,
      },

      // Step 8: Documents
      documents: documentsRecord,

      // Metadata
      createdAt: now,
      updatedAt: now,
      status: "In Progress",
      completedSteps,
    };

    // Save to localStorage (simulate API)
    localStorage.setItem(`offboarding-data-${offboardingId}`, JSON.stringify(offboardingData));
    // Clear any draft for this employee since final record saved
    if (selectedEmployee) {
      localStorage.removeItem(`offboarding-draft-${selectedEmployee.employeeId}`);
    }
    onSave(offboardingData);
  };

  // Draft persistence: save/load partial form per employee so they can continue later
  const saveDraft = (employeeId: string) => {
    if (!employeeId) return;
    const completed = calculateCompletedStepsFromData(formData, uploadedDocuments);
    const savedAt = new Date().toISOString();
    const draft = {
      formData,
      uploadedDocuments,
      savedAt,
      completedSteps: completed
    };
    try {
      localStorage.setItem(`offboarding-draft-${employeeId}`, JSON.stringify(draft));
      setDraftMeta({ savedAt, completedSteps: completed });
      // Also upsert a lightweight record into offboarding-records so the list updates dynamically
      try {
        const RECORDS_KEY = "offboarding-records";
        const raw = localStorage.getItem(RECORDS_KEY);
        const records = raw ? JSON.parse(raw) : [];

        const noticeStatus = (formData.noticeStartDate && formData.noticeEndDate) ? (new Date() > new Date(formData.noticeEndDate) ? "Completed" : "In Notice") : "In Notice";

        const clearanceStatus = (() => {
          const items = [formData.laptopReturned, formData.idCardReturned, formData.knowledgeTransferDone, formData.emailAccessDisabled, formData.assetsCleared];
          const completedCount = items.filter(Boolean).length;
          if (completedCount === 0) return "Pending";
          if (completedCount === items.length) return "Completed";
          return "Partially Completed";
        })();

        const draftExitStatus = (() => {
          // Use completed steps length to decide
          if (completed.length >= 8) return "Completed";
          if (completed.includes(4)) return "In Notice Period";
          if (completed.includes(5) && clearanceStatus !== "Completed") return "Clearance Pending";
          if (completed.includes(3)) return "Approved";
          return "Pending";
        })();

        const recordId = `DRAFT_${employeeId}`;
        const record = {
          id: recordId,
          employeeId,
          name: selectedEmployee?.name || "",
          initials: selectedEmployee?.initials || "",
          avatarColor: selectedEmployee?.avatarColor || "#999",
          department: selectedEmployee?.department || "",
          designation: selectedEmployee?.designation || "",
          reportingManager: selectedEmployee?.reportingTo || "",
          resignationDate: formData.resignationDate || "",
          lastWorkingDay: formData.lastWorkingDay || "",
          noticeStatus,
          exitStatus: draftExitStatus,
          clearanceStatus,
        };

        const idx = records.findIndex((r: any) => r.employeeId === employeeId || r.id === recordId);
        if (idx >= 0) records[idx] = record;
        else records.unshift(record);
        localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
      } catch (err) {
        console.warn('Failed to upsert draft record', err);
      }
    } catch (err) {
      console.warn("Failed to save draft", err);
    }
  };

  const loadDraft = (employeeId: string) => {
    if (!employeeId) return;
    try {
      const raw = localStorage.getItem(`offboarding-draft-${employeeId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.formData) setFormData((prev: any) => ({ ...prev, ...parsed.formData, employeeId }));
      if (parsed?.uploadedDocuments) setUploadedDocuments(parsed.uploadedDocuments);
      // Set draft metadata and move to next incomplete step
      const comp = calculateCompletedStepsFromData({ ...(parsed.formData || {}), employeeId }, parsed.uploadedDocuments || {});
      setDraftMeta({ savedAt: parsed.savedAt, completedSteps: comp });
      const next = steps.find((step) => !comp.includes(step.id))?.id ?? totalSteps;
      setCurrentStep(next);
    } catch (err) {
      console.warn("Failed to load draft", err);
    }
  };

  const hasApprovalWorkflowChanges = (data: any) => Boolean(
    data && (
      (data.reportingManagerApproval && data.reportingManagerApproval !== "Pending") ||
      (data.hrApproval && data.hrApproval !== "Pending") ||
      (data.itClearanceApproval && data.itClearanceApproval !== "Pending") ||
      data.reportingManagerRemarks ||
      data.hrRemarks ||
      data.itRemarks ||
      data.finalApprovalRemarks
    )
  );

  const calculateCompletedStepsFromData = (data: any, docs: Record<string, UploadedDocument>) => {
    const completed: number[] = [];
    if (data && data.employeeId) completed.push(1);
    if (data && data.resignationDate && data.lastWorkingDay) completed.push(2);
    if (hasApprovalWorkflowChanges(data)) completed.push(3);
    if (data && data.noticeStartDate && data.noticeEndDate) completed.push(4);
    if (data && (data.laptopReturned || data.idCardReturned || data.knowledgeTransferDone || data.emailAccessDisabled || data.assetsCleared)) completed.push(5);
    if (data && (data.leaveEncashment || data.deductions)) completed.push(6);
    const allDocs = requiredDocuments.every(d => docs && docs[d]);
    if (allDocs) completed.push(7);
    return completed;
  };

  // Save current step as draft
  const handleSaveSection = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee before saving this section.");
      setCurrentStep(1);
      return;
    }
    if (currentStep === 2) {
      const savedResignationDetails = await persistResignationDetails();
      if (!savedResignationDetails) return;
    }
    if (currentStep === 4) {
      const savedNoticePeriodDetails = await persistNoticePeriodDetails();
      if (!savedNoticePeriodDetails) return;
    }
    if (currentStep === 5) {
      const savedClearanceChecklistDetails = await persistClearanceChecklistDetails();
      if (!savedClearanceChecklistDetails) return;
    }
    saveDraft(selectedEmployee.employeeId);
  };

  const isFinalReady = () => {
    // Require employee selected, resignation + LWD, notice start/end and all documents
    if (!selectedEmployee) return false;
    if (!formData.resignationDate || !formData.lastWorkingDay) return false;
    if (!formData.noticeStartDate || !formData.noticeEndDate) return false;
    if (!allMandatoryUploaded) return false;
    return true;
  };

  // Calculate which steps are completed
  const calculateCompletedSteps = (): number[] => {
    const completed: number[] = [];
    if (selectedEmployee) completed.push(1); // Employee info always complete when selected
    if (formData.resignationDate && formData.lastWorkingDay) completed.push(2);
    if (hasApprovalWorkflowChanges(formData)) completed.push(3);
    if (formData.noticeStartDate && formData.noticeEndDate) completed.push(4);
    if (
      formData.laptopReturned ||
      formData.idCardReturned ||
      formData.knowledgeTransferDone ||
      formData.emailAccessDisabled ||
      formData.assetsCleared
    ) completed.push(5);
    if (formData.leaveEncashment || formData.deductions) completed.push(6);
    if (allMandatoryUploaded) completed.push(7);
    return completed;
  };

  // Load draft and saved API details when employee selection changes
  useEffect(() => {
    const employeeId = formData.employeeId;
    if (!employeeId) return;

    let isActive = true;
    loadDraft(employeeId);

    getAdminOffboardingResignationDetails(employeeId)
      .then((records) => {
        if (!isActive) return;
        const details = records[0];
        if (!details) return;
        setFormData((prev: any) => ({
          ...prev,
          resignationDate: details.resignation_date || prev.resignationDate,
          lastWorkingDay: details.last_working_day || prev.lastWorkingDay,
          noticePeriod: String(details.notice_period_days ?? prev.noticePeriod ?? ""),
          resignationTypeId: String(details.resignation_type ?? prev.resignationTypeId ?? ""),
          type: details.resignation_type_label || prev.type,
          reason: details.reason_for_leaving ?? prev.reason,
        }));
      })
      .catch((error) => {
        console.warn("Failed to load resignation details", error);
      });

    getAdminOffboardingNoticePeriod(employeeId)
      .then((records) => {
        if (!isActive) return;
        const details = records[0];
        if (!details) return;
        setFormData((prev: any) => ({
          ...prev,
          noticeStartDate: details.notice_start_date || prev.noticeStartDate,
          noticeEndDate: details.notice_end_date || prev.noticeEndDate,
          buyoutRequired: Boolean(details.buyout_required),
          noticePeriodWaiver: Boolean(details.notice_period_waiver),
          earlyReleaseApproved: Boolean(details.early_release_approved),
        }));
      })
      .catch((error) => {
        console.warn("Failed to load notice period details", error);
      });

    getAdminOffboardingClearanceChecklist(employeeId)
      .then((records) => {
        if (!isActive) return;
        const details = records[0];
        if (!details) return;
        setFormData((prev: any) => ({
          ...prev,
          laptopReturned: Boolean(details.laptop_returned),
          idCardReturned: Boolean(details.id_card_returned),
          knowledgeTransferDone: Boolean(details.knowledge_transfer_done),
          emailAccessDisabled: Boolean(details.email_access_disabled),
          assetsCleared: Boolean(details.assets_cleared),
          clearanceRemarks: details.clearance_remarks ?? prev.clearanceRemarks,
        }));
      })
      .catch((error) => {
        console.warn("Failed to load clearance checklist details", error);
      });

    getAdminOffboardingDocuments(employeeId)
      .then((documents) => {
        if (!isActive) return;
        const mapped = documents.reduce<Record<string, UploadedDocument>>((result, document) => {
          result[document.document_type_label] = {
            id: document.id,
            documentType: document.document_type,
            name: document.document_type_label,
            fileName: document.file_name,
            fileSize: document.file_size_bytes,
            uploadedAt: new Date(document.updated_at).toLocaleString(),
            url: document.file_url,
            uploadStatus: "Uploaded Successfully",
          };
          return result;
        }, {});
        setUploadedDocuments(mapped);
      })
      .catch((error) => {
        console.warn("Failed to load offboarding documents", error);
      });

    return () => {
      isActive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.employeeId]);


  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-6">
      <style>{`
        .flat-input {
          @apply w-full px-4 py-3 text-sm font-bold border border-border rounded-xl bg-card focus:outline-none focus:ring-2 focus:ring-primary;
        }
      `}</style>
      <div className="bg-card w-full max-w-5xl max-h-[90vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-white/10 animate-in fade-in zoom-in duration-300">

        {/* Header */}
        <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-secondary/30">
          <div>
            <h2 className="text-2xl font-black tracking-tight">Add New Offboarding</h2>
            <p className="text-sm text-muted-foreground font-medium mt-1">Fill in the details to initiate the employee exit process.</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar Steps */}
          <div className="w-72 bg-secondary/20 border-r border-border p-6 hidden lg:block overflow-y-auto">
            <div className="space-y-2">
              {steps.map((step) => (
                <div
                  key={step.id}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-all ${currentStep === step.id
                    ? "bg-primary text-white shadow-lg shadow-primary/20 scale-[1.02]"
                    : currentStep > step.id
                      ? "text-green-500 bg-green-500/5"
                      : "text-muted-foreground hover:bg-secondary/50"
                    }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${currentStep === step.id ? "border-white/20 bg-white/10" : "border-current opacity-60"
                    }`}>
                    {(() => {
                      const completedFromDraft = draftMeta?.completedSteps?.includes(step.id);
                      const Icon = (currentStep > step.id || completedFromDraft) ? CheckCircle2 : step.icon;
                      return <Icon className={currentStep > step.id || completedFromDraft ? "w-5 h-5" : "w-4 h-4"} />;
                    })()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-60">Step {step.id}</p>
                    <p className="text-sm font-bold truncate">{step.title}</p>
                  </div>
                  <div className="flex-shrink-0">
                    {draftMeta?.completedSteps && draftMeta.completedSteps.includes(step.id) ? (
                      <span className="text-[10px] font-black text-green-600">Saved</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Form Content */}
          <div className="flex-1 overflow-y-auto p-8 bg-card/50">
            <div className="max-w-2xl mx-auto space-y-8">

              {/* Progress for Mobile */}
              <div className="lg:hidden flex items-center justify-between mb-6">
                <span className="text-xs font-black uppercase tracking-widest text-primary">Step {currentStep} of {totalSteps}</span>
                <span className="text-sm font-bold">{steps[currentStep - 1].title}</span>
              </div>

              {/* Step 1: Employee Information */}
              {currentStep === 1 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                  <h3 className="text-xl font-black tracking-tight flex items-center gap-2">
                    <User className="w-5 h-5 text-primary" />
                    Employee Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Employee ID</label>
                      <select
                        value={formData.employeeId}
                        onChange={(e) => handleEmployeeChange(e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      >
                        <option value="">Select Employee ID</option>
                        {prefilledResignation && !offboardingEmployees.some(e => e.employeeId === prefilledResignation.employeeId) && (
                          <option value={prefilledResignation.employeeId}>{prefilledResignation.employeeId}</option>
                        )}
                        {offboardingEmployees.map(emp => (
                          <option key={emp.id} value={emp.employeeId}>{emp.employeeId}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Employee Name</label>
                      <input type="text" readOnly className="flat-input w-full px-4 py-3 text-sm font-bold bg-secondary/50" value={selectedEmployee?.name || ""} placeholder="Auto-filled" />
                    </div>
                    <div className="space-y-2 col-span-1">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Department</label>
                      <input type="text" readOnly className="flat-input w-full px-4 py-3 text-sm font-bold bg-secondary/50" value={selectedEmployee?.department || ""} placeholder="Auto-filled" />
                    </div>
                    <div className="space-y-2 col-span-1">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Designation</label>
                      <input type="text" readOnly className="flat-input w-full px-4 py-3 text-sm font-bold bg-secondary/50" value={selectedEmployee?.designation || ""} placeholder="Auto-filled" />
                    </div>
                    <div className="space-y-2 col-span-1">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Reporting Manager</label>
                      <input type="text" readOnly className="flat-input w-full px-4 py-3 text-sm font-bold bg-secondary/50" value={selectedEmployee?.reportingTo || "HR Manager"} placeholder="Auto-filled" />
                    </div>
                    <div className="space-y-2 col-span-1">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Date of Joining</label>
                      <input type="text" readOnly className="flat-input w-full px-4 py-3 text-sm font-bold bg-secondary/50" value={selectedEmployee?.joiningDate || ""} placeholder="Auto-filled" />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Resignation Details */}
              {currentStep === 2 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                  <h3 className="text-xl font-black tracking-tight flex items-center gap-2">
                    <FileText className="w-5 h-5 text-primary" />
                    Resignation Details
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Resignation Date</label>
                      <input
                        type="date"
                        value={formData.resignationDate}
                        onChange={(e) => handleResignationDateChange(e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Last Working Day</label>
                      <input
                        type="date"
                        value={formData.lastWorkingDay}
                        onChange={(e) => handleInputChange("lastWorkingDay", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Notice Period Days</label>
                      <input
                        type="number"
                        value={formData.noticePeriod}
                        onChange={(e) => handleInputChange("noticePeriod", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                        placeholder="e.g. 30"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Resignation Type</label>
                      <select 
                        value={formData.resignationTypeId}
                        onChange={(e) => {
                          const selected = resignationTypes.find((item) => String(item.id) === e.target.value);
                          setFormData((prev: any) => ({
                            ...prev,
                            resignationTypeId: e.target.value,
                            type: selected?.label ?? "",
                          }));
                        }}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                        disabled={!resignationTypes.length}
                      >
                        <option value="">{resignationTypes.length ? "Select resignation type" : "No resignation types found"}</option>
                        {resignationTypes.map((item) => (
                          <option key={item.id} value={String(item.id)}>{item.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-full space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Reason for Leaving</label>
                      <textarea
                        value={formData.reason}
                        onChange={(e) => handleInputChange("reason", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold min-h-[100px]"
                        placeholder="Detailed reason..."
                      ></textarea>
                    </div>
                    {resignationSaveError && (
                      <div className="col-span-full rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-sm font-bold text-rose-600">
                        {resignationSaveError}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 3: Approval Workflow */}
              {currentStep === 3 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                  <h3 className="text-xl font-black tracking-tight">Approval Workflow</h3>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Reporting Manager Approval</label>
                      <select
                        value={formData.reportingManagerApproval || "Pending"}
                        onChange={(e) => handleInputChange("reportingManagerApproval", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">HR Approval</label>
                      <select
                        value={formData.hrApproval || "Pending"}
                        onChange={(e) => handleInputChange("hrApproval", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">IT Clearance Approval</label>
                      <select
                        value={formData.itClearanceApproval || "Pending"}
                        onChange={(e) => handleInputChange("itClearanceApproval", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Final Approval Remarks</label>
                      <textarea
                        value={formData.approvalRemarks || ""}
                        onChange={(e) => handleInputChange("approvalRemarks", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold min-h-[80px]"
                        placeholder="Add any final remarks..."
                      ></textarea>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 4: Notice Period */}
              {currentStep === 4 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                  <h3 className="text-xl font-black tracking-tight">Notice Period</h3>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Notice Start Date</label>
                      <input
                        type="date"
                        value={formData.noticeStartDate || ""}
                        onChange={(e) => handleInputChange("noticeStartDate", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Notice End Date</label>
                      <input
                        type="date"
                        value={formData.noticeEndDate || ""}
                        onChange={(e) => handleInputChange("noticeEndDate", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      />
                    </div>
                    <div className="p-4 bg-primary/10 rounded-xl border border-primary/20">
                      <p className="text-sm font-black text-primary">Notice Period: <span className="text-lg">{calculateNoticeDays()} days</span></p>
                    </div>
                    <div className="space-y-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.buyoutRequired || false}
                          onChange={() => handleToggle("buyoutRequired")}
                          className="w-5 h-5 rounded border-2 border-border accent-primary"
                        />
                        <span className="text-sm font-bold">Buyout Required</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.noticePeriodWaiver || false}
                          onChange={() => handleToggle("noticePeriodWaiver")}
                          className="w-5 h-5 rounded border-2 border-border accent-primary"
                        />
                        <span className="text-sm font-bold">Notice Period Waiver</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.earlyReleaseApproved || false}
                          onChange={() => handleToggle("earlyReleaseApproved")}
                          className="w-5 h-5 rounded border-2 border-border accent-primary"
                        />
                        <span className="text-sm font-bold">Early Release Approved</span>
                      </label>
                    </div>
                    {noticePeriodSaveError && (
                      <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-sm font-bold text-rose-600">
                        {noticePeriodSaveError}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 5: Clearance Checklist */}
              {currentStep === 5 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                  <h3 className="text-xl font-black tracking-tight">Clearance Checklist</h3>
                  <div className="grid grid-cols-1 gap-3">
                    {[
                      { key: "laptopReturned", label: "Laptop Returned" },
                      { key: "idCardReturned", label: "ID Card Returned" },
                      { key: "knowledgeTransferDone", label: "Knowledge Transfer Done" },
                      { key: "emailAccessDisabled", label: "Email Access Disabled" },
                      { key: "assetsCleared", label: "Assets Cleared" }
                    ].map((item) => (
                      <label key={item.key} className="flex items-center gap-3 p-3 rounded-xl bg-secondary/20 border border-border cursor-pointer hover:bg-secondary/40 transition-colors">
                        <input
                          type="checkbox"
                          checked={formData[item.key] || false}
                          onChange={() => handleToggle(item.key)}
                          className="w-5 h-5 rounded border-2 border-border accent-primary"
                        />
                        <span className="text-sm font-bold flex-1">{item.label}</span>
                        {formData[item.key] && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                      </label>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Clearance Remarks</label>
                    <textarea
                      value={formData.clearanceRemarks || ""}
                      onChange={(e) => handleInputChange("clearanceRemarks", e.target.value)}
                      className="flat-input w-full px-4 py-3 text-sm font-bold min-h-[80px]"
                      placeholder="Add clearance remarks..."
                    ></textarea>
                  </div>
                  {clearanceChecklistSaveError && (
                    <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-sm font-bold text-rose-600">
                      {clearanceChecklistSaveError}
                    </div>
                  )}
                </div>
              )}

              {/* Step 6: Financial Settlement */}
              {currentStep === 6 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                  <h3 className="text-xl font-black tracking-tight">Financial Settlement</h3>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Leave Encashment (₹)</label>
                      <input
                        type="number"
                        value={formData.leaveEncashment || 0}
                        onChange={(e) => handleInputChange("leaveEncashment", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Deductions (₹)</label>
                      <input
                        type="number"
                        value={formData.deductions || 0}
                        onChange={(e) => handleInputChange("deductions", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                        placeholder="0"
                      />
                    </div>
                    <div className="p-4 bg-primary/10 rounded-xl border border-primary/20">
                      <p className="text-sm font-black text-primary">Final Settlement Amount: <span className="text-lg">₹ {((formData.leaveEncashment || 0) - (formData.deductions || 0)).toLocaleString()}</span></p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Payment Status</label>
                      <select
                        value={formData.paymentStatus || "Pending"}
                        onChange={(e) => handleInputChange("paymentStatus", e.target.value)}
                        className="flat-input w-full px-4 py-3 text-sm font-bold"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Processed">Processed</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 7: Documents */}
              {currentStep === 7 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                  <div>
                    <h3 className="text-xl font-black tracking-tight flex items-center gap-2 mb-2">
                      <Upload className="w-5 h-5 text-primary" />
                      Required Documents
                    </h3>
                    <p className="text-sm text-muted-foreground">Upload all mandatory documents to proceed with offboarding process</p>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {requiredDocuments.map((doc) => {
                      const uploaded = uploadedDocuments[doc];
                      const isUploaded = !!uploaded;

                      return (
                        <div key={doc} className={`transition-all ${isUploaded ? "bg-green-500/5 border border-green-500/20" : "bg-secondary/30 border border-dashed border-border hover:border-primary/50"} rounded-2xl overflow-hidden`}>
                          <div className="p-4 space-y-3">
                            {/* Document Header */}
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3 flex-1">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isUploaded ? "bg-green-500/10" : "bg-card"}`}>
                                  <FileText className={`w-5 h-5 ${isUploaded ? "text-green-500" : "text-muted-foreground"}`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-bold flex items-center gap-2">
                                    {doc}
                                    {isUploaded && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-500/10 text-green-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-green-500/20">
                                        <Check className="w-3 h-3" />
                                        Completed
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                                    {isUploaded ? "PDF, JPG up to 5MB" : "PDF, JPG up to 5MB"}
                                  </p>
                                </div>
                              </div>
                              <label className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold uppercase tracking-wider ${uploaded?.id
                                ? "border-primary/40 bg-primary/5 text-primary cursor-pointer"
                                : "border-border bg-card text-muted-foreground cursor-not-allowed"
                                }`}>
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${doc}`}
                                  checked={Boolean(uploaded?.id && selectedDocumentIds.includes(uploaded.id))}
                                  disabled={!uploaded?.id || isSendingSelectedDocuments}
                                  onChange={(event) => uploaded?.id && handleDocumentSelection(uploaded.id, event.target.checked)}
                                  className="w-5 h-5 shrink-0 rounded border-2 border-primary accent-primary"
                                />
                                <span>{uploaded?.id ? "Select" : "Upload first"}</span>
                              </label>
                            </div>

                            {/* Uploaded State */}
                            {isUploaded && uploaded ? (
                              <div className="space-y-3 pl-12">
                                {/* File Info */}
                                <div className="bg-card/50 rounded-xl p-3 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">File Name</p>
                                      <p className="text-sm font-bold text-foreground truncate">{uploaded.fileName}</p>
                                    </div>
                                    <div className="text-right flex-shrink-0">
                                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Size</p>
                                      <p className="text-sm font-bold text-foreground">{formatFileSize(uploaded.fileSize)}</p>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                                    <div>
                                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Uploaded</p>
                                      <p className="text-sm font-bold text-foreground">{uploaded.uploadedAt}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-500/10 text-green-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-green-500/20">
                                      <Check className="w-3.5 h-3.5" />
                                      Uploaded
                                    </div>
                                  </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center gap-2 justify-between">
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => handleViewDocument(doc)}
                                      className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/10 rounded-lg transition-all border border-primary/20"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      View
                                    </button>
                                    <button
                                      onClick={() => handleReplaceDocument(doc)}
                                      className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-widest text-foreground hover:bg-secondary rounded-lg transition-all border border-border"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      Replace
                                    </button>
                                  </div>
                                  <button
                                    onClick={() => handleDeleteDocument(doc)}
                                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-widest text-red-600 hover:bg-red-500/10 rounded-lg transition-all border border-red-500/20"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete
                                  </button>
                                </div>

                                {/* Hidden File Input for Replace */}
                                <input
                                  ref={(el) => {
                                    if (el) fileInputRefs.current[doc] = el;
                                  }}
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg"
                                  className="hidden"
                                  onChange={(e) => handleFileInputChange(doc, e)}
                                />
                              </div>
                            ) : (
                              <div className="pl-12">
                                {/* Upload Area */}
                                <label className="flex items-center justify-center p-4 bg-card/50 border-2 border-dashed border-border rounded-xl hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer group">
                                  <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg"
                                    disabled={uploadingDocument === doc}
                                    className="hidden"
                                    onChange={(e) => handleFileInputChange(doc, e)}
                                  />
                                  <div className="flex items-center gap-2 text-primary group-hover:scale-105 transition-transform">
                                    <Upload className="w-4 h-4" />
                                    <span className="text-xs font-black uppercase tracking-widest">
                                      {uploadingDocument === doc ? "Uploading..." : "Upload"}
                                    </span>
                                  </div>
                                </label>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSendSelectedDocuments()}
                    disabled={selectedDocumentIds.length === 0 || isSendingSelectedDocuments}
                    className="w-full flex items-center justify-center gap-2 px-5 py-3 text-sm font-black uppercase tracking-widest text-white bg-primary rounded-xl shadow-lg shadow-primary/20 transition-all hover:scale-[1.01] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    <Send className="w-4 h-4" />
                    {isSendingSelectedDocuments
                      ? "Sending Selected Documents..."
                      : `Send Selected Documents (${selectedDocumentIds.length})`}
                  </button>

                  {allMandatoryUploaded && (
                    <div className="bg-green-500/5 border border-green-500/20 rounded-xl p-4 flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
                      <p className="text-sm font-bold text-green-700 dark:text-green-400">
                        All required documents uploaded. You can now proceed with offboarding.
                      </p>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-8 py-6 border-t border-border flex items-center justify-between bg-secondary/10">
          <button
            onClick={prevStep}
            disabled={currentStep === 1}
            className="flex items-center gap-2 px-6 py-3 text-sm font-black uppercase tracking-widest text-foreground bg-card border border-border rounded-xl hover:bg-secondary transition-all disabled:opacity-0"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-6 py-3 text-sm font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveSection}
              className="px-6 py-3 text-sm font-black uppercase tracking-widest rounded-xl border border-border bg-card hover:bg-secondary transition-all"
            >
              {(isSavingResignationDetails && currentStep === 2) || (isSavingNoticePeriod && currentStep === 4) || (isSavingClearanceChecklist && currentStep === 5) || (uploadingDocument && currentStep === 7) ? "Saving..." : "Save Section"}
            </button>
            <button
              onClick={currentStep === totalSteps ? handleSave : nextStep}
              disabled={currentStep === totalSteps && !isFinalReady()}
              className={`flex items-center gap-2 px-8 py-3 text-sm font-black uppercase tracking-widest rounded-xl shadow-lg transition-all ${currentStep === totalSteps && !isFinalReady()
                ? "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
                : "text-white bg-primary shadow-primary/20 hover:scale-[1.02] active:scale-[0.98]"
                }`}
            >
              {currentStep === totalSteps ? "Finish & Save" : "Next Step"}
              {currentStep !== totalSteps && <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
