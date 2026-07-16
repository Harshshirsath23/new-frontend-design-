import { useState, useEffect } from "react";
import { Employee } from "../mockData";
import { Home, Edit2, Save, X } from "lucide-react";
import { useAdminSync } from "../../admin/useAdminSync";
import { useMasterOptions } from "./useMasterOptions";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";
import { FacilitiesSelect, FacilitiesValue } from "../FacilitiesSelect";
import {
  PICKUP_DROP_FACILITY_OPTIONS,
  YES_NO_FACILITY_OPTIONS,
  withFacilityOption,
  resolveFacilityValue,
} from "../../../constants/facilitiesOptions";

interface Props {
  employee: Employee;
  essMode?: boolean;
}

type FacilitiesFormState = Pick<
  Employee,
  "foodEligibility" | "wfhEligibility" | "cabFacility" | "pickupDrop" | "route"
>;

function mergeFacilitiesFromEmployee(employee: Employee): FacilitiesFormState {
  return {
    foodEligibility: employee.foodEligibility ?? employee.facilities?.food ?? "",
    wfhEligibility: employee.wfhEligibility ?? employee.facilities?.wfhEligibility ?? "",
    cabFacility: employee.cabFacility ?? employee.facilities?.cab ?? "",
    pickupDrop: employee.pickupDrop ?? employee.facilities?.pickupDrop ?? "",
    route: employee.route ?? employee.facilities?.route ?? "",
  };
}

export function FacilitiesDetails({ employee, essMode = false }: Props) {
  const routeOptions = useMasterOptions("Route");

  const formContext = useEmployeeFormContext();
  const essReadOnly = formContext?.essReadOnly;
  const hideEditControls = essReadOnly || essMode;
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState<FacilitiesFormState>(
    mergeFacilitiesFromEmployee(employee),
  );
  const { handleAdminSave } = useAdminSync();

  useEffect(() => {
    setEditedData(mergeFacilitiesFromEmployee(employee));
    setIsEditing(false);
  }, [employee]);

  const handleUpdate = (field: keyof FacilitiesFormState, value: string) => {
    setEditedData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    const routeValue = editedData.route
      ? resolveFacilityValue(
          withFacilityOption(routeOptions, editedData.route),
          editedData.route,
        )
      : "";

    const coercedData = {
      ...employee,
      ...editedData,
      route: routeValue,
      facilities: {
        food: editedData.foodEligibility,
        wfhEligibility: editedData.wfhEligibility,
        cab: editedData.cabFacility,
        pickupDrop: editedData.pickupDrop,
        route: routeValue,
      },
    } as Employee;

    const success = await handleAdminSave("Facilities Details", employee, coercedData);
    if (success) setIsEditing(false);
  };

  const routeSelectOptions = withFacilityOption(routeOptions, editedData.route);

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">Facilities</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Employee facilities and workplace benefits for {employee.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <button
                onClick={() => void handleSave()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary/90 transition-all"
              >
                <Save size={12} /> {draftOnly ? "Save Draft" : "Save Changes"}
              </button>
              <button
                onClick={() => {
                  setEditedData(mergeFacilitiesFromEmployee(employee));
                  setIsEditing(false);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold hover:bg-secondary transition-all"
              >
                <X size={12} /> Cancel
              </button>
            </>
          ) : hideEditControls ? null : (
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold hover:bg-secondary transition-all"
            >
              <Edit2 size={12} /> Edit
            </button>
          )}
        </div>
      </div>

      <div className="flat-card bg-card p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center">
            <Home className="w-4 h-4 text-foreground" />
          </div>
          <h3 className="text-sm font-bold text-foreground">Workplace Benefits</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Food Eligibility
            </p>
            {isEditing ? (
              <FacilitiesSelect
                options={YES_NO_FACILITY_OPTIONS}
                value={editedData.foodEligibility || ""}
                onChange={(value) => handleUpdate("foodEligibility", value)}
              />
            ) : (
              <FacilitiesValue
                options={YES_NO_FACILITY_OPTIONS}
                value={editedData.foodEligibility}
              />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              WFH Eligibility
            </p>
            {isEditing ? (
              <FacilitiesSelect
                options={YES_NO_FACILITY_OPTIONS}
                value={editedData.wfhEligibility || ""}
                onChange={(value) => handleUpdate("wfhEligibility", value)}
              />
            ) : (
              <FacilitiesValue
                options={YES_NO_FACILITY_OPTIONS}
                value={editedData.wfhEligibility}
              />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Cab Facility
            </p>
            {isEditing ? (
              <FacilitiesSelect
                options={YES_NO_FACILITY_OPTIONS}
                value={editedData.cabFacility || ""}
                onChange={(value) => handleUpdate("cabFacility", value)}
              />
            ) : (
              <FacilitiesValue
                options={YES_NO_FACILITY_OPTIONS}
                value={editedData.cabFacility}
              />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Pickup & Drop
            </p>
            {isEditing ? (
              <FacilitiesSelect
                options={PICKUP_DROP_FACILITY_OPTIONS}
                value={editedData.pickupDrop || ""}
                onChange={(value) => handleUpdate("pickupDrop", value)}
              />
            ) : (
              <FacilitiesValue
                options={PICKUP_DROP_FACILITY_OPTIONS}
                value={editedData.pickupDrop}
              />
            )}
          </div>

          <div className="space-y-1 md:col-span-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Route
            </p>
            {isEditing ? (
              routeSelectOptions.length ? (
                <FacilitiesSelect
                  options={routeSelectOptions}
                  value={editedData.route || ""}
                  onChange={(value) => handleUpdate("route", value)}
                  placeholder="Select route"
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  No routes configured. Add routes in Masters → Route.
                </p>
              )
            ) : (
              <FacilitiesValue options={routeSelectOptions} value={editedData.route} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
