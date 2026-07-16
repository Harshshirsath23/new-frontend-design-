import { useEffect, useState } from "react";
import { FileText, Upload, User, Building2, Briefcase, Users } from "lucide-react";
import { toast } from "sonner";
import { useResignationPortal } from "./ResignationContext";
import { ResignationStatusTimeline } from "./components/ResignationStatusTimeline";
import { ResignationStatusBadge } from "./components/ResignationStatusBadge";
import type { ResignationFormValues } from "./types";

const EMPTY_FORM: ResignationFormValues = {
  resignationDate: "",
  requestedLastWorkingDay: "",
  reason: "",
  additionalComments: "",
};

function DetailItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof User;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-xl bg-secondary/40">
      <div className="w-8 h-8 rounded-lg bg-[#2B1555]/10 flex items-center justify-center flex-shrink-0">
        <Icon className="w-4 h-4 text-[#2B1555]" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="text-sm font-semibold text-foreground truncate">{value}</p>
      </div>
    </div>
  );
}

export function MyResignationTab() {
  const { employeeDetails, myResignation, saveDraft, submitResignation } =
    useResignationPortal();
  const [form, setForm] = useState<ResignationFormValues>(EMPTY_FORM);
  const isEditable = !myResignation || myResignation.resignationStatus === "Draft";
  const isSubmitted = myResignation && myResignation.resignationStatus !== "Draft";

  useEffect(() => {
    if (myResignation) {
      setForm({
        resignationDate: myResignation.resignationDate,
        requestedLastWorkingDay: myResignation.requestedLastWorkingDay,
        reason: myResignation.reason,
        additionalComments: myResignation.additionalComments ?? "",
        attachmentName: myResignation.attachmentName,
      });
    }
  }, [myResignation]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setForm((prev) => ({ ...prev, attachmentName: file.name }));
    }
  };

  const validate = (): boolean => {
    if (!form.resignationDate || !form.requestedLastWorkingDay || !form.reason.trim()) {
      toast.error("Please fill Resignation Date, Requested Last Working Day, and Reason.");
      return false;
    }
    if (new Date(form.requestedLastWorkingDay) < new Date(form.resignationDate)) {
      toast.error("Last working day cannot be before resignation date.");
      return false;
    }
    return true;
  };

  const handleSaveDraft = async () => {
    await saveDraft(form);
    toast.success("Resignation saved as draft.");
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    await submitResignation(form);
    toast.success("Resignation submitted for manager approval.");
  };

  if (!myResignation && !form.resignationDate) {
    // Show empty state only when truly no data and form untouched — still show form below
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">My Resignation</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Submit your resignation request for manager review and HR processing.
          </p>
        </div>
        {myResignation && (
          <ResignationStatusBadge status={myResignation.resignationStatus} />
        )}
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-foreground mb-4">Employee Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <DetailItem icon={User} label="Employee ID" value={employeeDetails.employeeId} />
          <DetailItem icon={User} label="Employee Name" value={employeeDetails.employeeName} />
          <DetailItem icon={Building2} label="Department" value={employeeDetails.department} />
          <DetailItem icon={Briefcase} label="Designation" value={employeeDetails.designation} />
          <DetailItem
            icon={Users}
            label="Reporting Manager"
            value={employeeDetails.reportingManager}
          />
        </div>
      </div>

      {isSubmitted ? (
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-bold text-foreground mb-4">Submitted Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Resignation Date
                </p>
                <p className="font-semibold mt-1">{myResignation.resignationDate}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Requested Last Working Day
                </p>
                <p className="font-semibold mt-1 text-rose-600">
                  {myResignation.requestedLastWorkingDay}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Reason for Resignation
                </p>
                <p className="font-medium mt-1">{myResignation.reason}</p>
              </div>
              {myResignation.additionalComments && (
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Additional Comments
                  </p>
                  <p className="font-medium mt-1">{myResignation.additionalComments}</p>
                </div>
              )}
              {myResignation.attachmentName && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Attachment
                  </p>
                  <p className="font-medium mt-1 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#2B1555]" />
                    {myResignation.attachmentName}
                  </p>
                </div>
              )}
            </div>
          </div>
          <ResignationStatusTimeline resignation={myResignation} />
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          {!myResignation && (
            <div className="flex flex-col items-center justify-center py-8 mb-6 border-b border-border">
              <div className="w-16 h-16 bg-[#2B1555]/10 rounded-full flex items-center justify-center mb-3">
                <FileText className="w-8 h-8 text-[#2B1555]/40" />
              </div>
              <h3 className="text-base font-bold text-foreground">No resignation submitted yet</h3>
              <p className="text-xs text-muted-foreground mt-1 text-center max-w-sm">
                Fill in the form below to submit your resignation or save it as a draft.
              </p>
            </div>
          )}

          <h3 className="text-sm font-bold text-foreground mb-4">
            {myResignation?.resignationStatus === "Draft" ? "Continue Draft" : "Resignation Form"}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-muted-foreground">
                Resignation Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={form.resignationDate}
                disabled={!isEditable}
                onChange={(e) => setForm((p) => ({ ...p, resignationDate: e.target.value }))}
                className="mt-1.5 w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-[#2B1555]/20 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-muted-foreground">
                Requested Last Working Day <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={form.requestedLastWorkingDay}
                disabled={!isEditable}
                onChange={(e) =>
                  setForm((p) => ({ ...p, requestedLastWorkingDay: e.target.value }))
                }
                className="mt-1.5 w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-[#2B1555]/20 disabled:opacity-60"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-muted-foreground">
                Reason for Resignation <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={form.reason}
                disabled={!isEditable}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder="Briefly describe your reason for resignation..."
                className="mt-1.5 w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-[#2B1555]/20 resize-none disabled:opacity-60"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-muted-foreground">
                Additional Comments
              </label>
              <textarea
                rows={2}
                value={form.additionalComments}
                disabled={!isEditable}
                onChange={(e) => setForm((p) => ({ ...p, additionalComments: e.target.value }))}
                placeholder="Any additional information (optional)..."
                className="mt-1.5 w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-[#2B1555]/20 resize-none disabled:opacity-60"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-muted-foreground">
                Attachment (optional)
              </label>
              <div className="mt-1.5 flex items-center gap-3">
                <label
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border border-border rounded-xl cursor-pointer hover:bg-secondary transition-colors ${
                    !isEditable ? "opacity-60 pointer-events-none" : ""
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload File
                  <input
                    type="file"
                    className="hidden"
                    disabled={!isEditable}
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  />
                </label>
                {form.attachmentName && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    {form.attachmentName}
                  </span>
                )}
              </div>
            </div>
          </div>

          {isEditable && (
            <div className="flex flex-wrap items-center gap-3 mt-6 pt-4 border-t border-border">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-5 py-2.5 text-sm font-bold border border-border rounded-xl hover:bg-secondary transition-colors"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="px-5 py-2.5 text-sm font-bold text-white bg-[#2B1555] rounded-xl shadow-sm hover:bg-[#2B1555]/90 transition-colors"
              >
                Submit Resignation
              </button>
            </div>
          )}
        </div>
      )}

      {myResignation?.resignationStatus === "Draft" && (
        <ResignationStatusTimeline resignation={myResignation} />
      )}
    </div>
  );
}
