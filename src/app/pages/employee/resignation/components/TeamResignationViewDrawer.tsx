import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "../../../../components/ui/drawer";
import {
  AdminStatusBadge,
  ManagerStatusBadge,
  ResignationStatusBadge,
} from "./ResignationStatusBadge";
import type { EmployeeResignation } from "../types";

interface Props {
  record: EmployeeResignation | null;
  onClose: () => void;
}

export function TeamResignationViewDrawer({ record, onClose }: Props) {
  if (!record) return null;

  return (
    <Drawer open={Boolean(record)} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="max-h-[90vh]">
        <DrawerHeader>
          <DrawerTitle className="flex flex-wrap items-center gap-2">
            {record.employeeName}
            <ResignationStatusBadge status={record.resignationStatus} />
            <ManagerStatusBadge status={record.managerStatus} />
            <AdminStatusBadge status={record.adminStatus} />
          </DrawerTitle>
          <DrawerDescription>
            {record.employeeId} · {record.designation} · {record.department}
          </DrawerDescription>
        </DrawerHeader>

        <div className="px-4 pb-4 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Resignation Date
              </p>
              <p className="font-semibold mt-1">{record.resignationDate}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Requested LWD
              </p>
              <p className="font-semibold mt-1 text-rose-600">
                {record.requestedLastWorkingDay}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Reporting Manager
              </p>
              <p className="font-medium mt-1">{record.reportingManager}</p>
            </div>
            {record.team && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Team
                </p>
                <p className="font-medium mt-1">{record.team}</p>
              </div>
            )}
            {record.submittedAt && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Submitted At
                </p>
                <p className="font-medium mt-1">
                  {new Date(record.submittedAt).toLocaleString("en-IN")}
                </p>
              </div>
            )}
            {record.approvedAt && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Approved At
                </p>
                <p className="font-medium mt-1">
                  {new Date(record.approvedAt).toLocaleString("en-IN")}
                </p>
              </div>
            )}
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Reason
            </p>
            <p className="text-sm mt-1">{record.reason}</p>
          </div>

          {record.additionalComments && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Additional Comments
              </p>
              <p className="text-sm mt-1">{record.additionalComments}</p>
            </div>
          )}

          {record.managerRemarks && (
            <div className="p-3 rounded-xl bg-secondary/50 border border-border">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Manager Remarks
              </p>
              <p className="text-sm mt-1">{record.managerRemarks}</p>
            </div>
          )}

          {record.adminRemarks && (
            <div className="p-3 rounded-xl bg-secondary/50 border border-border">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Admin Remarks
              </p>
              <p className="text-sm mt-1">{record.adminRemarks}</p>
            </div>
          )}

          {record.statusHistory && record.statusHistory.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                Status History
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {[...record.statusHistory].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-lg bg-secondary/30 border border-border text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{entry.action}</span>
                      <span className="text-muted-foreground text-[10px]">
                        {new Date(entry.createdAt).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      {entry.actorRole}
                      {entry.actorName ? ` · ${entry.actorName}` : ""} → {entry.statusTo}
                    </p>
                    {entry.remarks && (
                      <p className="mt-1 text-foreground">{entry.remarks}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DrawerFooter>
          <DrawerClose asChild>
            <button
              type="button"
              className="px-5 py-2 text-sm font-bold border border-border rounded-xl hover:bg-secondary"
            >
              Close
            </button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
