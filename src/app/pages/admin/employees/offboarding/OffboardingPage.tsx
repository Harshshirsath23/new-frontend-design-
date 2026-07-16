import { useState, useMemo, useRef, useEffect } from "react";
import { 
  Plus, 
  Download, 
  UserX,
  Clock,
  ClipboardCheck,
  CheckCircle2,
  Wallet,
  Monitor,
  Eye,
  FileText,
  Trash2,
  X,
  PlayCircle,
  PauseCircle,
  Filter,
  Settings,
  SlidersHorizontal,
  ChevronDown,
  Search
} from "lucide-react";
import { SearchInput } from "@/app/components/ui/SearchInput";
import { AddOffboardingForm } from "./AddOffboardingForm";
import { OffboardingDetailsPage } from "./OffboardingDetailsPage";
import { ResignationRequestsModal } from "./ResignationRequestsModal";
import { useOffboardingRecords } from "./useOffboardingDetails";
import { OffboardingRecord } from "./types";
import { toast } from "sonner";
import { useAuth } from "../../../../context/AuthContext";
import { useOffboardingResignationRequests } from "../../../../modules/resignation/useOffboardingResignationRequests";

type OffboardingStatus = "Active" | "Pending" | "Approved" | "In Notice Period" | "Clearance Pending" | "Completed" | "Archived";

export interface ResignationRequest {
  id: string;
  employeeId: string;
  name: string;
  department: string;
  designation: string;
  reportingManager: string;
  resignationDate: string;
  requestedLastWorkingDay: string;
  managerStatus: "Pending" | "Approved" | "Rejected";
  hrStatus: "Resignation Request Received" | "Manager Approved" | "HR Review Pending" | "Offboarding Started" | "Notice Period" | "Clearance Pending" | "Full & Final Pending" | "Completed" | "Archived" | "Rejected" | "On Hold";
  reason: string;
}

function SummaryCard({ title, count, icon: Icon, trend }: { title: string, count: number, icon: any, trend?: string }) {
  return (
    <div className="bg-card border border-border p-5 rounded-2xl flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between">
        <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
          <Icon className="w-5 h-5 text-foreground" />
        </div>
        {trend && (
          <span className="text-[10px] font-bold text-primary-foreground bg-foreground px-2 py-0.5 rounded-full uppercase tracking-wider">
            {trend}
          </span>
        )}
      </div>
      <div>
        <p className="text-sm font-bold text-muted-foreground">{title}</p>
        <h3 className="text-2xl font-black mt-1 tracking-tight">{count}</h3>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: OffboardingStatus }) {
  const styles: Record<OffboardingStatus, string> = {
    "Active": "bg-blue-500/10 text-blue-500 border-blue-500/20",
    "Pending": "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    "Approved": "bg-green-500/10 text-green-500 border-green-500/20",
    "In Notice Period": "bg-purple-500/10 text-purple-500 border-purple-500/20",
    "Clearance Pending": "bg-orange-500/10 text-orange-500 border-orange-500/20",
    "Completed": "bg-slate-500/10 text-slate-500 border-slate-500/20",
    "Archived": "bg-zinc-500/10 text-zinc-500 border-zinc-500/20",
  };

  return (
    <span className={`text-[10px] px-2.5 py-1 rounded-md uppercase tracking-wider font-bold border ${styles[status]}`}>
      {status}
    </span>
  );
}

const DEFAULT_VISIBLE_FILTERS = {
  designation: false,
  team: false,
  manager: false,
  noticeStatus: false,
  clearanceStatus: false,
  dateFilter: false,
};

