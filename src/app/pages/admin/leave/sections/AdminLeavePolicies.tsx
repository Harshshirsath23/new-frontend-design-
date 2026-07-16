import { useState } from "react";
import { Plus } from "lucide-react";
import { adminLeaveApi } from "../../../../modules/adminLeave/useAdminLeave";

export function AdminLeavePolicies({ onAddNewPolicy }: { onAddNewPolicy?: () => void }) {
  const [bulkPolicyId, setBulkPolicyId] = useState("");
  const [bulkEmployeeIds, setBulkEmployeeIds] = useState("");
  const [bulkEffectiveDate, setBulkEffectiveDate] = useState("");
  const [singleEmployeeId, setSingleEmployeeId] = useState("");
  const [singlePolicyId, setSinglePolicyId] = useState("");
  const [singleEffectiveFrom, setSingleEffectiveFrom] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const assignBulk = async () => {
    const employeeIds = bulkEmployeeIds.split(",").map((value) => value.trim()).filter(Boolean);
    if (!bulkPolicyId || !bulkEffectiveDate || employeeIds.length === 0) return;
    await adminLeaveApi.assignLeavePolicies({ employee_ids: employeeIds, leave_policy_id: bulkPolicyId, effective_date: bulkEffectiveDate });
    setMessage("Bulk policy assignment submitted.");
  };

  const assignSingle = async () => {
    if (!singleEmployeeId || !singlePolicyId || !singleEffectiveFrom) return;
    await adminLeaveApi.assignEmployeePolicy({ employee_id: singleEmployeeId, leave_policy_id: singlePolicyId, effective_from: singleEffectiveFrom });
    setMessage("Employee policy assignment submitted.");
  };

  return (
    <div className="space-y-5">
      <div className="flat-card bg-card p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Leave Policy Management</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Manage policy assignments for employees and employee groups.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddNewPolicy}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-foreground text-primary-foreground hover:bg-accent transition-colors inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add New Policy
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="flat-card bg-card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Bulk Policy Assignment</h3>
            <p className="text-xs text-muted-foreground mt-1">POST /leave/admin/policies/assign</p>
          </div>
          <input value={bulkPolicyId} onChange={(e) => setBulkPolicyId(e.target.value)} placeholder="Leave policy ID" className="flat-input w-full px-3 py-2 text-sm" />
          <input value={bulkEmployeeIds} onChange={(e) => setBulkEmployeeIds(e.target.value)} placeholder="Employee IDs, comma separated" className="flat-input w-full px-3 py-2 text-sm" />
          <input type="date" value={bulkEffectiveDate} onChange={(e) => setBulkEffectiveDate(e.target.value)} className="flat-input w-full px-3 py-2 text-sm" />
          <button type="button" onClick={assignBulk} className="px-3 py-2 rounded-lg text-xs font-semibold bg-foreground text-primary-foreground hover:bg-accent transition-colors">Assign Policy</button>
        </div>

        <div className="flat-card bg-card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Single Employee Assignment</h3>
            <p className="text-xs text-muted-foreground mt-1">POST /leave/admin/employee-policy/assign/</p>
          </div>
          <input value={singleEmployeeId} onChange={(e) => setSingleEmployeeId(e.target.value)} placeholder="Employee ID" className="flat-input w-full px-3 py-2 text-sm" />
          <input value={singlePolicyId} onChange={(e) => setSinglePolicyId(e.target.value)} placeholder="Leave policy ID" className="flat-input w-full px-3 py-2 text-sm" />
          <input type="date" value={singleEffectiveFrom} onChange={(e) => setSingleEffectiveFrom(e.target.value)} className="flat-input w-full px-3 py-2 text-sm" />
          <button type="button" onClick={assignSingle} className="px-3 py-2 rounded-lg text-xs font-semibold bg-secondary border border-border text-foreground hover:bg-muted transition-colors">Assign to Employee</button>
        </div>
      </div>

      {message && (
        <div className="flat-card bg-card p-4 text-sm text-foreground">
          {message}
        </div>
      )}
    </div>
  );
}

 