import { DailyAttendance } from "../../../modules/attendance/types";

interface EmployeeAttendanceRowProps {
  record: DailyAttendance;
}

export function EmployeeAttendanceRow({ record }: EmployeeAttendanceRowProps) {
  return (
    <div className="min-h-[32px] px-2 py-1 border-b border-black/[0.04] dark:border-white/[0.06] hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors">
      <p className="text-[11px] font-medium text-foreground truncate leading-snug">
        {record.employeeName}
      </p>
      <p className="text-[10px] text-muted-foreground truncate leading-snug">
        {record.employeeId}
      </p>
      {record.department && (
        <p className="text-[9px] text-muted-foreground/70 truncate leading-snug">
          {record.department}
        </p>
      )}
    </div>
  );
}
