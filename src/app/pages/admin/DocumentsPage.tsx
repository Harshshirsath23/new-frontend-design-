import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  FileText, Image, Upload, Search, Folder,
  Download, Trash2, Eye, LayoutList, Grid3x3,
  X, Edit, RefreshCw, Send,
  Layers, ChevronDown, Plus,
  Settings, FileSpreadsheet, EyeOff, FileArchive, SlidersHorizontal, Loader2
} from "lucide-react";
import { toast } from "sonner";
import documentsApi, {
  type AdminDocumentCategory,
  type BulkDistributionBatch,
} from "../../../api/documentsApi";
import {
  getCategoryLabel,
  mapBackendBatchToFrontend,
  mapBackendDocumentToFrontend,
  mapFrontendCategoryToBackend,
  mapFrontendStatusToBackend,
} from "./DocumentsUtils";
import type { BulkBatch, DocCategory, Document, PublishStatus, TargetAudience } from "./DocumentsTypes";
import { ZipBulkPreviewModal } from "./documents/ZipBulkPreviewModal";
import { useQuery } from "@tanstack/react-query";
import { getMasterListAll } from "../../modules/masters/api";

export type { DocCategory, PublishStatus, TargetAudience, Document, BulkBatch } from "./DocumentsTypes";

const BULK_UPLOADS_TAB = "Bulk Uploads" as const;
type DocumentsTab = DocCategory | typeof BULK_UPLOADS_TAB;

// Placeholder employees until employee master/list API is wired for audience targeting.
const EMPLOYEES = [
  { id: "EMP-001", name: "Arjun Sharma", dept: "Engineering", desig: "Senior Developer" },
  { id: "EMP-002", name: "Priya Nair", dept: "Human Resources", desig: "HR Manager" },
  { id: "EMP-003", name: "Vikram Mehta", dept: "Product", desig: "Product Manager" },
  { id: "EMP-004", name: "Sneha Krishnan", dept: "Design", desig: "UI/UX Designer" },
  { id: "EMP-005", name: "Rajesh Kumar", dept: "Engineering", desig: "DevOps Engineer" },
  { id: "EMP-006", name: "Ananya Iyer", dept: "Marketing", desig: "Marketing Specialist" },
  { id: "EMP-007", name: "Karthik Reddy", dept: "Analytics", desig: "Data Analyst" },
  { id: "EMP-008", name: "Divya Pillai", dept: "Finance", desig: "Finance Executive" },
];

const STATUS_COLOR: Record<PublishStatus, string> = {
  Draft: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
  Published: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
  Archived: "bg-slate-500/10 text-slate-400 border border-slate-500/20",
};

const TYPE_ICON: Record<Document["type"], React.ElementType> = {
  PDF: FileText,
  DOC: FileText,
  XLSX: FileSpreadsheet,
  IMG: Image,
  ZIP: FileArchive,
};

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

