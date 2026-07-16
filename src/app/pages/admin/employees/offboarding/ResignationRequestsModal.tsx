import { useState, useMemo } from "react";
import { FileText, X, Eye, PlayCircle, PauseCircle, CheckCircle2, Search, Filter } from "lucide-react";
import { ResignationRequest } from "./OffboardingPage";
import { toast } from "sonner";
import { SearchInput } from "@/app/components/ui/SearchInput";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  resignationRequests: ResignationRequest[];
  onUpdateRequests: (updated: ResignationRequest[]) => void;
  onStartOffboarding: (req: ResignationRequest) => void;
}

export function ResignationRequestsModal({
  isOpen,
  onClose,
  resignationRequests,
  onUpdateRequests,
  onStartOffboarding,
}: Props) {
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All Departments");
  const [managerStatus, setManagerStatus] = useState("All Manager Status");
  const [hrStatus, setHrStatus] = useState("All HR Status");
  
  // "More Filters" state
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [designation, setDesignation] = useState("All Designations");
  const [team, setTeam] = useState("All Teams"); // Kept as requested, defaults to All
  const [resignationDateFrom, setResignationDateFrom] = useState("");
  const [resignationDateTo, setResignationDateTo] = useState("");
  const [lwdFrom, setLwdFrom] = useState("");
  const [lwdTo, setLwdTo] = useState("");

  // Dynamic dropdown options
  const departments = ["All Departments", ...Array.from(new Set(resignationRequests.map(r => r.department).filter(Boolean)))];
  const designations = ["All Designations", ...Array.from(new Set(resignationRequests.map(r => r.designation).filter(Boolean)))];
  const managerStatuses = ["All Manager Status", ...Array.from(new Set(resignationRequests.map(r => r.managerStatus).filter(Boolean)))];
  const hrStatuses = ["All HR Status", ...Array.from(new Set(resignationRequests.map(r => r.hrStatus).filter(Boolean)))];

  const filteredRequests = useMemo(() => {
    return resignationRequests.filter(req => {
      // Basic match
      if (search) {
        const s = search.toLowerCase();
        const matchesSearch = 
          req.name.toLowerCase().includes(s) || 
          req.employeeId.toLowerCase().includes(s) || 
          req.department.toLowerCase().includes(s);
        if (!matchesSearch) return false;
      }
      if (department !== "All Departments" && req.department !== department) return false;
      if (managerStatus !== "All Manager Status" && req.managerStatus !== managerStatus) return false;
      if (hrStatus !== "All HR Status" && req.hrStatus !== hrStatus) return false;

      // Advanced match
      if (designation !== "All Designations" && req.designation !== designation) return false;
      // if (team !== "All Teams" && req.team !== team) return false; // assuming no team field in data right now
      if (resignationDateFrom && new Date(req.resignationDate) < new Date(resignationDateFrom)) return false;
      if (resignationDateTo && new Date(req.resignationDate) > new Date(resignationDateTo)) return false;
      if (lwdFrom && new Date(req.requestedLastWorkingDay) < new Date(lwdFrom)) return false;
      if (lwdTo && new Date(req.requestedLastWorkingDay) > new Date(lwdTo)) return false;

      return true;
    });
  }, [resignationRequests, search, department, managerStatus, hrStatus, designation, team, resignationDateFrom, resignationDateTo, lwdFrom, lwdTo]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-card w-full max-w-[95vw] lg:max-w-7xl max-h-[95vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-white/10 animate-in fade-in zoom-in-95 duration-300">
        
        {/* Header & Filters Area */}
        <div className="px-6 py-4 border-b border-border bg-secondary/30 flex-shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-black tracking-tight flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                Resignation Requests
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Default Filters */}
          <div className="flex flex-col lg:flex-row gap-3 items-center">
            <SearchInput
              placeholder="Search ID, Name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="text-sm font-bold"
              containerClassName="flex-1 w-full h-10"
            />
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full lg:w-48 px-3 py-2 text-xs font-bold bg-card border border-border rounded-xl outline-none hover:bg-secondary transition-all"
            >
              {departments.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              value={managerStatus}
              onChange={(e) => setManagerStatus(e.target.value)}
              className="w-full lg:w-44 px-3 py-2 text-xs font-bold bg-card border border-border rounded-xl outline-none hover:bg-secondary transition-all"
            >
              {managerStatuses.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              value={hrStatus}
              onChange={(e) => setHrStatus(e.target.value)}
              className="w-full lg:w-44 px-3 py-2 text-xs font-bold bg-card border border-border rounded-xl outline-none hover:bg-secondary transition-all"
            >
              {hrStatuses.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <button
              onClick={() => setShowMoreFilters(!showMoreFilters)}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold border border-border rounded-xl transition-all whitespace-nowrap ${showMoreFilters ? 'bg-primary text-white border-primary' : 'bg-card text-foreground hover:bg-secondary'}`}
            >
              <Filter className="w-3.5 h-3.5" />
              More Filters
            </button>
          </div>

          {/* Advanced Filters (Expandable) */}
          {showMoreFilters && (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mt-3 animate-in fade-in slide-in-from-top-2">
              <select
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="px-3 py-2 text-xs font-bold bg-card border border-border rounded-xl outline-none hover:bg-secondary"
              >
                {designations.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <select
                value={team}
                onChange={(e) => setTeam(e.target.value)}
                className="px-3 py-2 text-xs font-bold bg-card border border-border rounded-xl outline-none hover:bg-secondary"
              >
                <option value="All Teams">All Teams</option>
              </select>
              <div className="flex items-center bg-card border border-border rounded-xl px-2">
                <span className="text-[10px] uppercase font-bold text-muted-foreground mr-2 whitespace-nowrap">Res. From</span>
                <input type="date" value={resignationDateFrom} onChange={e => setResignationDateFrom(e.target.value)} className="w-full bg-transparent text-xs font-bold outline-none py-2" />
              </div>
              <div className="flex items-center bg-card border border-border rounded-xl px-2">
                <span className="text-[10px] uppercase font-bold text-muted-foreground mr-2 whitespace-nowrap">Res. To</span>
                <input type="date" value={resignationDateTo} onChange={e => setResignationDateTo(e.target.value)} className="w-full bg-transparent text-xs font-bold outline-none py-2" />
              </div>
              <div className="flex items-center bg-card border border-border rounded-xl px-2">
                <span className="text-[10px] uppercase font-bold text-muted-foreground mr-2 whitespace-nowrap">LWD From</span>
                <input type="date" value={lwdFrom} onChange={e => setLwdFrom(e.target.value)} className="w-full bg-transparent text-xs font-bold outline-none py-2" />
              </div>
              <div className="flex items-center bg-card border border-border rounded-xl px-2">
                <span className="text-[10px] uppercase font-bold text-muted-foreground mr-2 whitespace-nowrap">LWD To</span>
                <input type="date" value={lwdTo} onChange={e => setLwdTo(e.target.value)} className="w-full bg-transparent text-xs font-bold outline-none py-2" />
              </div>
            </div>
          )}
        </div>

        {/* Table Area */}
        <div className="flex-1 overflow-auto bg-card">
          {filteredRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 animate-in fade-in duration-300">
              <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mb-4">
                <FileText className="w-10 h-10 text-muted-foreground opacity-20" />
              </div>
              <h3 className="text-lg font-black tracking-tight">No resignation requests found</h3>
              <p className="text-xs text-muted-foreground font-medium mt-1">Try adjusting your filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap">
                <thead className="sticky top-0 bg-secondary/90 backdrop-blur-md border-b border-border z-10">
                  <tr>
                    {[
                      "Employee ID", "Employee Name", "Department", "Designation",
                      "Manager", "Res. Date", "Req. LWD",
                      "Manager Status", "HR Status", "Actions"
                    ].map(h => (
                      <th key={h} className="px-3 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredRequests.map(req => {
                    const managerBadge = req.managerStatus === "Approved"
                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      : req.managerStatus === "Rejected"
                      ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                      : "bg-amber-500/10 text-amber-500 border-amber-500/20";

                    const hrBadge = req.hrStatus === "Offboarding Started"
                      ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                      : req.hrStatus === "Manager Approved" || req.hrStatus === "HR Review Pending"
                      ? "bg-purple-500/10 text-purple-500 border-purple-500/20"
                      : req.hrStatus === "Rejected"
                      ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                      : req.hrStatus === "On Hold"
                      ? "bg-orange-500/10 text-orange-500 border-orange-500/20"
                      : "bg-slate-500/10 text-slate-400 border-slate-500/20";

                    const isAlreadyStarted = req.hrStatus === "Offboarding Started";

                    return (
                      <tr key={req.id} className="hover:bg-secondary/30 transition-colors group">
                        <td className="px-3 py-2.5">
                          <span className="text-xs font-black tracking-tight text-primary">{req.employeeId}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="text-xs font-bold">{req.name}</p>
                          <p className="text-[9px] font-bold text-muted-foreground uppercase">{req.id}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-xs font-medium text-muted-foreground">{req.department}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-xs font-medium text-muted-foreground">{req.designation}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-xs font-medium text-muted-foreground">{req.reportingManager}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-xs font-bold">{req.resignationDate}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-xs font-bold text-rose-500">{req.requestedLastWorkingDay}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`text-[9px] px-2 py-1 rounded-md uppercase tracking-wider font-bold border ${managerBadge}`}>
                            {req.managerStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`text-[9px] px-2 py-1 rounded-md uppercase tracking-wider font-bold border ${hrBadge}`}>
                            {req.hrStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 sticky right-0 bg-card group-hover:bg-secondary/30 transition-colors border-l border-transparent">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                const msg = [
                                  `ID: ${req.id}`,
                                  `Name: ${req.name}`,
                                  `Department: ${req.department}`,
                                  `Designation: ${req.designation}`,
                                  `Manager: ${req.reportingManager}`,
                                  `Resignation Date: ${req.resignationDate}`,
                                  `Requested LWD: ${req.requestedLastWorkingDay}`,
                                  `Manager Status: ${req.managerStatus}`,
                                  `HR Status: ${req.hrStatus}`,
                                  `Reason: ${req.reason}`,
                                ].join('\n');
                                window.alert(msg);
                              }}
                              className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {!isAlreadyStarted && (
                              <button
                                onClick={() => onStartOffboarding(req)}
                                className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-white bg-primary rounded-lg shadow-sm shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                                title="Start Offboarding"
                              >
                                <PlayCircle className="w-3.5 h-3.5" />
                                Start
                              </button>
                            )}
                            {isAlreadyStarted && (
                              <span className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                                <CheckCircle2 className="w-3 h-3" />
                                Started
                              </span>
                            )}

                            {!isAlreadyStarted && req.hrStatus !== "Rejected" && req.hrStatus !== "On Hold" && (
                              <button
                                onClick={() => {
                                  const updated = resignationRequests.map(r =>
                                    r.id === req.id ? { ...r, hrStatus: "On Hold" as const } : r
                                  );
                                  onUpdateRequests(updated);
                                  toast.info(`${req.name}'s resignation request placed on hold.`);
                                }}
                                className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-orange-500 hover:text-orange-600"
                                title="Put On Hold"
                              >
                                <PauseCircle className="w-4 h-4" />
                              </button>
                            )}

                            {!isAlreadyStarted && req.hrStatus !== "Rejected" && (
                              <button
                                onClick={() => {
                                  if (window.confirm(`Reject resignation request from ${req.name}?`)) {
                                    const updated = resignationRequests.map(r =>
                                      r.id === req.id ? { ...r, hrStatus: "Rejected" as const } : r
                                    );
                                    onUpdateRequests(updated);
                                    toast.error(`${req.name}'s resignation request rejected.`);
                                  }
                                }}
                                className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors text-rose-500 hover:text-rose-600"
                                title="Reject"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border bg-secondary/10 flex items-center justify-between flex-shrink-0">
          <p className="text-xs font-bold text-muted-foreground">
            Showing {filteredRequests.length} of {resignationRequests.length} request{resignationRequests.length !== 1 ? 's' : ''}
          </p>
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold bg-card border border-border rounded-xl hover:bg-secondary transition-all"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