export function OffboardingPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("Active Offboarding");
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<OffboardingRecord | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState("All Departments");
  
  // New Main Table Filters
  const [visibleFilters, setVisibleFilters] = useState(() => {
    const saved = localStorage.getItem("offboarding-visible-filters");
    return saved ? JSON.parse(saved) : DEFAULT_VISIBLE_FILTERS;
  });
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const customizeDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (customizeDropdownRef.current && !customizeDropdownRef.current.contains(event.target as Node)) {
        setIsCustomizeOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleFilterVisibility = (key: keyof typeof visibleFilters) => {
    const newFilters = { ...visibleFilters, [key]: !visibleFilters[key] };
    setVisibleFilters(newFilters);
    localStorage.setItem("offboarding-visible-filters", JSON.stringify(newFilters));
  };

  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [selectedDesignation, setSelectedDesignation] = useState("All Designations");
  const [selectedTeam, setSelectedTeam] = useState("All Teams");
  const [selectedManager, setSelectedManager] = useState("All Managers");
  const [selectedNoticeStatus, setSelectedNoticeStatus] = useState("All Notice Status");
  const [selectedClearanceStatus, setSelectedClearanceStatus] = useState("All Clearance Status");
  const [dateType, setDateType] = useState("Resignation Date");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const resetFilters = () => {
    setSearch("");
    setSelectedDepartment("All Departments");
    setSelectedStatus("All Status");
    setSelectedDesignation("All Designations");
    setSelectedTeam("All Teams");
    setSelectedManager("All Managers");
    setSelectedNoticeStatus("All Notice Status");
    setSelectedClearanceStatus("All Clearance Status");
    setDateType("Resignation Date");
    setDateFrom("");
    setDateTo("");
  };

  const applyFilters = () => {
    setIsCustomizeOpen(false);
  };
  
  // Resignation requests — synced from shared resignation store
  const {
    resignationRequests,
    saveResignationRequests,
    markStartedByEmployeeId,
    reload: reloadResignationRequests,
  } = useOffboardingResignationRequests(user?.name);
  const [showResignationsModal, setShowResignationsModal] = useState(false);
  const [prefilledResignation, setPrefilledResignation] = useState<ResignationRequest | null>(null);

  // Use the hook to manage offboarding records
  const { records: offboardingData, addRecord, deleteRecord } = useOffboardingRecords();

  const departments = ["All Departments", ...Array.from(new Set(offboardingData.map(item => item.department).filter(Boolean)))];
  const statuses = ["All Status", ...Array.from(new Set(offboardingData.map(item => item.exitStatus).filter(Boolean)))];
  const designations = ["All Designations", ...Array.from(new Set(offboardingData.map(item => item.designation).filter(Boolean)))];
  const teams = ["All Teams"]; // Not available in current mock data
  const managers = ["All Managers", ...Array.from(new Set(offboardingData.map(item => item.reportingManager).filter(Boolean)))];
  const noticeStatuses = ["All Notice Status", ...Array.from(new Set(offboardingData.map(item => item.noticeStatus).filter(Boolean)))];
  const clearanceStatuses = ["All Clearance Status", ...Array.from(new Set(offboardingData.map(item => item.clearanceStatus).filter(Boolean)))];

  const stats = useMemo(() => {
    return {
      active: offboardingData.filter(i => ["Pending", "Approved", "Active", "In Notice Period"].includes(i.exitStatus)).length,
      notice: offboardingData.filter(i => i.exitStatus === "In Notice Period").length,
      clearance: offboardingData.filter(i => i.clearanceStatus === "Pending" || i.clearanceStatus === "Partially Completed").length,
      completed: offboardingData.filter(i => i.exitStatus === "Completed").length,
      ff: offboardingData.filter(i => i.clearanceStatus !== "Completed").length,
      assets: offboardingData.filter(i => i.clearanceStatus === "Pending").length,
    };
  }, [offboardingData]);

  const filteredData = useMemo(() => {
    return offboardingData.filter((item) => {
      // Tab Filtering
      const matchesTab = (() => {
        switch (activeTab) {
          case "Active Offboarding":
            return ["Pending", "Approved", "Active", "In Notice Period"].includes(item.exitStatus);
          case "Notice Period":
            return item.exitStatus === "In Notice Period";
          case "Pending Clearance":
            return item.exitStatus === "Clearance Pending";
          case "Completed Exits":
            return item.exitStatus === "Completed";
          case "Archived Employees":
            return item.exitStatus === "Archived";
          default:
            return true;
        }
      })();

      // Search Filtering
      const s = search.toLowerCase();
      const matchesSearch = 
        item.name.toLowerCase().includes(s) || 
        item.employeeId.toLowerCase().includes(s) || 
        item.department.toLowerCase().includes(s) ||
        item.id.toLowerCase().includes(s);

      // Department & Advanced Filtering
      if (selectedDepartment !== "All Departments" && item.department !== selectedDepartment) return false;
      if (selectedStatus !== "All Status" && item.exitStatus !== selectedStatus) return false;
      
      if (selectedDesignation !== "All Designations" && item.designation !== selectedDesignation) return false;
      if (selectedManager !== "All Managers" && item.reportingManager !== selectedManager) return false;
      if (selectedNoticeStatus !== "All Notice Status" && item.noticeStatus !== selectedNoticeStatus) return false;
      if (selectedClearanceStatus !== "All Clearance Status" && item.clearanceStatus !== selectedClearanceStatus) return false;
      
      if (dateFrom || dateTo) {
        const dateValue = dateType === "Resignation Date" ? item.resignationDate : item.lastWorkingDay;
        if (!dateValue) return false;
        const itemDate = new Date(dateValue);
        if (dateFrom && itemDate < new Date(dateFrom)) return false;
        if (dateTo && itemDate > new Date(dateTo)) return false;
      }

      return matchesTab && matchesSearch;
    });
  }, [
    activeTab, search, offboardingData, selectedDepartment, selectedStatus,
    selectedDesignation, selectedTeam, selectedManager, selectedNoticeStatus, selectedClearanceStatus, 
    dateType, dateFrom, dateTo
  ]);

  const handleExport = () => {
    const headers = ["Employee ID", "Name", "Department", "Designation", "Resignation Date", "LWD", "Status"];
    const csvData = filteredData.map(item => [
      item.employeeId,
      item.name,
      item.department,
      item.designation,
      item.resignationDate,
      item.lastWorkingDay,
      item.exitStatus
    ]);

    const csvContent = [headers, ...csvData].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `offboarding_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddOffboarding = (data: any) => {
    // Convert OffboardingData to OffboardingRecord for list
    const newRecord: OffboardingRecord = {
      id: data.offboardingId,
      employeeId: data.employeeId,
      name: data.name,
      initials: data.initials,
      avatarColor: data.avatarColor,
      department: data.department,
      designation: data.designation,
      reportingManager: data.reportingManager,
      resignationDate: data.resignationDate,
      lastWorkingDay: data.lastWorkingDay,
      noticeStatus: data.noticeDetails ? calculateNoticeStatus(data.noticeDetails.noticeEndDate) : "In Notice",
      exitStatus: deriveExitStatus(data),
      clearanceStatus: data.clearanceChecklist.clearanceProgress === 100 ? "Completed" : 
                       data.clearanceChecklist.clearanceProgress > 0 ? "Partially Completed" : "Pending",
    };
    addRecord(newRecord);

    // Update resignation request status if prefilledResignation is active
    if (prefilledResignation) {
      markStartedByEmployeeId(prefilledResignation.employeeId);
      setPrefilledResignation(null);
    }

    setShowAddForm(false);
  };

  const calculateNoticeStatus = (endDate: string): "In Notice" | "Completed" | "Waived" => {
    try {
      const end = new Date(endDate);
      const today = new Date();
      return today > end ? "Completed" : "In Notice";
    } catch {
      return "In Notice";
    }
  };

  // Derive high-level exit status used for list filtering/cards
  const deriveExitStatus = (data: any): OffboardingStatus => {
    // If explicit status set on data (from form), normalize to known values
    const explicit = (data.status || "").toString();
    if (explicit === "Completed") return "Completed";
    if (explicit === "Approved") return "Approved";

    // If notice details exist, consider notice period state
    if (data.noticeDetails && data.noticeDetails.noticeEndDate) {
      const end = new Date(data.noticeDetails.noticeEndDate);
      if (new Date() > end) return "Completed";
      return "In Notice Period";
    }

    // If any clearance progress exists, mark accordingly
    if (data.clearanceChecklist && data.clearanceChecklist.clearanceProgress > 0) return "Clearance Pending";

    // Default to Pending
    return "Pending";
  };

  const tabs = [
    "Active Offboarding",
    "Notice Period",
    "Pending Clearance",
    "Completed Exits",
    "Archived Employees"
  ];

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto">
      {/* Header Section */}
      <div className="px-6 py-6 space-y-6">
        <div className="flex flex-col gap-1">
          {/* <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-widest">
            <span>Employees</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-foreground">Employee Offboarding</span>
          </div> */}
          <div className="flex items-center justify-between">
            {/* <h1 className="text-3xl font-black tracking-tight mt-1">Employee Offboarding</h1> */}
            <div className="flex items-center gap-3">
              <button 
                onClick={() => {
                  setPrefilledResignation(null);
                  setShowAddForm(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-primary rounded-xl shadow-lg shadow-primary/20 hover:scale-[1.02] transition-all active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                Add Offboarding
              </button>
              <button 
                onClick={() => {
                  reloadResignationRequests();
                  setShowResignationsModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-foreground bg-card border border-border rounded-xl hover:bg-secondary transition-all"
              >
                <FileText className="w-4 h-4" />
                Resignation Requests
                {resignationRequests.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] font-black rounded-full bg-[#2B1555] text-white">
                    {resignationRequests.length}
                  </span>
                )}
              </button>
              <button 
                onClick={handleExport}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-foreground bg-card border border-border rounded-xl hover:bg-secondary transition-all"
              >
                <Download className="w-4 h-4" />
                Export Data
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <SummaryCard title="Active Resignations" count={stats.active} icon={UserX} trend="+2 new" />
          <SummaryCard title="In Notice Period" count={stats.notice} icon={Clock} trend="Critical" />
          <SummaryCard title="Pending Clearances" count={stats.clearance} icon={ClipboardCheck} />
          <SummaryCard title="Completed Offboarding" count={stats.completed} icon={CheckCircle2} />
          <SummaryCard title="Full & Final Pending" count={stats.ff} icon={Wallet} />
          <SummaryCard title="Assets Pending Return" count={stats.assets} icon={Monitor} trend="Due Soon" />
        </div>

        {/* Tabs and Controls */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-px">
            <div className="flex items-center gap-8">
              {tabs.map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`relative py-4 text-sm font-bold transition-all ${
                    activeTab === tab 
                      ? "text-primary" 
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab}
                  {activeTab === tab && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
                  )}
                </button>
              ))}
            </div>
          </div>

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
                    <div className="absolute right-0 mt-2 w-56 bg-card border border-border rounded-xl shadow-xl z-50 p-4 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                        <h4 className="text-xs font-bold text-foreground">Filter Options</h4>
                        <span className="text-[10px] text-muted-foreground font-semibold">Toggle hide/show</span>
                      </div>
                      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                        {[
                          { key: "designation", label: "Designation" },
                          { key: "team", label: "Team" },
                          { key: "manager", label: "Manager" },
                          { key: "noticeStatus", label: "Notice Status" },
                          { key: "clearanceStatus", label: "Clearance Status" },
                          { key: "dateFilter", label: "Date Filter" },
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
                <button
                  onClick={applyFilters}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-primary text-primary-foreground hover:bg-primary/95 transition-colors shadow-sm"
                >
                  Apply Filters
                </button>
              </div>
            </div>

            {/* ── Filters Grid ─────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Search */}
              <div className="space-y-1.5 lg:col-span-2">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Search</label>
                <div className="relative">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Employee Name, ID..."
                    className="w-full h-9 text-xs bg-background border border-border rounded-lg pl-3 pr-10 text-foreground placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                  />
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {/* Department */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Department</label>
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                >
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              {/* Status */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Status</label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                >
                  {statuses.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            {/* ── Advanced Filters Section ─────────────────────────────────── */}
            {(visibleFilters.designation || visibleFilters.team || visibleFilters.manager || visibleFilters.noticeStatus || visibleFilters.clearanceStatus || visibleFilters.dateFilter) && (
              <div className="pt-4 border-t border-border/60 space-y-3">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[10px] font-bold text-foreground uppercase tracking-wider">More Filters</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  
                  {visibleFilters.designation && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Designation</label>
                      <select
                        value={selectedDesignation}
                        onChange={(e) => setSelectedDesignation(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        {designations.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  )}

                  {visibleFilters.team && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Team</label>
                      <select
                        value={selectedTeam}
                        onChange={(e) => setSelectedTeam(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        {teams.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  )}

                  {visibleFilters.manager && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Manager</label>
                      <select
                        value={selectedManager}
                        onChange={(e) => setSelectedManager(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        {managers.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  )}

                  {visibleFilters.noticeStatus && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Notice Status</label>
                      <select
                        value={selectedNoticeStatus}
                        onChange={(e) => setSelectedNoticeStatus(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        {noticeStatuses.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  )}

                  {visibleFilters.clearanceStatus && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Clearance Status</label>
                      <select
                        value={selectedClearanceStatus}
                        onChange={(e) => setSelectedClearanceStatus(e.target.value)}
                        className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                      >
                        {clearanceStatuses.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  )}

                  {visibleFilters.dateFilter && (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date Type</label>
                        <select
                          value={dateType}
                          onChange={(e) => setDateType(e.target.value)}
                          className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                        >
                          <option value="Resignation Date">Resignation Date</option>
                          <option value="Last Working Day">Last Working Day</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date From</label>
                        <input
                          type="date"
                          value={dateFrom}
                          onChange={(e) => setDateFrom(e.target.value)}
                          className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date To</label>
                        <input
                          type="date"
                          value={dateTo}
                          onChange={(e) => setDateTo(e.target.value)}
                          className="w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer"
                        />
                      </div>
                    </>
                  )}

                </div>
              </div>
            )}
          </div>
        </div>

        {/* Table Section — animated on tab change */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <div key={activeTab} className="min-h-[300px] transition-all duration-300 ease-in-out animate-in fade-in slide-in-from-bottom-1">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-secondary/50 border-b border-border">
                    {[
                      "Employee ID",
                      "Employee Name",
                      "Department & Designation",
                      "Manager",
                      "Resignation / LWD",
                      "Notice Status",
                      "Clearance",
                      "Status",
                      "Actions"
                    ].map((h) => (
                      <th key={h} className="px-6 py-4 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredData.map((record) => (
                    <tr key={record.id} className="hover:bg-secondary/30 transition-colors group">
                      <td className="px-6 py-4">
                        <span className="text-sm font-black tracking-tight">{record.employeeId}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div 
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm border border-white/10"
                            style={{ backgroundColor: record.avatarColor }}
                          >
                            {record.initials}
                          </div>
                          <div>
                            <p className="text-sm font-black tracking-tight">{record.name}</p>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase">{record.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold">{record.department}</p>
                        <p className="text-[11px] font-medium text-muted-foreground">{record.designation}</p>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium">
                        {record.reportingManager}
                      </td>
                      <td className="px-6 py-4 cursor-pointer" onClick={() => setSelectedRecord(record)}>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                            <span className="w-1 h-1 rounded-full bg-blue-500" />
                            Reg: {record.resignationDate}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                            <span className="w-1 h-1 rounded-full bg-red-500" />
                            LWD: {record.lastWorkingDay}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-bold text-muted-foreground italic">
                          {record.noticeStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1.5 min-w-[120px]">
                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                            <span className="text-muted-foreground">Progress</span>
                            <span className={record.clearanceStatus === "Completed" ? "text-green-500" : "text-primary"}>
                              {record.clearanceStatus === "Completed" ? "100%" : "40%"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${record.clearanceStatus === "Completed" ? "bg-green-500" : "bg-primary"}`}
                              style={{ width: record.clearanceStatus === "Completed" ? "100%" : "40%" }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={record.exitStatus} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => setSelectedRecord(record)}
                            className="p-2 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground" 
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => {
                              const element = document.createElement("a");
                              const contentText = `HRMS OFFBOARDING RECORD\n\nEmployee: ${record.name}\nDesignation: ${record.designation}\nDepartment: ${record.department}\nResignation Date: ${record.resignationDate}\nLast Working Day: ${record.lastWorkingDay}\nNotice Status: ${record.noticeStatus}\nExit Status: ${record.exitStatus}`;
                              const file = new Blob([contentText], { type: 'text/plain' });
                              element.href = URL.createObjectURL(file);
                              element.download = `${record.name.replace(/\s+/g, "_")}_offboarding.txt`;
                              document.body.appendChild(element);
                              element.click();
                              document.body.removeChild(element);
                            }}
                            className="p-2 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground" 
                            title="Download Summary"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to delete the offboarding record for ${record.name}?`)) {
                                deleteRecord(record.id);
                              }
                            }}
                            className="p-2 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors text-rose-500 hover:text-rose-600" 
                            title="Delete Record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredData.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 animate-in fade-in duration-300">
                <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mb-4">
                  <UserX className="w-10 h-10 text-muted-foreground opacity-20" />
                </div>
                <h3 className="text-lg font-black tracking-tight">No Records in {activeTab}</h3>
                <p className="text-sm text-muted-foreground font-medium mt-1 mb-6">No offboarding records match this category.</p>
                <button 
                  onClick={() => { setPrefilledResignation(null); setShowAddForm(true); }}
                  className="flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-primary rounded-xl shadow-lg shadow-primary/20 hover:scale-[1.02] transition-all active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  Add Offboarding
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showAddForm && (
        <AddOffboardingForm 
          onClose={() => {
            setShowAddForm(false);
            setPrefilledResignation(null);
          }}
          onSave={handleAddOffboarding}
          prefilledResignation={prefilledResignation}
        />
      )}

      {selectedRecord && (
        <OffboardingDetailsPage 
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
        />
      )}

      {/* ── Resignation Requests Modal ─────────────────────────────────────── */}
      <ResignationRequestsModal
        isOpen={showResignationsModal}
        onClose={() => setShowResignationsModal(false)}
        resignationRequests={resignationRequests}
        onUpdateRequests={saveResignationRequests}
        onStartOffboarding={(req) => {
          setPrefilledResignation(req);
          setShowResignationsModal(false);
          setShowAddForm(true);
        }}
      />
    </div>
  );
}