export function DocumentsPage() {
  // ─── Main States ─────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<DocumentsTab>(BULK_UPLOADS_TAB);
  const tabsInitializedRef = useRef(false);
  const [docCategories, setDocCategories] = useState<AdminDocumentCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categorySettingsOpen, setCategorySettingsOpen] = useState(false);
  const [visibilityDraft, setVisibilityDraft] = useState<Record<string, boolean>>({});
  const [savingVisibility, setSavingVisibility] = useState(false);
  const categorySettingsRef = useRef<HTMLDivElement>(null);
  const [zipPreviewBatch, setZipPreviewBatch] = useState<BulkDistributionBatch | null>(null);
  const [zipPreviewPublish, setZipPreviewPublish] = useState(false);
  const [docs, setDocs] = useState<Document[]>([]);
  const [batches, setBatches] = useState<BulkBatch[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [stats, setStats] = useState({
    totalDocs: 0,
    published: 0,
    archived: 0,
    batches: 0,
  });

  // ─── Filter States ────────────────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("All");
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filterUploadedBy, setFilterUploadedBy] = useState<string>("All");
  const [filterEmployee, setFilterEmployee] = useState<string>("All");
  const [filterDepartment, setFilterDepartment] = useState<string>("All");
  const [filterDesignation, setFilterDesignation] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [filterBatch, setFilterBatch] = useState<string>("All");
  const [filterMonth, setFilterMonth] = useState("All");
  const [filterYear, setFilterYear] = useState("All");
  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    filterType: "All",
    filterCategory: "All",
    dateFrom: "",
    dateTo: "",
    filterMonth: "All",
    filterYear: "All",
    filterUploadedBy: "All",
    filterEmployee: "All",
    filterDepartment: "All",
    filterDesignation: "All",
    filterStatus: "All",
    filterBatch: "All",
  });
  // ─── Filter Visibility States ────────────────────────────────────────────────
  // Search stays outside Customize Filters. Date/month/year and others are toggled via Customize.
  const DEFAULT_VISIBLE_FILTERS = {
    searchDocs: false,
    docType: false,
    dateFrom: false,
    dateTo: false,
    month: false,
    year: false,
    uploadedBy: false,
    publishStatus: false,
    employee: false,
    department: false,
    designation: false,
    bulkBatch: false,
  };

  const [visibleFilters, setVisibleFilters] = useState<typeof DEFAULT_VISIBLE_FILTERS>(() => {
    const savedFilters = localStorage.getItem("documents_visible_filters_v5");

    if (savedFilters) {
      try {
        return {
          ...DEFAULT_VISIBLE_FILTERS,
          ...JSON.parse(savedFilters),
          searchDocs: false, // search is always outside — not a customize toggle
        };
      } catch {
        return DEFAULT_VISIBLE_FILTERS;
      }
    }

    return DEFAULT_VISIBLE_FILTERS;
  });
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const customizeDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (customizeDropdownRef.current && !customizeDropdownRef.current.contains(event.target as Node)) {
        setIsCustomizeOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("documents_visible_filters_v5", JSON.stringify(visibleFilters));
  }, [visibleFilters]);

  const handleToggleFilterVisibility = (key: keyof typeof visibleFilters) => {
    if (key === "searchDocs") return;
    setVisibleFilters((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Bulk Upload Center — Customize Filters (search stays outside)
  const DEFAULT_BULK_VISIBLE_FILTERS = {
    dateFrom: false,
    dateTo: false,
    month: false,
    year: false,
  };
  const [bulkVisibleFilters, setBulkVisibleFilters] = useState<typeof DEFAULT_BULK_VISIBLE_FILTERS>(() => {
    try {
      const saved = localStorage.getItem("documents_bulk_visible_filters_v1");
      if (saved) return { ...DEFAULT_BULK_VISIBLE_FILTERS, ...JSON.parse(saved) };
    } catch {
      /* ignore */
    }
    return DEFAULT_BULK_VISIBLE_FILTERS;
  });
  const [isBulkCustomizeOpen, setIsBulkCustomizeOpen] = useState(false);
  const bulkCustomizeDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (bulkCustomizeDropdownRef.current && !bulkCustomizeDropdownRef.current.contains(event.target as Node)) {
        setIsBulkCustomizeOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    localStorage.setItem("documents_bulk_visible_filters_v1", JSON.stringify(bulkVisibleFilters));
  }, [bulkVisibleFilters]);

  // ─── Modal States ─────────────────────────────────────────────────────────────
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [bulkDistModalOpen, setBulkDistModalOpen] = useState(false);
  const [viewDocDetail, setViewDocDetail] = useState<Document | null>(null);
  const [editDoc, setEditDoc] = useState<Document | null>(null);
  const [replaceDoc, setReplaceDoc] = useState<Document | null>(null);

  // ─── Upload Form States ───────────────────────────────────────────────────────
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadDocName, setUploadDocName] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);

  // Distribution Form Fields (Single Upload)
  const [uploadCategory, setUploadCategory] = useState<DocCategory>("");
  const [uploadFileType, setUploadFileType] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [publishToEmployee, setPublishToEmployee] = useState(false);

  const resetUploadForm = useCallback(() => {
    setUploadFiles([]);
    setUploadDocName("");
    setUploadProgress(null);
    setIsDragOver(false);
    setUploadCategory("");
    setUploadFileType("");
    setUploadDescription("");
    setPublishToEmployee(false);
  }, []);

  // Bulk Distribution Form Fields
  const [bulkZipFile, setBulkZipFile] = useState<File | null>(null);
  const [bulkBatchName, setBulkBatchName] = useState("");
  const [bulkDescription, setBulkDescription] = useState("");
  const [bulkCategory, setBulkCategory] = useState<DocCategory>("");
  const [bulkFileType, setBulkFileType] = useState("");
  const [bulkProgress, setBulkProgress] = useState<number | null>(null);
  const [bulkSearch, setBulkSearch] = useState("");
  const [bulkDateFrom, setBulkDateFrom] = useState("");
  const [bulkDateTo, setBulkDateTo] = useState("");
  const [bulkFilterMonth, setBulkFilterMonth] = useState("All");
  const [bulkFilterYear, setBulkFilterYear] = useState("All");

  // Same masters list API used by Settings → Organization → Department / Designation
  const departmentsQ = useQuery({
    queryKey: ["masters", "Department", "documents-options"],
    queryFn: () => getMasterListAll("Department", { is_active: "true" }),
    staleTime: 5 * 60 * 1000,
  });
  const designationsQ = useQuery({
    queryKey: ["masters", "Designation", "documents-options"],
    queryFn: () => getMasterListAll("Designation", { is_active: "true" }),
    staleTime: 5 * 60 * 1000,
  });
  const fileTypesQ = useQuery({
    queryKey: ["masters", "DocumentFileType", "documents-options"],
    queryFn: () => getMasterListAll("DocumentFileType", { is_active: "true" }),
    staleTime: 5 * 60 * 1000,
  });

  const fileTypeOptions = useMemo(() => {
    return (fileTypesQ.data?.results ?? []).map((item) => {
      const extRaw = String(item.extension ?? item.code ?? "").toLowerCase();
      const ext = extRaw.startsWith(".") ? extRaw : `.${extRaw}`;
      return {
        code: String(item.code ?? ""),
        label: String(item.label ?? item.code ?? ext),
        extension: ext,
      };
    });
  }, [fileTypesQ.data?.results]);

  const fileTypeLabels = useMemo(() => {
    const map: Record<string, string> = {};
    fileTypeOptions.forEach((item) => {
      if (item.extension && item.label) map[item.extension] = item.label;
    });
    return map;
  }, [fileTypeOptions]);

  const filteredBatches = useMemo(() => {
    return batches.filter((batch) => {
      if (bulkSearch.trim()) {
        const q = bulkSearch.trim().toLowerCase();
        const hay = `${batch.batchName} ${batch.category || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (!batch.uploadDate) return !(bulkDateFrom || bulkDateTo || bulkFilterMonth !== "All" || bulkFilterYear !== "All");
      const d = new Date(batch.uploadDate);
      if (Number.isNaN(d.getTime())) return true;
      const iso = d.toISOString().slice(0, 10);
      if (bulkDateFrom && iso < bulkDateFrom) return false;
      if (bulkDateTo && iso > bulkDateTo) return false;
      if (bulkFilterMonth !== "All" && d.getMonth() + 1 !== Number(bulkFilterMonth)) return false;
      if (bulkFilterYear !== "All" && d.getFullYear() !== Number(bulkFilterYear)) return false;
      return true;
    });
  }, [batches, bulkSearch, bulkDateFrom, bulkDateTo, bulkFilterMonth, bulkFilterYear]);

  const departmentOptions = useMemo(
    () =>
      (departmentsQ.data?.results ?? []).map((item) => ({
        value: String(item.id),
        label: String(item.label ?? item.name ?? item.title ?? item.code ?? item.id),
      })),
    [departmentsQ.data?.results],
  );

  const designationOptions = useMemo(
    () =>
      (designationsQ.data?.results ?? []).map((item) => ({
        value: String(item.id),
        label: String(item.label ?? item.title ?? item.name ?? item.code ?? item.id),
      })),
    [designationsQ.data?.results],
  );

  const activeCategories = useMemo(
    () =>
      [...docCategories]
        .filter((c) => c.is_active)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.label.localeCompare(b.label)),
    [docCategories],
  );

  const visibleCategoryTabs = useMemo(
    () =>
      [...docCategories]
        .filter((c) => c.is_active && c.is_visible)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.label.localeCompare(b.label)),
    [docCategories],
  );

  const loadDocumentCategories = useCallback(async () => {
    setCategoriesLoading(true);
    try {
      const list = await documentsApi.listDocumentCategories();
      setDocCategories(list);
      const firstVisible = [...list]
        .filter((c) => c.is_active && c.is_visible)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.label.localeCompare(b.label))[0];

      setActiveTab((prev) => {
        if (!tabsInitializedRef.current) {
          return firstVisible?.code || BULK_UPLOADS_TAB;
        }
        if (prev === BULK_UPLOADS_TAB) return prev;
        if (list.some((c) => c.code === prev && c.is_active && c.is_visible)) return prev;
        return firstVisible?.code || BULK_UPLOADS_TAB;
      });
      tabsInitializedRef.current = true;
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Failed to load document categories");
      setDocCategories([]);
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocumentCategories();
  }, [loadDocumentCategories]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (categorySettingsRef.current && !categorySettingsRef.current.contains(event.target as Node)) {
        setCategorySettingsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const openCategorySettings = () => {
    const draft: Record<string, boolean> = {};
    activeCategories.forEach((c) => {
      draft[c.code] = c.is_visible;
    });
    setVisibilityDraft(draft);
    setCategorySettingsOpen((open) => !open);
  };

  const handleSaveCategoryVisibility = async () => {
    setSavingVisibility(true);
    try {
      const payload = activeCategories.map((c) => ({
        code: c.code,
        is_visible: Boolean(visibilityDraft[c.code]),
      }));
      await documentsApi.saveCategoryVisibility(payload);
      toast.success("Tab visibility updated");
      setCategorySettingsOpen(false);
      await loadDocumentCategories();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save tab visibility");
    } finally {
      setSavingVisibility(false);
    }
  };

  const openZipPreviewForBatch = async (batchId: string) => {
    setActionLoading(true);
    try {
      const detail = await documentsApi.getBulkBatch(batchId);
      setZipPreviewBatch(detail);
      setZipPreviewPublish(Boolean(detail.publish_to_employees));
    } catch (err: any) {
      toast.error(err?.message || "Failed to open batch preview");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteBulkBatch = async (batch: BulkBatch) => {
    const ok = window.confirm(
      `Delete bulk batch "${batch.batchName}"? Documents uploaded from this batch will also be hidden from employees.`,
    );
    if (!ok) return;
    setActionLoading(true);
    try {
      await documentsApi.deleteBulkBatch(batch.id);
      toast.success("Bulk upload batch deleted");
      if (zipPreviewBatch?.id === batch.id) setZipPreviewBatch(null);
      await Promise.all([loadBatches(), loadStatistics()]);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete bulk batch");
    } finally {
      setActionLoading(false);
    }
  };

  const loadStatistics = useCallback(async () => {
    try {
      const data = await documentsApi.getStatistics();
      setStats({
        totalDocs: data.total_documents ?? 0,
        published: data.published_documents ?? 0,
        archived:
          data.archived_documents ??
          data.draft_documents ??
          0,
        batches: data.bulk_upload_batches ?? 0,
      });
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadDocuments = useCallback(async () => {
    if (activeTab === BULK_UPLOADS_TAB) return;
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page: 1,
        page_size: 100,
        category: mapFrontendCategoryToBackend(activeTab),
      };

      if (appliedFilters.search.trim()) params.search = appliedFilters.search.trim();
      if (appliedFilters.filterType !== "All") params.file_type = appliedFilters.filterType;
      if (appliedFilters.filterStatus !== "All") {
        params.status = mapFrontendStatusToBackend(appliedFilters.filterStatus as PublishStatus);
      }
      if (appliedFilters.dateFrom) params.upload_date_from = appliedFilters.dateFrom;
      if (appliedFilters.dateTo) params.upload_date_to = appliedFilters.dateTo;
      if (appliedFilters.filterMonth !== "All") params.month = Number(appliedFilters.filterMonth);
      if (appliedFilters.filterYear !== "All") params.year = Number(appliedFilters.filterYear);
      if (appliedFilters.filterDepartment !== "All") params.department = appliedFilters.filterDepartment;
      if (appliedFilters.filterDesignation !== "All") params.designation = appliedFilters.filterDesignation;

      const response = await documentsApi.listDocuments(params as any);
      setDocs((response.results || []).map(mapBackendDocumentToFrontend));
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Failed to load documents");
      setDocs([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, appliedFilters]);

  const loadBatches = useCallback(async () => {
    try {
      const response = await documentsApi.listBulkBatches(1, 50);
      setBatches((response.results || []).map(mapBackendBatchToFrontend));
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Failed to load bulk batches");
      setBatches([]);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadStatistics(), loadDocuments(), loadBatches()]);
  }, [loadStatistics, loadDocuments, loadBatches]);

  useEffect(() => {
    loadStatistics();
    loadBatches();
  }, [loadStatistics, loadBatches]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // ─── Auto-apply filters (no Apply button) ────────────────────────────────────
  // Debounce search so typing does not hit the API on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedFilters((prev) =>
        prev.search === search ? prev : { ...prev, search },
      );
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Apply select/date filters immediately on change.
  useEffect(() => {
    setAppliedFilters((prev) => {
      if (
        prev.filterType === filterType &&
        prev.filterCategory === filterCategory &&
        prev.dateFrom === dateFrom &&
        prev.dateTo === dateTo &&
        prev.filterUploadedBy === filterUploadedBy &&
        prev.filterEmployee === filterEmployee &&
        prev.filterDepartment === filterDepartment &&
        prev.filterDesignation === filterDesignation &&
        prev.filterStatus === filterStatus &&
        prev.filterBatch === filterBatch &&
        prev.filterMonth === filterMonth &&
        prev.filterYear === filterYear
      ) {
        return prev;
      }
      return {
        ...prev,
        filterType,
        filterCategory,
        dateFrom,
        dateTo,
        filterUploadedBy,
        filterEmployee,
        filterDepartment,
        filterDesignation,
        filterStatus,
        filterBatch,
        filterMonth,
        filterYear,
      };
    });
  }, [
    filterType,
    filterCategory,
    dateFrom,
    dateTo,
    filterUploadedBy,
    filterEmployee,
    filterDepartment,
    filterDesignation,
    filterStatus,
    filterBatch,
    filterMonth,
    filterYear,
  ]);

  const resetFilters = () => {
    setSearch("");
    setFilterType("All");
    setFilterCategory("All");
    setDateFrom("");
    setDateTo("");
    setFilterUploadedBy("All");
    setFilterEmployee("All");
    setFilterDepartment("All");
    setFilterDesignation("All");
    setFilterStatus("All");
    setFilterBatch("All");
    setFilterMonth("All");
    setFilterYear("All");

    setAppliedFilters({
      search: "",
      filterType: "All",
      filterCategory: "All",
      dateFrom: "",
      dateTo: "",
      filterUploadedBy: "All",
      filterEmployee: "All",
      filterDepartment: "All",
      filterDesignation: "All",
      filterStatus: "All",
      filterBatch: "All",
      filterMonth: "All",
      filterYear: "All",
    });

    toast.success("Filters cleared successfully");
  };

  // ─── Client-side refinements (employee master UUID filter deferred) ───────────
  const filteredDocs = docs.filter((d) => {
    const {
      filterUploadedBy,
      filterEmployee,
      filterBatch,
    } = appliedFilters;

    if (filterUploadedBy !== "All" && d.uploadedBy !== filterUploadedBy) return false;
    if (filterEmployee !== "All" && d.employeeId !== filterEmployee) return false;
    if (filterBatch !== "All" && d.batchName !== filterBatch) return false;
    return true;
  });

  const availableYears = Array.from(
    new Set(
      [
        ...docs.map((doc) => new Date(`${doc.uploadDate}T00:00:00`).getFullYear()),
        new Date().getFullYear(),
      ].filter((year) => !Number.isNaN(year))
    )
  ).sort((a, b) => b - a);

  // ─── Document Actions ─────────────────────────────────────────────────────────

  const handleDownload = async (doc: Document) => {
    try {
      const filename = doc.originalFileName || `${doc.name}.${doc.type.toLowerCase()}`;
      await documentsApi.downloadDocument(doc.id, filename);
      toast.success(`Downloading ${doc.name}`);
    } catch (err: any) {
      toast.error(err?.message || "Download failed");
    }
  };

  const handleTogglePublish = async (id: string, newStatus: PublishStatus) => {
    setActionLoading(true);
    try {
      if (newStatus === "Published") {
        await documentsApi.publishDocument(id, {
          audience: { audience_type: "ALL_EMPLOYEES" },
        });
      } else {
        await documentsApi.unpublishDocument(id);
      }
      toast.success(`Document status updated to ${newStatus}`);
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update publish status");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this document?")) return;
    setActionLoading(true);
    try {
      await documentsApi.deleteDocument(id);
      toast.success("Document deleted successfully");
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete document");
    } finally {
      setActionLoading(false);
    }
  };

  const buildAudiencePayload = (
    audience: TargetAudience,
    deptId: string,
    desigId: string,
  ): { audience_type: "ALL_EMPLOYEES" | "DEPARTMENT" | "DESIGNATION"; department?: string; designation?: string } | null => {
    if (audience === "All Employees") {
      return { audience_type: "ALL_EMPLOYEES" };
    }
    if (audience === "Department") {
      if (!deptId) {
        toast.error("Please select a department");
        return null;
      }
      return { audience_type: "DEPARTMENT", department: deptId };
    }
    if (audience === "Designation") {
      if (!desigId) {
        toast.error("Please select a designation");
        return null;
      }
      return { audience_type: "DESIGNATION", designation: desigId };
    }
    toast.error("Selected Employees targeting will use the employee API later. Please use All Employees, Department, or Designation for now.");
    return null;
  };

  const handleSaveEdit = async () => {
    if (!editDoc) return;

    let audiencePayload: ReturnType<typeof buildAudiencePayload> | undefined;
    if (editDoc.publishedStatus === "Published") {
      const deptId =
        editDoc.targetAudience === "Department"
          ? (departmentOptions.find((o) => o.value === editDoc.targetValue || o.label === editDoc.targetValue)?.value || "")
          : "";
      const desigId =
        editDoc.targetAudience === "Designation"
          ? (designationOptions.find((o) => o.value === editDoc.targetValue || o.label === editDoc.targetValue)?.value || "")
          : "";
      audiencePayload = buildAudiencePayload(editDoc.targetAudience, deptId, desigId);
      if (!audiencePayload) return;
    }

    setActionLoading(true);
    try {
      await documentsApi.updateDocument(editDoc.id, {
        document_name: editDoc.name,
        category: editDoc.category,
      });

      if (editDoc.publishedStatus === "Published" && audiencePayload) {
        await documentsApi.publishDocument(editDoc.id, { audience: audiencePayload });
      } else if (editDoc.publishedStatus === "Archived" || editDoc.publishedStatus === "Draft") {
        const current = docs.find((d) => d.id === editDoc.id);
        if (current?.publishedStatus === "Published") {
          await documentsApi.unpublishDocument(editDoc.id);
        }
      }

      toast.success("Document metadata updated");
      setEditDoc(null);
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update document");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReplaceFile = async (file: File) => {
    if (!replaceDoc) return;

    const allowed = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".jpg", ".jpeg", ".png"];
    const ext = `.${(file.name.split(".").pop() || "").toLowerCase()}`;
    if (!allowed.includes(ext)) {
      toast.error(`Unsupported file type. Allowed: ${allowed.join(", ")}`);
      return;
    }

    setActionLoading(true);
    try {
      await documentsApi.replaceFile(replaceDoc.id, file);
      toast.success(`File replaced with: ${file.name}`);
      setReplaceDoc(null);
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to replace file");
    } finally {
      setActionLoading(false);
    }
  };

  // ─── Real File Upload Flow ────────────────────────────────────────────────────

  const NORMAL_UPLOAD_EXTS = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".jpg", ".jpeg", ".png"];
  const MAX_ZIP_BYTES = 200 * 1024 * 1024; // 200 MB — matches backend MAX_ZIP_SIZE_BYTES

  const isZipFile = (file: File) => file.name.toLowerCase().endsWith(".zip");

  const triggerFileUpload = async () => {
    if (uploadFiles.length === 0) {
      toast.error("Please drop or select a file first");
      return;
    }

    // Single-file upload only (ZIP is handled via Bulk Upload)
    if (uploadFiles.some(isZipFile)) {
      toast.error("ZIP files must be uploaded from Bulk Upload.");
      return;
    }

    const docName =
      uploadDocName.trim() ||
      uploadFiles[0].name.replace(/\.[^.]+$/, "") ||
      uploadFiles[0].name;

    const selectedType = fileTypeOptions.find((t) => t.code === uploadFileType);
    for (const file of uploadFiles) {
      const ext = `.${(file.name.split(".").pop() || "").toLowerCase()}`;
      if (!NORMAL_UPLOAD_EXTS.includes(ext)) {
        toast.error(`Unsupported file type '${ext}'. Allowed: ${NORMAL_UPLOAD_EXTS.join(", ")}`);
        return;
      }
      if (selectedType && ext !== selectedType.extension) {
        toast.error(`Selected file type is ${selectedType.label}. Please upload ${selectedType.extension} files only.`);
        return;
      }
    }

    setUploadProgress(10);
    setActionLoading(true);
    try {
      await documentsApi.uploadDocuments({
        files: uploadFiles,
        category: uploadCategory || "",
        document_name: docName,
        description: uploadDescription.trim() || undefined,
        batch_name: uploadFiles.length > 1 ? docName : undefined,
        publish_to_employees: publishToEmployee,
      });
      setUploadProgress(100);
      toast.success(
        uploadCategory
          ? "Document uploaded successfully!"
          : "Document uploaded — visible under Bulk Uploads (no category selected).",
      );
      setUploadModalOpen(false);
      resetUploadForm();
      await refreshAll();
      if (!uploadCategory) setActiveTab(BULK_UPLOADS_TAB);
    } catch (err: any) {
      setUploadProgress(null);
      toast.error(err?.message || "Upload failed");
    } finally {
      setActionLoading(false);
    }
  };

  // ─── Real Bulk Distribution ZIP Upload Flow ───────────────────────────────────

  const triggerBulkDistribution = async () => {
    if (!bulkZipFile) {
      toast.error("Please upload a ZIP file first");
      return;
    }
    if (!bulkBatchName.trim()) {
      toast.error("Please specify a document / batch name");
      return;
    }

    setBulkProgress(20);
    setActionLoading(true);

    try {
      const result = await documentsApi.previewBulkDistribution({
        zip_file: bulkZipFile,
        batch_name: bulkBatchName.trim(),
        category: bulkCategory || "",
        mapping_strategy: "EMPLOYEE_ID",
        publish_to_employees: true,
      });

      setBulkProgress(100);
      setZipPreviewPublish(true);
      setZipPreviewBatch(result);
      setBulkDistModalOpen(false);
      setBulkProgress(null);
      setBulkZipFile(null);
      setBulkBatchName("");
      setBulkDescription("");
      setBulkCategory("");
      setBulkFileType("");
      await loadBatches();
      toast.success(`Preview ready for "${result.batch_name}"`);
    } catch (err: any) {
      setBulkProgress(null);
      toast.error(err?.message || "ZIP preview failed");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="portal-page admin-dashboard space-y-6">

      {/* ── Dashboard Cards ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Documents", val: stats.totalDocs, color: "text-purple-400 bg-purple-500/10 border-purple-500/20" },
          { label: "Published Documents", val: stats.published, color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" },
          { label: "Archived Documents", val: stats.archived, color: "text-amber-400 bg-amber-500/10 border-amber-500/20" },
          { label: "Bulk Upload Batches", val: stats.batches, color: "text-blue-400 bg-blue-500/10 border-blue-500/20" },
        ].map((item, idx) => (
          <div key={idx} className="bg-card border border-border p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{item.label}</span>
            <div className="flex items-baseline justify-between mt-2">
              <span className="text-2xl font-bold text-foreground">{item.val}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${item.color}`}>Stat</span>
            </div>
          </div>
        ))}
      </div>

      {/* ── Navigation / Tabs ────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {categoriesLoading && (
            <span className="flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading tabs...
            </span>
          )}
          {!categoriesLoading && visibleCategoryTabs.map((tab) => (
            <button
              key={tab.code}
              onClick={() => setActiveTab(tab.code)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all border ${activeTab === tab.code
                ? "bg-primary text-primary-foreground border-transparent shadow-sm"
                : "bg-card text-muted-foreground border-border hover:bg-secondary hover:text-foreground"
                }`}
            >
              <Folder className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
          <button
            onClick={() => setActiveTab(BULK_UPLOADS_TAB)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all border ${activeTab === BULK_UPLOADS_TAB
              ? "bg-primary text-primary-foreground border-transparent shadow-sm"
              : "bg-card text-muted-foreground border-border hover:bg-secondary hover:text-foreground"
              }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {BULK_UPLOADS_TAB}
          </button>

          <div className="relative" ref={categorySettingsRef}>
            <button
              type="button"
              onClick={openCategorySettings}
              title="Configure visible category tabs"
              className="flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            {categorySettingsOpen && (
              <div className="absolute left-0 mt-2 w-72 bg-card border border-border rounded-xl shadow-xl z-50 p-4 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                  <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-primary" /> Visible Tabs
                  </h4>
                  <span className="text-[10px] text-muted-foreground font-semibold">Active categories</span>
                </div>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {activeCategories.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">No active document categories found.</p>
                  ) : (
                    activeCategories.map((cat) => (
                      <label
                        key={cat.code}
                        className="flex items-center justify-between cursor-pointer group text-xs text-foreground select-none gap-2"
                      >
                        <span className="group-hover:text-primary transition-colors truncate">
                          {cat.label}
                          <span className="ml-1 text-[10px] text-muted-foreground font-mono">({cat.code})</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(visibilityDraft[cat.code])}
                          onChange={(e) =>
                            setVisibilityDraft((prev) => ({ ...prev, [cat.code]: e.target.checked }))
                          }
                          className="w-4 h-4 rounded border-border text-primary focus:ring-primary bg-secondary cursor-pointer shrink-0"
                        />
                      </label>
                    ))
                  )}
                </div>
                <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setCategorySettingsOpen(false)}
                    className="px-3 py-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCategoryVisibility}
                    disabled={savingVisibility || activeCategories.length === 0}
                    className="px-3 py-1.5 text-[11px] font-bold bg-primary text-primary-foreground rounded-lg disabled:opacity-60"
                  >
                    {savingVisibility ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              resetUploadForm();
              setUploadModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-foreground text-primary-foreground text-xs font-semibold rounded-lg hover:bg-accent transition-colors shadow-sm"
          >
            <Upload className="w-3.5 h-3.5" /> Upload Document
          </button>
          <button
            onClick={() => {
              setBulkZipFile(null);
              setBulkBatchName("");
              setBulkDescription("");
              setBulkCategory("");
              setBulkFileType("");
              setBulkProgress(null);
              setBulkDistModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-lg hover:bg-primary/95 transition-colors shadow-sm"
          >
            <Layers className="w-3.5 h-3.5" /> Bulk Upload
          </button>
        </div>
      </div>

      {/* ── Bulk Upload Center View ────────────────────────────────────────── */}
      {activeTab === BULK_UPLOADS_TAB ? (
        <div className="space-y-4">
          <div className="bg-card border border-border p-4 rounded-xl shadow-sm space-y-3 relative z-20">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-foreground flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-primary" /> Bulk Upload Filters
              </span>
              <div className="flex items-center gap-3">
                <div className="relative" ref={bulkCustomizeDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsBulkCustomizeOpen(!isBulkCustomizeOpen)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-semibold rounded-lg transition-colors outline-none cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-muted-foreground" />
                    Customize Filters
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                  {isBulkCustomizeOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-card border border-border rounded-xl shadow-xl z-50 p-4 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                        <h4 className="text-xs font-bold text-foreground">Filter Options</h4>
                        <span className="text-[10px] text-muted-foreground font-semibold">Toggle</span>
                      </div>
                      <div className="space-y-2.5">
                        {[
                          { key: "month" as const, label: "Month" },
                          { key: "year" as const, label: "Year" },
                          { key: "dateFrom" as const, label: "Date From" },
                          { key: "dateTo" as const, label: "Date To" },
                        ].map((opt) => (
                          <label key={opt.key} className="flex items-center justify-between cursor-pointer group text-xs text-foreground select-none">
                            <span className="group-hover:text-primary transition-colors">{opt.label}</span>
                            <input
                              type="checkbox"
                              checked={bulkVisibleFilters[opt.key]}
                              onChange={() =>
                                setBulkVisibleFilters((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))
                              }
                              className="w-4 h-4 rounded border-border text-primary focus:ring-primary bg-secondary cursor-pointer"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBulkSearch("");
                    setBulkDateFrom("");
                    setBulkDateTo("");
                    setBulkFilterMonth("All");
                    setBulkFilterYear("All");
                  }}
                  className="text-xs font-bold text-rose-500 hover:text-rose-600 transition-colors"
                >
                  Clear filters
                </button>
              </div>
            </div>

            {/* Search always outside customize */}
            <div className="space-y-1.5 max-w-xl">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Search Batches</label>
              <div className="relative">
                <input
                  value={bulkSearch}
                  onChange={(e) => setBulkSearch(e.target.value)}
                  placeholder="Search by batch name or category..."
                  className="w-full h-9 text-xs bg-background border border-border rounded-lg pl-3 pr-10 text-foreground placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              </div>
            </div>

            {(bulkVisibleFilters.month || bulkVisibleFilters.year || bulkVisibleFilters.dateFrom || bulkVisibleFilters.dateTo) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {bulkVisibleFilters.month && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Month</label>
                    <select
                      value={bulkFilterMonth}
                      onChange={(e) => setBulkFilterMonth(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    >
                      <option value="All">All Months</option>
                      {MONTHS.map((m) => (
                        <option key={m.value} value={String(m.value)}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                )}
                {bulkVisibleFilters.year && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Year</label>
                    <select
                      value={bulkFilterYear}
                      onChange={(e) => setBulkFilterYear(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    >
                      <option value="All">All Years</option>
                      {availableYears.map((year) => (
                        <option key={year} value={String(year)}>{year}</option>
                      ))}
                    </select>
                  </div>
                )}
                {bulkVisibleFilters.dateFrom && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date From</label>
                    <input
                      type="date"
                      value={bulkDateFrom}
                      onChange={(e) => setBulkDateFrom(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    />
                  </div>
                )}
                {bulkVisibleFilters.dateTo && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date To</label>
                    <input
                      type="date"
                      value={bulkDateTo}
                      onChange={(e) => setBulkDateTo(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

        <div className="flat-card bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-foreground">Bulk Upload Center</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Manage and audit bulk distribution batches</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-secondary border-b border-border text-left">
                  {["Batch Name", "Upload Date", "Total", "Completed", "Pending", "Unmatched", "Failed", "Actions"].map((h) => (
                    <th key={h} className="px-6 py-3.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredBatches.map((batch) => (
                  <tr key={batch.id} className="hover:bg-secondary/35 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-foreground">
                      <div>{batch.batchName}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        {batch.category
                          ? getCategoryLabel(batch.category, docCategories)
                          : "Bulk only (no category)"}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {batch.uploadDate
                        ? new Date(batch.uploadDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                        : "—"}
                    </td>
                    <td className="px-6 py-4 text-sm text-foreground">{batch.totalFiles}</td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                        {batch.successCount}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                        {batch.pendingCount}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-bold text-slate-400 bg-slate-500/10 border border-slate-500/20 px-2 py-0.5 rounded-full">
                        {batch.unmatchedCount}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {batch.failedCount > 0 ? (
                        <span className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full">
                          {batch.failedCount}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openZipPreviewForBatch(batch.id)}
                          disabled={actionLoading}
                          title="View / reopen batch"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-primary bg-primary/5 hover:bg-primary/10 border border-primary/10 transition-all disabled:opacity-60"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteBulkBatch(batch)}
                          disabled={actionLoading}
                          title="Delete batch"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-rose-500 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/15 transition-all disabled:opacity-60"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredBatches.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-sm text-muted-foreground">
                      No bulk batches found matching filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      ) : (
        /* ── Documents / Categories Tabs View ─────────────────────────────── */
        <div className="space-y-4">

          {/* ── Filters Panel ──────────────────────────────────────────────── */}
          <div className="bg-card border border-border p-5 rounded-xl shadow-sm space-y-5 relative z-20">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <span className="text-xs font-bold text-foreground flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-primary" /> Filters & Query options
              </span>
              <div className="flex items-center gap-3">
                {/* Customize Filters Button & Popover */}
                <div className="relative" ref={customizeDropdownRef}>
                  <button
                    onClick={() => setIsCustomizeOpen(!isCustomizeOpen)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-semibold rounded-lg transition-colors outline-none cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-muted-foreground animate-hover-spin" />
                    Customize Filters
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground transition-transform duration-200" />
                  </button>
                  {isCustomizeOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-card border border-border rounded-xl shadow-xl z-50 p-4 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                        <h4 className="text-xs font-bold text-foreground">Filter Options</h4>
                        <span className="text-[10px] text-muted-foreground font-semibold">Toggle to show/hide</span>
                      </div>
                      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                        {[
                          { key: "docType", label: "Document Type" },
                          { key: "dateFrom", label: "Date From" },
                          { key: "dateTo", label: "Date To" },
                          { key: "month", label: "Month" },
                          { key: "year", label: "Year" },
                          { key: "uploadedBy", label: "Uploaded By" },
                          { key: "publishStatus", label: "Publish Status" },
                          { key: "employee", label: "Employee" },
                          { key: "department", label: "Department" },
                          { key: "designation", label: "Designation" },
                          { key: "bulkBatch", label: "Bulk Upload Batch" },
                        ].map((opt) => (
                          <label key={opt.key} className="flex items-center justify-between cursor-pointer group text-xs text-foreground select-none">
                            <span className="group-hover:text-primary transition-colors">{opt.label}</span>
                            <input
                              type="checkbox"
                              checked={visibleFilters[opt.key as keyof typeof visibleFilters]}
                              onChange={() => handleToggleFilterVisibility(opt.key as keyof typeof visibleFilters)}
                              className="w-4 h-4 rounded border-border text-primary focus:ring-primary bg-secondary cursor-pointer"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={resetFilters}
                  className="text-xs font-bold text-rose-500 hover:text-rose-600 transition-colors outline-none"
                >
                  Clear all filters
                </button>
              </div>
            </div>


            {/* Search always outside Customize Filters */}
            <div className="space-y-1.5 max-w-xl">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Search Documents</label>
              <div className="relative">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, employee, batch..."
                  className="w-full h-9 text-xs bg-background border border-border rounded-lg pl-3 pr-10 text-foreground placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                />
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              </div>
            </div>

            {/* Optional filters from Customize Filters */}
            {(visibleFilters.docType || visibleFilters.publishStatus || visibleFilters.dateFrom || visibleFilters.dateTo || visibleFilters.month || visibleFilters.year) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {visibleFilters.docType && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Document Type</label>
                    <select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    >
                      <option value="All">All Types</option>
                      {fileTypeOptions.length > 0
                        ? fileTypeOptions.map((ft) => (
                            <option key={ft.code} value={ft.code}>{ft.label}</option>
                          ))
                        : (
                          <>
                            <option value="PDF">PDF</option>
                            <option value="DOC">DOC</option>
                            <option value="XLSX">XLSX</option>
                            <option value="IMG">IMG</option>
                            <option value="ZIP">ZIP</option>
                          </>
                        )}
                    </select>
                  </div>
                )}
                {visibleFilters.publishStatus && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Publish Status</label>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Draft">Draft</option>
                      <option value="Published">Published</option>
                      <option value="Archived">Archived</option>
                    </select>
                  </div>
                )}
                {visibleFilters.month && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Month</label>
                    <select
                      value={filterMonth}
                      onChange={(e) => setFilterMonth(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    >
                      <option value="All">All Months</option>
                      {MONTHS.map((m) => (
                        <option key={m.value} value={String(m.value)}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                )}
                {visibleFilters.year && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Year</label>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    >
                      <option value="All">All Years</option>
                      {availableYears.map((year) => (
                        <option key={year} value={String(year)}>{year}</option>
                      ))}
                    </select>
                  </div>
                )}
                {visibleFilters.dateFrom && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date From</label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    />
                  </div>
                )}
                {visibleFilters.dateTo && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date To</label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                    />
                  </div>
                )}
              </div>
            )}

            {/* ── Advanced Filters Section ─────────────────────────────────── */}
            {(visibleFilters.uploadedBy || visibleFilters.employee || visibleFilters.department || visibleFilters.designation || visibleFilters.bulkBatch) && (
              <div className="pt-4 border-t border-border/60 space-y-3">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[10px] font-bold text-foreground uppercase tracking-wider">More Filters</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">

                  {/* Uploaded By */}
                  {visibleFilters.uploadedBy && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Uploaded By</label>
                      <select
                        value={filterUploadedBy}
                        onChange={(e) => setFilterUploadedBy(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        <option value="All">All Authors</option>
                        <option value="Admin">Admin</option>
                        <option value="Priya Nair">Priya Nair</option>
                        <option value="System">System</option>
                      </select>
                    </div>
                  )}

                  {/* Employee */}
                  {visibleFilters.employee && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Employee</label>
                      <select
                        value={filterEmployee}
                        onChange={(e) => setFilterEmployee(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        <option value="All">All Employees</option>
                        {EMPLOYEES.map((e) => (
                          <option key={e.id} value={e.id}>{e.name} ({e.id})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Department */}
                  {visibleFilters.department && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Department</label>
                      <select
                        value={filterDepartment}
                        onChange={(e) => setFilterDepartment(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        <option value="All">All Departments</option>
                        {departmentsQ.isLoading && <option value="" disabled>Loading departments...</option>}
                        {departmentOptions.map((d) => (
                          <option key={d.value} value={d.value}>{d.label}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Designation */}
                  {visibleFilters.designation && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Designation</label>
                      <select
                        value={filterDesignation}
                        onChange={(e) => setFilterDesignation(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        <option value="All">All Designations</option>
                        {designationsQ.isLoading && <option value="" disabled>Loading designations...</option>}
                        {designationOptions.map((d) => (
                          <option key={d.value} value={d.value}>{d.label}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Bulk Upload Batch */}
                  {visibleFilters.bulkBatch && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Bulk Upload Batch</label>
                      <select
                        value={filterBatch}
                        onChange={(e) => setFilterBatch(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        <option value="All">All Batches</option>
                        {batches.map((b) => (
                          <option key={b.id} value={b.batchName}>{b.batchName}</option>
                        ))}
                      </select>
                    </div>
                  )}

                </div>
              </div>
            )}
          </div>

          {/* ── Documents List/Grid ────────────────────────────────────────── */}
          <div className="flat-card bg-card border border-border rounded-xl overflow-hidden shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-border">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                {activeTab}
                <span className="text-xs font-normal text-muted-foreground">({filteredDocs.length} files)</span>
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
              </h2>
              <div className="flex bg-secondary border border-border rounded-lg p-1 gap-1">
                {(["list", "grid"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setViewMode(m)}
                    className={`p-1.5 rounded-md transition-all duration-150 ${viewMode === m
                      ? "bg-card border border-border text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                    title={m === "list" ? "List view" : "Grid view"}
                  >
                    {m === "list" ? <LayoutList className="w-4 h-4" /> : <Grid3x3 className="w-4 h-4" />}
                  </button>
                ))}
              </div>
            </div>

            {/* List/Grid Content container with smooth transitions */}
            <div key={activeTab} className="min-h-[350px] transition-all duration-300 ease-in-out animate-in fade-in slide-in-from-bottom-1">
              {/* List View */}
              {viewMode === "list" ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-secondary border-b border-border text-left">
                        {[
                          "Document Name",
                          "Type",
                          "Category",
                          "Uploaded By",
                          "Upload Date",
                          "Published Status",
                          "Target Audience",
                          "Batch Name",
                          "File Count",
                          "Actions",
                        ].map((h) => (
                          <th key={h} className="px-6 py-3.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredDocs.map((doc) => {
                        const Icon = TYPE_ICON[doc.type] || FileText;
                        return (
                          <tr key={doc.id} className="hover:bg-secondary/35 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-secondary border border-border rounded-lg flex items-center justify-center flex-shrink-0">
                                  <Icon className="w-4 h-4 text-muted-foreground" />
                                </div>
                                <span className="text-sm font-semibold text-foreground">{doc.name}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-xs font-semibold text-muted-foreground">{doc.type}</td>
                            <td className="px-6 py-4 text-xs font-semibold text-muted-foreground">
                              {getCategoryLabel(doc.category, docCategories)}
                            </td>
                            <td className="px-6 py-4 text-xs text-muted-foreground">{doc.uploadedBy}</td>
                            <td className="px-6 py-4 text-xs text-muted-foreground">
                              {new Date(doc.uploadDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                            </td>
                            <td className="px-6 py-4">
                              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${STATUS_COLOR[doc.publishedStatus]}`}>
                                {doc.publishedStatus}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-col">
                                <span className="text-xs font-bold text-foreground">{doc.targetAudience}</span>
                                {doc.targetValue && (
                                  <span className="text-[10px] text-muted-foreground mt-0.5 font-semibold">({doc.targetValue})</span>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-xs text-muted-foreground font-semibold">{doc.batchName || "—"}</td>
                            <td className="px-6 py-4 text-xs text-muted-foreground">{doc.fileCount || 1}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => setViewDocDetail(doc)}
                                  className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                                  title="View"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDownload(doc)}
                                  className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                                  title="Download"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setEditDoc(doc)}
                                  className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                                  title="Edit"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setReplaceDoc(doc)}
                                  className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                                  title="Replace File"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                {doc.publishedStatus === "Published" ? (
                                  <button
                                    onClick={() => handleTogglePublish(doc.id, "Draft")}
                                    className="p-1.5 rounded-md hover:bg-secondary text-amber-500 hover:text-amber-600 transition-colors"
                                    title="Unpublish"
                                  >
                                    <EyeOff className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleTogglePublish(doc.id, "Published")}
                                    className="p-1.5 rounded-md hover:bg-secondary text-emerald-500 hover:text-emerald-600 transition-colors"
                                    title="Publish"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  onClick={() => handleDelete(doc.id)}
                                  className="p-1.5 rounded-md hover:bg-rose-500/10 text-rose-500 hover:text-rose-600 transition-colors"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {loading ? (
                        <tr>
                          <td colSpan={10} className="text-center py-12">
                            <div className="flex flex-col items-center text-muted-foreground">
                              <Loader2 className="w-8 h-8 mb-3 animate-spin opacity-40" />
                              <p className="text-sm font-semibold">Loading documents...</p>
                            </div>
                          </td>
                        </tr>
                      ) : filteredDocs.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="text-center py-12">
                            <div className="flex flex-col items-center text-muted-foreground">
                              <FileText className="w-10 h-10 mb-3 opacity-20" />
                              <p className="text-sm font-semibold">No documents found matching filters.</p>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* Grid View */
                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {filteredDocs.map((doc) => {
                    const Icon = TYPE_ICON[doc.type] || FileText;
                    return (
                      <div
                        key={doc.id}
                        className="border border-border rounded-xl p-4 bg-background/50 hover:border-foreground/35 hover:shadow-sm transition-all group cursor-pointer flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between">
                            <div className="w-10 h-10 rounded-lg bg-secondary border border-border flex items-center justify-center mb-3">
                              <Icon className="w-5 h-5 text-muted-foreground" />
                            </div>
                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${STATUS_COLOR[doc.publishedStatus]}`}>
                              {doc.publishedStatus}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-foreground truncate" title={doc.name}>
                            {doc.name}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 font-medium">{doc.size} • {doc.type}</p>
                          <div className="mt-3 flex flex-wrap gap-1">
                            <span className="text-[9px] font-bold text-muted-foreground bg-secondary border border-border px-2 py-0.5 rounded">
                              {getCategoryLabel(doc.category, docCategories)}
                            </span>
                            {doc.batchName && (
                              <span className="text-[9px] font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded truncate max-w-[120px]">
                                {doc.batchName}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-muted-foreground truncate max-w-[100px]">
                            Target: {doc.targetAudience}
                          </span>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => setViewDocDetail(doc)}
                              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDownload(doc)}
                              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(doc.id)}
                              className="p-1 rounded hover:bg-rose-500/10 text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filteredDocs.length === 0 && (
                    <div className="col-span-full py-12 flex flex-col items-center text-muted-foreground">
                      <FileText className="w-12 h-12 mb-3 opacity-20" />
                      <p className="text-sm font-semibold">No documents found matching filters.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Single Document Upload ─────────────────────────────────── */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-foreground text-sm">Upload Document</h3>
              </div>
              <button
                onClick={() => {
                  setUploadModalOpen(false);
                  resetUploadForm();
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Document Name</label>
                <input
                  value={uploadDocName}
                  onChange={(e) => setUploadDocName(e.target.value)}
                  placeholder="e.g. Employee Handbook"
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-1 focus:ring-primary outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Category</label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                  >
                    <option value="">Optional</option>
                    {activeCategories.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">File Type</label>
                  <select
                    value={uploadFileType}
                    onChange={(e) => setUploadFileType(e.target.value)}
                    className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                  >
                    <option value="">All allowed</option>
                    {fileTypeOptions.map((ft) => (
                      <option key={ft.code} value={ft.code}>{ft.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Description</label>
                <textarea
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                  rows={2}
                  placeholder="Optional description"
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-1 focus:ring-primary outline-none resize-none"
                />
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  if (e.dataTransfer.files.length > 0) {
                    const files = Array.from(e.dataTransfer.files);
                    if (files.some((f) => f.name.toLowerCase().endsWith(".zip"))) {
                      toast.error("ZIP files must be uploaded from Bulk Upload.");
                      return;
                    }
                    setUploadFiles(files);
                    if (!uploadDocName.trim() && files[0]) {
                      setUploadDocName(files[0].name.replace(/\.[^/.]+$/, ""));
                    }
                  }
                }}
                className={`border border-dashed rounded-lg px-3 py-4 text-center flex flex-col items-center justify-center transition-all ${
                  isDragOver ? "border-primary bg-primary/10" : "border-border hover:border-foreground/35 bg-background/50"
                }`}
              >
                <Upload className="w-5 h-5 text-muted-foreground mb-1.5" />
                <p className="text-[11px] font-semibold text-foreground">
                  Drop files or{" "}
                  <button
                    type="button"
                    onClick={() => document.getElementById("file-select-trigger")?.click()}
                    className="text-primary hover:underline"
                  >
                    browse
                  </button>
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">PDF, DOC, XLSX, IMG · max 10MB</p>
                <input
                  type="file"
                  multiple
                  accept={
                    uploadFileType
                      ? fileTypeOptions.find((t) => t.code === uploadFileType)?.extension || NORMAL_UPLOAD_EXTS.join(",")
                      : NORMAL_UPLOAD_EXTS.join(",")
                  }
                  onChange={(e) => {
                    if (e.target.files) {
                      const files = Array.from(e.target.files);
                      if (files.some((f) => f.name.toLowerCase().endsWith(".zip"))) {
                        toast.error("ZIP files must be uploaded from Bulk Upload.");
                        e.target.value = "";
                        return;
                      }
                      setUploadFiles(files);
                      if (!uploadDocName.trim() && files[0]) {
                        setUploadDocName(files[0].name.replace(/\.[^/.]+$/, ""));
                      }
                    }
                  }}
                  className="hidden"
                  id="file-select-trigger"
                />
              </div>

              {uploadFiles.length > 0 && (
                <div className="bg-secondary border border-border p-2.5 rounded-lg space-y-1.5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">
                    Selected ({uploadFiles.length})
                  </span>
                  {uploadFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[11px] font-medium text-foreground">
                      <span className="truncate max-w-[240px]">{file.name}</span>
                      <span className="text-[10px] text-muted-foreground">({(file.size / 1024).toFixed(0)} KB)</span>
                    </div>
                  ))}
                  {uploadProgress !== null && (
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-primary">Uploading...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="w-full bg-border h-1.5 rounded-full overflow-hidden">
                        <div className="bg-primary h-full transition-all duration-150" style={{ width: `${uploadProgress}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border bg-secondary/15 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={publishToEmployee}
                  onChange={(e) => setPublishToEmployee(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-border text-primary focus:ring-primary bg-secondary"
                />
                <span className="text-xs font-semibold text-foreground">Publish to Employee</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setUploadModalOpen(false);
                    resetUploadForm();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={triggerFileUpload}
                  disabled={actionLoading || uploadProgress !== null}
                  className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:bg-primary/95 transition-all shadow-sm disabled:opacity-60"
                >
                  {actionLoading ? "Uploading..." : "Upload"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Bulk ZIP Upload ─────────────────────────────────────────── */}
      {bulkDistModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border w-full max-w-lg rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-foreground">Bulk Upload</h3>
              </div>
              <button
                onClick={() => {
                  setBulkDistModalOpen(false);
                  setBulkZipFile(null);
                  setBulkProgress(null);
                  setBulkBatchName("");
                  setBulkDescription("");
                  setBulkCategory("");
                  setBulkFileType("");
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Category</label>
                  <select
                    value={bulkCategory}
                    onChange={(e) => setBulkCategory(e.target.value)}
                    className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                  >
                    <option value="">Optional</option>
                    {activeCategories.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">File Type</label>
                  <select
                    value={bulkFileType}
                    onChange={(e) => setBulkFileType(e.target.value)}
                    className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                  >
                    <option value="">All allowed</option>
                    {fileTypeOptions.map((ft) => (
                      <option key={ft.code} value={ft.code}>{ft.label}</option>
                    ))}
                  </select>
                </div>
              </div>
             

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Document Name</label>
                <input
                  value={bulkBatchName}
                  onChange={(e) => setBulkBatchName(e.target.value)}
                  placeholder="e.g. May 2026 Payslips Batch"
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-1 focus:ring-primary outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Description</label>
                <textarea
                  value={bulkDescription}
                  onChange={(e) => setBulkDescription(e.target.value)}
                  rows={2}
                  placeholder="Optional description"
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-1 focus:ring-primary outline-none resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Select ZIP</label>
                <div
                  className="border border-dashed border-border hover:border-foreground/35 bg-background/50 rounded-lg p-4 text-center flex flex-col items-center justify-center transition-all"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files.length > 0) {
                      const file = e.dataTransfer.files[0];
                      if (!file.name.toLowerCase().endsWith(".zip")) {
                        toast.error("Only .zip files are accepted for bulk upload.");
                        return;
                      }
                      if (file.size > MAX_ZIP_BYTES) {
                        toast.error("ZIP exceeds the maximum allowed size of 200 MB.");
                        return;
                      }
                      setBulkZipFile(file);
                      if (!bulkBatchName.trim()) {
                        setBulkBatchName(file.name.replace(/\.zip$/i, ""));
                      }
                    }
                  }}
                >
                  <FileArchive className="w-6 h-6 text-muted-foreground mb-1.5" />
                  <p className="text-xs font-semibold text-foreground">
                    {bulkZipFile ? bulkZipFile.name : "Drag & drop ZIP here"}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1 max-w-sm">
                    Names: EmployeeCode.ext (e.g. EMP001.pdf). Max 10 MB each. No folders.
                    {bulkFileType
                      ? ` Expected: ${fileTypeOptions.find((t) => t.code === bulkFileType)?.extension || ""}`
                      : ""}
                  </p>
                  <input
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        const file = e.target.files[0];
                        if (!file.name.toLowerCase().endsWith(".zip")) {
                          toast.error("Only .zip files are accepted for bulk upload.");
                          e.target.value = "";
                          return;
                        }
                        if (file.size > MAX_ZIP_BYTES) {
                          toast.error("ZIP exceeds the maximum allowed size of 200 MB.");
                          e.target.value = "";
                          return;
                        }
                        setBulkZipFile(file);
                        if (!bulkBatchName.trim()) {
                          setBulkBatchName(file.name.replace(/\.zip$/i, ""));
                        }
                      }
                    }}
                    className="hidden"
                    id="bulk-zip-select"
                  />
                  <button
                    type="button"
                    onClick={() => document.getElementById("bulk-zip-select")?.click()}
                    className="mt-3 px-3 py-1.5 bg-secondary text-foreground text-xs font-semibold border border-border rounded-lg hover:bg-border transition-colors"
                  >
                    Choose ZIP File
                  </button>
                </div>
              </div>

              {bulkProgress !== null && (
                <div className="space-y-2 bg-secondary border border-border p-4 rounded-lg">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="text-primary">Preparing ZIP preview...</span>
                    <span>{bulkProgress}%</span>
                  </div>
                  <div className="w-full bg-border h-1.5 rounded-full overflow-hidden">
                    <div className="bg-primary h-full transition-all duration-150" style={{ width: `${bulkProgress}%` }} />
                  </div>
                </div>
              )}

              
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-secondary/15">
              <button
                onClick={() => {
                  setBulkDistModalOpen(false);
                  setBulkZipFile(null);
                  setBulkProgress(null);
                  setBulkBatchName("");
                  setBulkDescription("");
                  setBulkCategory("");
                  setBulkFileType("");
                }}
                className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={triggerBulkDistribution}
                disabled={actionLoading || bulkProgress !== null}
                className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:bg-primary/95 transition-all shadow-sm disabled:opacity-60"
              >
                {actionLoading ? "Preparing..." : "Next"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: View Document Details ────────────────────────────────────── */}
      {viewDocDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-foreground flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" /> View Document Details
              </h3>
              <button onClick={() => setViewDocDetail(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                <span className="font-bold text-muted-foreground uppercase">Document Name</span>
                <span className="col-span-2 text-foreground font-semibold">{viewDocDetail.name}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                <span className="font-bold text-muted-foreground uppercase">Type</span>
                <span className="col-span-2 text-foreground font-mono">{viewDocDetail.type}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                <span className="font-bold text-muted-foreground uppercase">Category</span>
                <span className="col-span-2 text-foreground font-semibold">
                  {getCategoryLabel(viewDocDetail.category, docCategories)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                <span className="font-bold text-muted-foreground uppercase">Uploaded By</span>
                <span className="col-span-2 text-foreground">{viewDocDetail.uploadedBy}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                <span className="font-bold text-muted-foreground uppercase">Upload Date</span>
                <span className="col-span-2 text-foreground">{viewDocDetail.uploadDate}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                <span className="font-bold text-muted-foreground uppercase">Published Status</span>
                <span className="col-span-2">
                  <span className={`px-2 py-0.5 rounded-full font-bold uppercase tracking-wider text-[9px] ${STATUS_COLOR[viewDocDetail.publishedStatus]}`}>
                    {viewDocDetail.publishedStatus}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                <span className="font-bold text-muted-foreground uppercase">Target Audience</span>
                <span className="col-span-2 text-foreground font-semibold">{viewDocDetail.targetAudience}</span>
              </div>
              {viewDocDetail.targetValue && (
                <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                  <span className="font-bold text-muted-foreground uppercase">Target Value</span>
                  <span className="col-span-2 text-foreground font-semibold">{viewDocDetail.targetValue}</span>
                </div>
              )}
              {viewDocDetail.batchName && (
                <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/40">
                  <span className="font-bold text-muted-foreground uppercase">Batch Name</span>
                  <span className="col-span-2 text-foreground font-semibold">{viewDocDetail.batchName}</span>
                </div>
              )}

              {/* Interactive File Preview Card */}
              <div className="mt-4 border border-border bg-secondary/35 rounded-xl p-4 text-center">
                <span className="text-[10px] font-bold text-muted-foreground block mb-2 uppercase">File Preview</span>
                {viewDocDetail.fileUrl ? (
                  <a
                    href={viewDocDetail.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-24 bg-background border border-border/80 rounded-lg flex flex-col items-center justify-center text-primary font-semibold text-xs hover:bg-secondary transition-colors"
                  >
                    Open {viewDocDetail.type} file
                    <span className="text-[10px] text-muted-foreground mt-1 font-medium">
                      {viewDocDetail.originalFileName || viewDocDetail.name}
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDownload(viewDocDetail)}
                    className="w-full h-24 bg-background border border-border/80 rounded-lg flex items-center justify-center text-muted-foreground text-xs font-semibold hover:bg-secondary transition-colors"
                  >
                    Download to preview {viewDocDetail.type} document
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Edit Document Metadata ───────────────────────────────────── */}
      {editDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-foreground flex items-center gap-2">
                <Edit className="w-4 h-4 text-primary" /> Edit Document Metadata
              </h3>
              <button onClick={() => setEditDoc(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Document Name</label>
                <input
                  value={editDoc.name}
                  onChange={(e) => setEditDoc({ ...editDoc, name: e.target.value })}
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Category</label>
                <select
                  value={editDoc.category}
                  onChange={(e) => setEditDoc({ ...editDoc, category: e.target.value })}
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                >
                  {activeCategories.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                  {!activeCategories.some((c) => c.code === editDoc.category) && editDoc.category && (
                    <option value={editDoc.category}>
                      {getCategoryLabel(editDoc.category, docCategories)}
                    </option>
                  )}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Publish Status</label>
                <select
                  value={editDoc.publishedStatus}
                  onChange={(e) => setEditDoc({ ...editDoc, publishedStatus: e.target.value as PublishStatus })}
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                >
                  <option value="Draft">Draft</option>
                  <option value="Published">Published</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Target Audience</label>
                <select
                  value={editDoc.targetAudience}
                  onChange={(e) => setEditDoc({ ...editDoc, targetAudience: e.target.value as TargetAudience, targetValue: "" })}
                  className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                >
                  <option value="All Employees">All Employees</option>
                  <option value="Selected Employees">Selected Employees</option>
                  <option value="Department">Department</option>
                  <option value="Designation">Designation</option>
                </select>
              </div>

              {editDoc.targetAudience === "Selected Employees" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Employee</label>
                  <select
                    value={editDoc.targetValue || ""}
                    onChange={(e) => {
                      const empName = EMPLOYEES.find(emp => emp.id === e.target.value)?.name || "";
                      setEditDoc({ ...editDoc, targetValue: empName, employeeId: e.target.value, employeeName: empName });
                    }}
                    className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                  >
                    <option value="">Choose Employee</option>
                    {EMPLOYEES.map((e) => (
                      <option key={e.id} value={e.id}>{e.name} ({e.id})</option>
                    ))}
                  </select>
                </div>
              )}

              {editDoc.targetAudience === "Department" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Department</label>
                  <select
                    value={
                      departmentOptions.find(
                        (o) => o.value === editDoc.targetValue || o.label === editDoc.targetValue,
                      )?.value || ""
                    }
                    onChange={(e) => {
                      const opt = departmentOptions.find((o) => o.value === e.target.value);
                      setEditDoc({ ...editDoc, targetValue: e.target.value, employeeId: opt?.value });
                    }}
                    className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                  >
                    <option value="">Choose Department</option>
                    {departmentsQ.isLoading && <option value="" disabled>Loading...</option>}
                    {departmentOptions.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
              )}

              {editDoc.targetAudience === "Designation" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Designation</label>
                  <select
                    value={
                      designationOptions.find(
                        (o) => o.value === editDoc.targetValue || o.label === editDoc.targetValue,
                      )?.value || ""
                    }
                    onChange={(e) => {
                      const opt = designationOptions.find((o) => o.value === e.target.value);
                      setEditDoc({ ...editDoc, targetValue: e.target.value, employeeId: opt?.value });
                    }}
                    className="w-full text-xs bg-secondary border border-border rounded-lg px-3 py-2 text-foreground outline-none"
                  >
                    <option value="">Choose Designation</option>
                    {designationsQ.isLoading && <option value="" disabled>Loading...</option>}
                    {designationOptions.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-secondary/15">
              <button
                onClick={() => setEditDoc(null)}
                className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={actionLoading}
                className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:bg-primary/95 transition-all shadow-sm disabled:opacity-60"
              >
                {actionLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Replace Document File ────────────────────────────────────── */}
      {replaceDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-foreground flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-primary" /> Replace Document File
              </h3>
              <button
                onClick={() => !actionLoading && setReplaceDoc(null)}
                className="text-muted-foreground hover:text-foreground"
                disabled={actionLoading}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-secondary/40 border border-border/80 p-3 rounded-lg text-xs">
                <p className="font-semibold text-foreground">Current File:</p>
                <p className="text-muted-foreground mt-0.5">
                  {replaceDoc.originalFileName || replaceDoc.name} ({replaceDoc.size} • {replaceDoc.type})
                </p>
              </div>

              <div
                className={`border-2 border-dashed rounded-xl p-6 text-center flex flex-col items-center justify-center transition-all ${
                  actionLoading
                    ? "border-primary/40 bg-primary/5 cursor-wait opacity-80"
                    : "border-border hover:border-foreground/35 bg-background/50 cursor-pointer"
                }`}
                onClick={() => {
                  if (!actionLoading) document.getElementById("replace-file-input")?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (actionLoading) return;
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleReplaceFile(file);
                }}
              >
                {actionLoading ? (
                  <Loader2 className="w-8 h-8 text-primary mb-2 animate-spin" />
                ) : (
                  <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                )}
                <span className="text-xs font-semibold text-foreground">
                  {actionLoading ? "Replacing file..." : "Click or drop new file to replace current one"}
                </span>
                <span className="text-[10px] text-muted-foreground mt-1">
                  PDF, DOC, DOCX, XLS, XLSX, JPG, PNG (max 10 MB)
                </span>
                <input
                  type="file"
                  id="replace-file-input"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                  disabled={actionLoading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void handleReplaceFile(file);
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {zipPreviewBatch && (
        <ZipBulkPreviewModal
          batch={zipPreviewBatch}
          publishToEmployees={zipPreviewPublish}
          fileTypeLabels={fileTypeLabels}
          onClose={() => setZipPreviewBatch(null)}
          onUploadComplete={async () => {
            setZipPreviewBatch(null);
            await refreshAll();
          }}
        />
      )}

    </div>
  );
}
