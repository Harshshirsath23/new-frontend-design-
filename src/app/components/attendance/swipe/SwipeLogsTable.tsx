import {
  ArrowRightLeft,
  MapPin,
  Cpu,
  Smartphone,
  Globe,
  Monitor,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../../ui/avatar";
import { cn } from "../../ui/utils";
import { SkeletonTable } from "../../../../components/ui/Skeleton";
import { SwipeLog } from "../../../modules/attendance/types";
import { Button } from "../../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";

interface SwipeLogsTableProps {
  logs: SwipeLog[];
  isLoading?: boolean;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
  currentPage: number;
  setCurrentPage: (page: number) => void;
  pageSize: number;
  setPageSize: (size: number) => void;
  totalRecords: number;
}

export function SwipeLogsTable({
  logs,
  isLoading,
  sortField,
  sortOrder,
  onSort,
  currentPage,
  setCurrentPage,
  pageSize,
  setPageSize,
  totalRecords,
}: SwipeLogsTableProps) {
  const getDeviceIcon = (log: SwipeLog) => {
    const code = (log.punchSource ?? log.deviceType ?? "").toUpperCase();
    switch (code) {
      case "BIOMETRIC":
      case "FACE_RECOGNITION":
        return <Cpu className="w-3 h-3" />;
      case "MOBILE":
      case "GEOFENCE":
        return <Smartphone className="w-3 h-3" />;
      case "WEB":
        return <Monitor className="w-3 h-3" />;
      default:
        return <Globe className="w-3 h-3" />;
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const start = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalRecords);

  return (
    <div className="flex flex-col">
      <div className="overflow-x-auto relative">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
              <th
                className="px-4 py-2 text-[9px] font-bold text-slate-400 uppercase tracking-widest cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/50"
                onClick={() => onSort?.("employeeName")}
              >
                Employee
                {sortField === "employeeName" && (
                  <span className="ml-1">{sortOrder === "asc" ? "↑" : "↓"}</span>
                )}
              </th>
              <th
                className="px-4 py-2 text-[9px] font-bold text-slate-400 uppercase tracking-widest cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/50"
                onClick={() => onSort?.("swipeTime")}
              >
                Swipe Time
                {sortField === "swipeTime" && (
                  <span className="ml-1">{sortOrder === "asc" ? "↑" : "↓"}</span>
                )}
              </th>
              <th
                className="px-4 py-2 text-[9px] font-bold text-slate-400 uppercase tracking-widest cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/50"
                onClick={() => onSort?.("deviceName")}
              >
                Device & Source
                {sortField === "deviceName" && (
                  <span className="ml-1">{sortOrder === "asc" ? "↑" : "↓"}</span>
                )}
              </th>
              <th
                className="px-4 py-2 text-[9px] font-bold text-slate-400 uppercase tracking-widest cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/50"
                onClick={() => onSort?.("branch")}
              >
                Location
                {sortField === "branch" && (
                  <span className="ml-1">{sortOrder === "asc" ? "↑" : "↓"}</span>
                )}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
            {isLoading ? (
              <tr>
                <td colSpan={4} className="p-0">
                  <SkeletonTable rows={5} />
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No swipe logs found for the selected filters.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors"
                >
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-8 w-8 border border-white dark:border-slate-800 shadow-sm shrink-0">
                        <AvatarImage src={log.avatar} />
                        <AvatarFallback className="bg-emerald-500/10 text-emerald-600 text-[10px] font-bold">
                          {log.employeeName.split(" ").map((n) => n[0]).join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate">
                          {log.employeeName}
                        </span>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-tight">
                            {log.employeeCode}
                          </span>
                          <span className="text-[9px] text-slate-300">•</span>
                          <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400 truncate">
                            {log.department}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={cn(
                          "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                          log.type === "IN"
                            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
                            : "bg-purple-50 text-purple-600 dark:bg-purple-500/10",
                        )}
                      >
                        <ArrowRightLeft className={cn("w-3 h-3", log.type === "OUT" && "rotate-180")} />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{log.swipeTime}</span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                          {log.type} • {log.swipeDate}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-2.5">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <div className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                          {getDeviceIcon(log)}
                        </div>
                        <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">{log.deviceName}</span>
                      </div>
                      <span className="text-[9px] font-medium text-slate-500 ml-6">{log.deviceType}</span>
                    </div>
                  </td>

                  <td className="px-4 py-2.5">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">{log.branch}</span>
                      </div>
                      <span className="text-[9px] font-medium text-slate-500 truncate max-w-[150px]">{log.doorName}</span>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!isLoading && totalRecords > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Showing {start}–{end} of {totalRecords}
          </span>
          <div className="flex items-center gap-2">
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                setPageSize(Number(v));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-7 w-[70px] text-[10px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="text-[10px] font-medium text-muted-foreground tabular-nums min-w-[60px] text-center">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
