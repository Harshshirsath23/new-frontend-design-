import { useEffect, useMemo, useState, useRef } from "react";
import {
  MapPin,
  Mail,
  Phone,
  User,
  Briefcase,
  Heart,
  Languages,
  Search,
} from "lucide-react";
import { useDispatch } from "react-redux";
import {
  Employee,
} from "../mockData";
import { useAdminSync } from "../../admin/useAdminSync";
import { useAuth } from "../../../context/AuthContext";
import {
  EditableSectionCard,
  ProfileInfoField,
  UploadField,
  EmptyStateCard,
} from "../employee-details";
import { PASSPORT_PHOTO_ACCEPT, validatePassportPhotoFile } from "@/app/utils/documentUpload";
import { useMasterOptions } from "./useMasterOptions";
import { useCustomMastersForSection } from "../../../hooks/useCustomMastersForSection";
import { CustomMasterFieldsBlock } from "../../CustomMasterFieldsBlock";
import { useShiftDefinitionOptions } from "./useShiftMasterEmployeeOptions";
import {
  useEmployeeDirectoryList,
  useOrganizationTeams,
  type EmployeeDirectoryItem,
  type MasterOption as OrganizationMasterOption,
} from "../../../../hooks/useEmployees";
import {
  EmployeePersonalDetailsApi,
  employeeToPersonalDetailsPayload,
  getAdminEmployeePersonalDetails,
  patchAdminEmployeePersonalDetails,
  personalDetailsToEmployee,
  persistedPassportPhotoUrl,
} from "../../../api/employeePersonalDetails";
import { resolveMediaUrl } from "../../../../api/apiBase";
import {
  AddressChoiceApi,
  AddressDetailsResponse,
  EmployeeProfileAddress,
  addressDetailsToEmployeePatch,
  employeeAddressToSubmitRow,
  getAddressCityChoices,
  getAddressStateChoices,
  getAdminEmployeeAddressDetails,
  loadAddressChoiceBundle,
  mergeAddressChoices,
  patchAdminEmployeeAddressDetails,
} from "../../../api/employeeAddressDetails";
import {
  EmployeeLanguageRow,
  LanguageMasterOption,
  LanguageProficiencyMasterOption,
  employeeLanguageRowsToPayload,
  getEmployeeLanguageDetails,
  getLanguageChoices,
  getLanguageProficiencyChoices,
  languageDetailsToEmployeeRows,
  patchEmployeeLanguageDetails,
  syncLanguageRowMasterIds,
  validateLanguageRowsForSubmit,
} from "../../../api/employeeLanguageDetails";
import {
  employeeMedicalDetailsToPayload,
  getEmployeeMedicalDetails,
  medicalDetailsToEmployeePatch,
  patchEmployeeMedicalDetails,
} from "../../../api/employeeMedicalDetails";
import {
  EmployeeEmploymentDetailsApi,
  EmploymentDetailsSubmitPayload,
  employmentDetailsToEmployee,
  getAdminEmployeeEmploymentDetails,
  patchAdminEmployeeEmploymentDetails,
} from "../../../api/employeeEmploymentDetails";
import { addNotification } from "../../../../store/slices/notificationSlice";
import { updateAdminEmployee } from "../../../../store/slices/adminSlice";
import type { AppDispatch } from "../../../../store";

interface Props {
  employee: Employee;
  isFinalSubmitted?: boolean;
}

type LangRow = EmployeeLanguageRow;
type MasterSelectOption = { value: string; label: string };

const YES_NO_OPTIONS = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

function labelSelectOptions(options: MasterSelectOption[]) {
  return options.map((option) => ({ value: option.label, label: option.label }));
}

function organizationMasterLabel(option: OrganizationMasterOption) {
  return option.name || option.title || option.label || option.code || String(option.id);
}

function organizationMasterOptions(options: OrganizationMasterOption[]): MasterSelectOption[] {
  return options
    .map((option) => ({ value: String(option.id), label: organizationMasterLabel(option) }))
    .filter((option) => option.value && option.label);
}

function employeeDirectoryName(option: EmployeeDirectoryItem) {
  const composedName = [option.first_name, option.middle_name, option.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return option.full_name || composedName || option.employee_code;
}

function EmployeeSearchField({
  label,
  value,
  editing,
  readOnly,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  editing: boolean;
  readOnly?: boolean;
  placeholder?: string;
  onChange: (value: string, employeeId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data: directoryData, isFetching } = useEmployeeDirectoryList({
    search: open ? search.trim() : "",
    status: "active",
    page: 1,
    pageSize: 50,
  });
  const employees = useMemo(() => {
    const raw = directoryData as unknown;
    if (Array.isArray(raw)) return raw as EmployeeDirectoryItem[];
    if (raw && typeof raw === "object" && Array.isArray((raw as { results?: unknown }).results)) {
      return (raw as { results: EmployeeDirectoryItem[] }).results;
    }
    return [];
  }, [directoryData]);

  if (!editing || readOnly) {
    return <ProfileInfoField label={label} value={value} editing={false} />;
  }

  return (
    <div className="relative space-y-1.5">
      <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">{label}</span>
      <div className="relative">
        <input
          type="text"
          value={open ? search : value}
          onFocus={() => {
            setOpen(true);
            setSearch("");
          }}
          onChange={(event) => {
            setSearch(event.target.value);
            setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          placeholder={placeholder ?? `Select ${label}`}
          className="w-full rounded-lg border border-border bg-secondary/40 px-3 py-2 pr-9 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      {open ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-border bg-background shadow-lg">
          {isFetching ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">Loading employees...</div>
          ) : employees.length ? (
            employees.slice(0, 50).map((option) => {
              const displayName = employeeDirectoryName(option);
              const details = [option.employee_code, option.department, option.designation].filter(Boolean).join(" - ");
              return (
                <button
                  key={option.id}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onChange(displayName, option.id);
                    setSearch("");
                    setOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-secondary/60 focus:bg-secondary/60 focus:outline-none"
                >
                  <span className="block font-semibold text-foreground">{displayName}</span>
                  {details ? <span className="block text-xs text-muted-foreground">{details}</span> : null}
                </button>
              );
            })
          ) : (
            <div className="px-3 py-2 text-sm text-muted-foreground">No employees found</div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function TeamSelectField({
  value,
  editing,
  readOnly,
  loading,
  options,
  onChange,
}: {
  value: string;
  editing: boolean;
  readOnly?: boolean;
  loading?: boolean;
  options: MasterSelectOption[];
  onChange: (value: string) => void;
}) {
  if (!editing || readOnly) {
    return <ProfileInfoField label="Team" value={value} editing={false} />;
  }

  const selectOptions = value && !options.some((option) => option.label === value)
    ? [{ value, label: value }, ...options]
    : options;

  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">Team</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
      >
        <option value="">Select Team</option>
        {loading ? <option disabled>Loading teams...</option> : null}
        {!loading && !selectOptions.length ? <option disabled>No teams found</option> : null}
        {selectOptions.map((option) => (
          <option key={option.value} value={option.label}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function resolveMasterId(
  label: string,
  options: MasterSelectOption[],
  currentId: number | null | undefined
) {
  if (!label) return null;
  // If label is numeric id, accept it
  if (/^\d+$/.test(label)) return Number(label);
  const selected = options.find((option) => option.label === label || option.value === label);
  const numericId = Number(selected?.value);
  return Number.isFinite(numericId) ? numericId : currentId ?? undefined;
}

function resolveOptionId(
  label: string,
  options: MasterSelectOption[],
  currentId: string | number | null | undefined
) {
  if (!label) return null;
  const selected = options.find((option) => option.label === label || option.value === label);
  return selected?.value ?? currentId ?? undefined;
}

const SHIFT_DEFINITION_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveShiftDefinitionId(
  value: string,
  options: MasterSelectOption[],
  currentId: string | null | undefined,
) {
  const raw = (value || "").trim();
  if (!raw) return null;
  if (SHIFT_DEFINITION_ID_RE.test(raw)) return raw;
  return resolveOptionId(raw, options, currentId) as string | null;
}

function toNullableNumber(value: string | number | null | undefined) {
  if (value === "" || value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function addressChoiceOptions(choices: AddressChoiceApi[]) {
  return choices.map((choice) => ({ value: choice.label, label: choice.label }));
}

function normalizeAddressChoiceLabel(label?: string | null) {
  return (label || "").trim().toLocaleLowerCase();
}

function findAddressChoiceByLabel(choices: AddressChoiceApi[], label: string) {
  const normalizedLabel = normalizeAddressChoiceLabel(label);
  if (!normalizedLabel) return undefined;
  return choices.find((choice) => normalizeAddressChoiceLabel(choice.label) === normalizedLabel);
}

function filteredStateChoices(
  address: EmployeeProfileAddress | undefined,
  states: AddressChoiceApi[],
  countries: AddressChoiceApi[]
) {
  const countryId = address?.countryId ?? findAddressChoiceByLabel(countries, address?.country || "")?.id;
  if (!countryId) return states;
  return states.filter((choice) => choice.country_id === countryId);
}

function filteredCityChoices(
  address: EmployeeProfileAddress | undefined,
  cities: AddressChoiceApi[],
  states: AddressChoiceApi[]
) {
  const stateId = address?.stateId ?? findAddressChoiceByLabel(states, address?.state || "")?.id;
  if (!stateId) return [];
  return cities.filter((choice) => choice.state_id === stateId);
}

function updateAddressField(
  address: EmployeeProfileAddress | undefined,
  key: keyof EmployeeProfileAddress,
  value: string,
  choices: {
    countries: AddressChoiceApi[];
    states: AddressChoiceApi[];
    cities: AddressChoiceApi[];
  }
): EmployeeProfileAddress {
  const next = { ...(address || {}), [key]: value } as EmployeeProfileAddress;

  if (key === "country") {
    const country = findAddressChoiceByLabel(choices.countries, value);
    next.countryId = country?.id ?? null;
    next.state = "";
    next.stateId = null;
    next.city = "";
    next.cityId = null;
  }

  if (key === "state") {
    const state = findAddressChoiceByLabel(choices.states, value);
    next.stateId = state?.id ?? null;
    next.city = "";
    next.cityId = null;
  }

  if (key === "city") {
    const city = findAddressChoiceByLabel(choices.cities, value);
    next.cityId = city?.id ?? null;
  }

  return next;
}

function hasAddressContent(address?: EmployeeProfileAddress) {
  if (!address) return false;
  return Boolean(
    address.addressLine1?.trim() ||
    address.addressLine2?.trim() ||
    address.landmark?.trim() ||
    address.city?.trim() ||
    address.state?.trim() ||
    address.country?.trim() ||
    address.pincode?.trim() ||
    address.startDate?.trim() ||
    address.toDate?.trim()
  );
}

function cleanAddressValue(value?: string | null) {
  return (value ?? "").trim();
}

function addressRowsMatch(
  first?: EmployeeProfileAddress,
  second?: EmployeeProfileAddress
) {
  if (!first || !second) return false;
  return (
    cleanAddressValue(first.addressLine1) === cleanAddressValue(second.addressLine1) &&
    cleanAddressValue(first.addressLine2) === cleanAddressValue(second.addressLine2) &&
    cleanAddressValue(first.landmark) === cleanAddressValue(second.landmark) &&
    cleanAddressValue(first.city) === cleanAddressValue(second.city) &&
    cleanAddressValue(first.state) === cleanAddressValue(second.state) &&
    cleanAddressValue(first.country) === cleanAddressValue(second.country) &&
    cleanAddressValue(first.pincode) === cleanAddressValue(second.pincode) &&
    cleanAddressValue(first.startDate) === cleanAddressValue(second.startDate) &&
    cleanAddressValue(first.toDate) === cleanAddressValue(second.toDate)
  );
}

function normalizePermanentAddress(
  current?: EmployeeProfileAddress,
  permanent?: EmployeeProfileAddress,
  sameAsPermanent = false
) {
  if (sameAsPermanent) return copyCurrentToPermanent(current, permanent);
  if (addressRowsMatch(current, permanent)) return undefined;
  return permanent;
}

function copyCurrentToPermanent(
  current?: EmployeeProfileAddress,
  existingPermanent?: EmployeeProfileAddress
): EmployeeProfileAddress | undefined {
  if (!current) return existingPermanent;
  return {
    ...current,
    apiId: existingPermanent?.apiId,
    isSameAsPermanent: false,
  };
}

function validateAddressRow(
  label: string,
  address: EmployeeProfileAddress | undefined,
  required: boolean
) {
  if (!required && !hasAddressContent(address)) return null;
  if (!address?.addressLine1?.trim()) return `${label} address line 1 is required.`;
  if (!address.state?.trim()) return `${label} state is required.`;
  if (!address.country?.trim()) return `${label} country is required.`;
  if (address.pincode && address.pincode.trim().length > 10) {
    return `${label} pincode must be at most 10 characters.`;
  }
  if (address.startDate && address.toDate && address.toDate < address.startDate) {
    return `${label} to date must be after start date.`;
  }
  return null;
}

function validateEmergencyMedicalDetails(
  emergency: {
    ec?: Employee["emergencyContact"];
    med?: Employee["medicalInfo"];
  }
) {
  const name = emergency.ec?.name?.trim() || "";
  const phone = emergency.ec?.phone?.trim() || "";

  if (name && !phone) return "Emergency contact number is required.";
  if (phone && !name) return "Emergency contact name is required.";
  if (name && !/^[A-Za-z][A-Za-z .'-]{1,149}$/.test(name)) {
    return "Emergency contact name can only include letters, spaces, apostrophes, dots and hyphens.";
  }
  if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) {
    return "Emergency contact number must be 7 to 15 digits.";
  }
  if (emergency.med?.hasDisease && !emergency.med.diseaseDetails?.trim()) {
    return "Disease details are required when disease is selected.";
  }
  if (emergency.med?.hasSurgery && !emergency.med.surgeryDetails?.trim()) {
    return "Surgery or operation details are required when surgery is selected.";
  }
  if (emergency.med?.hasAllergies && !emergency.med.allergyDetails?.trim() && !emergency.med.allergies?.trim()) {
    return "Allergy details are required when allergies are selected.";
  }
  return null;
}

export function EmployeeProfile({ employee, isFinalSubmitted = false }: Props) {
  const { handleAdminSave, handleToggleEditAccess } = useAdminSync();
  const { user, updateUserAvatar } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [avatarLoaded, setAvatarLoaded] = useState(false);
  const genderOptions = useMasterOptions("Gender");
  const maritalStatusOptions = useMasterOptions("MaritalStatus");
  const bloodGroupOptions = useMasterOptions("BloodGroup");
  const nationalityOptions = useMasterOptions("Nationality");
  const religionOptions = useMasterOptions("Religion");
  const casteOptions = useMasterOptions("Caste");
  const casteCategoryOptions = useMasterOptions("CasteCategory");
  const employeeCategoryOptions = useMasterOptions("EmployeeCategory");
  const departmentOptions = useMasterOptions("Department");
  const { data: organizationTeams = [], isLoading: teamsLoading } = useOrganizationTeams();
  const teamOptions = useMemo(() => organizationMasterOptions(organizationTeams), [organizationTeams]);
  const designationOptions = useMasterOptions("Designation");
  const shiftOptions = useShiftDefinitionOptions();
  const workLocationOptions = useMasterOptions("OfficeLocation");
  const employeeTypeOptions = useMasterOptions("EmployeeType");
  const languageOptions = useMasterOptions("Language");
  const relationOptions = useMasterOptions("Relation");
  const clientOptions = useMasterOptions("Client");
  const supportToClientListOptions = useMasterOptions("SupportToClientList");
  const gradeOptions = useMasterOptions("Grade");
  const costCenterOptions = useMasterOptions("CostCenter");
  const divisionOptions = useMasterOptions("Division");
  const batchOptions = useMasterOptions("Batch");
  const buildingOptions = useMasterOptions("Building");
  const floorOptions = useMasterOptions("Floor");

  const personalCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-personal",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });
  const addressCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-address",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });
  const workCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-work",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });
  const languageCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-languages",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });
  const medicalCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-medical",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });

  const [personalEdit, setPersonalEdit] = useState(false);
  const [personal, setPersonal] = useState(employee);
  const [personalDetails, setPersonalDetails] = useState<EmployeePersonalDetailsApi | null>(null);
  const [personalLoading, setPersonalLoading] = useState(false);
  const [personalSaving, setPersonalSaving] = useState(false);
  const [personalError, setPersonalError] = useState<string | null>(null);
  const [personalErrors, setPersonalErrors] = useState<Record<string, string>>({});

  const [addressEdit, setAddressEdit] = useState(false);
  const [addr, setAddr] = useState<{
    current?: EmployeeProfileAddress;
    permanent?: EmployeeProfileAddress;
    same: boolean;
  }>({
    current: employee.currentAddress as EmployeeProfileAddress | undefined,
    permanent: employee.permanentAddress as EmployeeProfileAddress | undefined,
    same: employee.currentAddress?.isSameAsPermanent ?? false,
  });
  const [addressDetails, setAddressDetails] = useState<AddressDetailsResponse | null>(null);
  const [addressChoices, setAddressChoices] = useState<{
    countries: AddressChoiceApi[];
    states: AddressChoiceApi[];
    cities: AddressChoiceApi[];
  }>({ countries: [], states: [], cities: [] });
  const [addressLoading, setAddressLoading] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);

  const [workEdit, setWorkEdit] = useState(false);
  const [work, setWork] = useState(employee);
  const [workDetails, setWorkDetails] = useState<EmployeeEmploymentDetailsApi | null>(null);
  const [workLoading, setWorkLoading] = useState(false);
  const [workSaving, setWorkSaving] = useState(false);
  const [workError, setWorkError] = useState<string | null>(null);
  // Tracks whether work details were just saved — prevents the post-save
  // dispatch(updateAdminEmployee) from re-triggering the useEffect that
  // would overwrite the freshly saved work state with stale data.
  const workJustSavedRef = useRef(false);

  const [langEdit, setLangEdit] = useState(false);
  const [languages, setLanguages] = useState<LangRow[]>(employee.languages || []);
  const [savedLanguages, setSavedLanguages] = useState<LangRow[]>(employee.languages || []);
  const [languageChoices, setLanguageChoices] = useState<LanguageMasterOption[]>([]);
  const [languageProficiencyChoices, setLanguageProficiencyChoices] = useState<LanguageProficiencyMasterOption[]>([]);
  const [languageDetailsLoaded, setLanguageDetailsLoaded] = useState(false);
  const [languageLoading, setLanguageLoading] = useState(false);
  const [languageSaving, setLanguageSaving] = useState(false);
  const [languageError, setLanguageError] = useState<string | null>(null);

  const [emEdit, setEmEdit] = useState(false);
  const [emergency, setEmergency] = useState({
    ec: employee.emergencyContact,
    med: employee.medicalInfo,
  });
  const [savedEmergency, setSavedEmergency] = useState({
    ec: employee.emergencyContact,
    med: employee.medicalInfo,
  });
  const [medicalDetailsLoaded, setMedicalDetailsLoaded] = useState(false);
  const [medicalLoading, setMedicalLoading] = useState(false);
  const [medicalSaving, setMedicalSaving] = useState(false);
  const [medicalError, setMedicalError] = useState<string | null>(null);

  const employeeWithApiPersonalDetails = useMemo(
    () => (personalDetails ? personalDetailsToEmployee(employee, personalDetails) : employee),
    [employee, personalDetails]
  );

  const displayAvatar = useMemo(() => {
    const raw =
      employee.avatar ||
      personal.avatar ||
      persistedPassportPhotoUrl(personal) ||
      persistedPassportPhotoUrl(employee);
    if (!raw) return undefined;
    return raw.startsWith("data:") ? raw : resolveMediaUrl(raw);
  }, [employee, personal]);

  useEffect(() => {
  setAvatarLoadFailed(false);
  setAvatarLoaded(false);
}, [employee.id, displayAvatar]);

  const syncAuthAvatarIfSelf = (avatar?: string) => {
    const isSelf =
      user?.employeeId === employee.id ||
      user?.employeeCode === employee.employeeId ||
      user?.employeeCode === employee.employeeCode;
    if (isSelf) {
      updateUserAvatar(avatar);
    }
  };
  const employeeWithApiAddressDetails = useMemo(
    () => (addressDetails ? { ...employee, ...addressDetailsToEmployeePatch(employee, addressDetails) } : employee),
    [employee, addressDetails]
  );
  const employeeWithApiWorkDetails = useMemo(
    () => (workDetails ? employmentDetailsToEmployee(employee, workDetails) : employee),
    [employee, workDetails]
  );

  useEffect(() => {
    const currentAddress = employeeWithApiAddressDetails.currentAddress as EmployeeProfileAddress | undefined;
    const same = employeeWithApiAddressDetails.currentAddress?.isSameAsPermanent ?? false;
    setPersonal(employeeWithApiPersonalDetails);
    setAddr({
      current: currentAddress,
      permanent: normalizePermanentAddress(
        currentAddress,
        employeeWithApiAddressDetails.permanentAddress as EmployeeProfileAddress | undefined,
        same
      ),
      same,
    });
    setWork(employeeWithApiWorkDetails);
    if (!languageDetailsLoaded) {
      setLanguages(employee.languages || []);
      setSavedLanguages(employee.languages || []);
    }
    if (!medicalDetailsLoaded) {
      const nextEmergency = { ec: employee.emergencyContact, med: employee.medicalInfo };
      setEmergency(nextEmergency);
      setSavedEmergency(nextEmergency);
    }
  }, [employee, employeeWithApiPersonalDetails, employeeWithApiAddressDetails, employeeWithApiWorkDetails, languageDetailsLoaded, medicalDetailsLoaded]);

  useEffect(() => {
    let cancelled = false;

    async function loadPersonalDetails() {
      if (!employee.id) return;
      setPersonalLoading(true);
      setPersonalError(null);
      try {
        const details = await getAdminEmployeePersonalDetails(employee.id);
        if (cancelled || !details) return;

        setPersonalDetails(details);
        const nextEmployee = personalDetailsToEmployee(employee, details);
        setPersonal(nextEmployee);
        dispatch(updateAdminEmployee(nextEmployee));
        syncAuthAvatarIfSelf(nextEmployee.avatar);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not load personal details.";
        setPersonalError(message);
        dispatch(addNotification({ type: "error", message }));
      } finally {
        if (!cancelled) setPersonalLoading(false);
      }
    }

    loadPersonalDetails();

    return () => {
      cancelled = true;
    };
  }, [dispatch, employee.id]);

  useEffect(() => {
    let cancelled = false;

    async function loadAddressDetails() {
      if (!employee.id) return;
      setAddressLoading(true);
      setAddressError(null);
      try {
        const details = await getAdminEmployeeAddressDetails(employee.id);
        if (cancelled) return;

        setAddressDetails(details);
        const addressPatch = addressDetailsToEmployeePatch(employee, details);
        const currentAddress = addressPatch.currentAddress as EmployeeProfileAddress | undefined;
        const same = addressPatch.currentAddress?.isSameAsPermanent ?? false;
        setAddr({
          current: currentAddress,
          permanent: normalizePermanentAddress(
            currentAddress,
            addressPatch.permanentAddress as EmployeeProfileAddress | undefined,
            same
          ),
          same,
        });
        dispatch(updateAdminEmployee({ ...employee, ...addressPatch }));
        const bundle = await loadAddressChoiceBundle([
          addressPatch.currentAddress,
          addressPatch.permanentAddress,
        ]);
        if (!cancelled) {
          setAddressChoices(bundle);
        }
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not load address details.";
        setAddressError(message);
        dispatch(addNotification({ type: "error", message }));
      } finally {
        if (!cancelled) setAddressLoading(false);
      }
    }

    loadAddressDetails();

    return () => {
      cancelled = true;
    };
  }, [dispatch, employee.id]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!addressChoices.countries.length) return;
      const countryIds = new Set<number>();
      for (const address of [addr.current, addr.permanent]) {
        const countryId =
          address?.countryId ??
          findAddressChoiceByLabel(addressChoices.countries, address?.country || "")?.id;
        if (countryId != null) countryIds.add(Number(countryId));
      }
      if (!countryIds.size) return;
      const batches = await Promise.all([...countryIds].map((id) => getAddressStateChoices(id)));
      if (cancelled) return;
      setAddressChoices((prev) => ({
        ...prev,
        states: mergeAddressChoices(prev.states, batches.flat()),
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, [
    addr.current?.country,
    addr.current?.countryId,
    addr.permanent?.country,
    addr.permanent?.countryId,
    addressChoices.countries,
  ]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stateIds = new Set<number>();
      for (const address of [addr.current, addr.permanent]) {
        const stateId =
          address?.stateId ??
          findAddressChoiceByLabel(addressChoices.states, address?.state || "")?.id;
        if (stateId != null) stateIds.add(Number(stateId));
      }
      if (!stateIds.size) return;
      const batches = await Promise.all([...stateIds].map((id) => getAddressCityChoices(id)));
      if (cancelled) return;
      setAddressChoices((prev) => ({
        ...prev,
        cities: mergeAddressChoices(prev.cities, batches.flat()),
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, [
    addr.current?.state,
    addr.current?.stateId,
    addr.permanent?.state,
    addr.permanent?.stateId,
    addressChoices.states,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function loadLanguageDetails() {
      if (!employee.id) return;
      setLanguageDetailsLoaded(false);
      setLanguageLoading(true);
      setLanguageError(null);
      try {
        const [details, languageMaster, proficiencyMaster] = await Promise.all([
          getEmployeeLanguageDetails(employee.id),
          getLanguageChoices(),
          getLanguageProficiencyChoices(),
        ]);
        if (cancelled) return;

        const nextLanguages = languageDetailsToEmployeeRows(details);
        setLanguageChoices(languageMaster);
        setLanguageProficiencyChoices(proficiencyMaster);
        setLanguageDetailsLoaded(true);
        setLanguages(nextLanguages);
        setSavedLanguages(nextLanguages);
        dispatch(updateAdminEmployee({ ...employee, languages: nextLanguages }));
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not load language details.";
        setLanguageError(message);
        dispatch(addNotification({ type: "error", message }));
      } finally {
        if (!cancelled) setLanguageLoading(false);
      }
    }

    loadLanguageDetails();

    return () => {
      cancelled = true;
    };
  }, [dispatch, employee.id]);

  useEffect(() => {
    let cancelled = false;

    async function loadWorkDetails() {
      if (!employee.id) return;
      setWorkLoading(true);
      setWorkError(null);
      try {
        const details = await getAdminEmployeeEmploymentDetails(employee.id);
        if (cancelled || !details) return;

        setWorkDetails(details);
        const nextEmployee = employmentDetailsToEmployee(employee, details);
        setWork(nextEmployee);
        dispatch(updateAdminEmployee(nextEmployee));
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not load work details.";
        setWorkError(message);
        dispatch(addNotification({ type: "error", message }));
      } finally {
        if (!cancelled) setWorkLoading(false);
      }
    }

    loadWorkDetails();

    return () => {
      cancelled = true;
    };
  }, [dispatch, employee.id]);

  useEffect(() => {
    let cancelled = false;

    async function loadMedicalDetails() {
      if (!employee.id) return;
      setMedicalLoading(true);
      setMedicalError(null);
      try {
        const details = await getEmployeeMedicalDetails(employee.id);
        if (cancelled) return;

        const medicalPatch = medicalDetailsToEmployeePatch(details);
        const nextEmergency = {
          ec: medicalPatch.emergencyContact,
          med: medicalPatch.medicalInfo,
        };
        setMedicalDetailsLoaded(true);
        setEmergency(nextEmergency);
        setSavedEmergency(nextEmergency);
        dispatch(updateAdminEmployee({ ...employee, ...medicalPatch }));
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not load emergency and medical information.";
        setMedicalError(message);
        dispatch(addNotification({ type: "error", message }));
      } finally {
        if (!cancelled) setMedicalLoading(false);
      }
    }

    loadMedicalDetails();

    return () => {
      cancelled = true;
    };
  }, [dispatch, employee.id]);

  const statusStyle: Record<string, string> = {
    Active: "bg-emerald-500 text-white",
    "On Leave": "bg-amber-500 text-white",
    Inactive: "bg-rose-500 text-white",
  };

  const isEditable = (id: string) => employee.editableSections?.includes(id);

  const languageSelectOptions = useMemo(
    () =>
      languageChoices.length
        ? languageChoices.map((choice) => ({ value: choice.label, label: choice.label }))
        : languageOptions,
    [languageChoices, languageOptions]
  );

  const proficiencySelectOptions = useMemo(
    () =>
      languageProficiencyChoices.length
        ? languageProficiencyChoices.map((choice) => ({ value: choice.label, label: choice.label }))
        : [],
    [languageProficiencyChoices]
  );

  const savePersonalDetails = async () => {
    if (!employee.id) return;
    if (!personal.firstName?.trim() || !personal.lastName?.trim()) {
      dispatch(addNotification({ type: "warning", message: "First name and last name are required." }));
      return;
    }
    if (personalErrors.passportSizePhoto) {
      dispatch(addNotification({ type: "warning", message: personalErrors.passportSizePhoto }));
      return;
    }

    setPersonalSaving(true);
    setPersonalError(null);
    try {
      const payload = {
        ...employeeToPersonalDetailsPayload(personal, personalDetails ?? undefined),
        gender_id: resolveMasterId(personal.gender, genderOptions, personalDetails?.gender_id),
        marital_status_id: resolveMasterId(
          personal.maritalStatus,
          maritalStatusOptions,
          personalDetails?.marital_status_id
        ),
        blood_group_id: resolveMasterId(personal.bloodGroup, bloodGroupOptions, personalDetails?.blood_group_id),
        nationality_id: resolveMasterId(personal.nationality, nationalityOptions, personalDetails?.nationality_id),
        religion_id: resolveMasterId(personal.religion || "", religionOptions, personalDetails?.religion_id),
        caste_id: resolveMasterId(personal.caste || "", casteOptions, personalDetails?.caste_id),
        caste_category_id: resolveMasterId(
          personal.casteCategory || "",
          casteCategoryOptions,
          personalDetails?.caste_category_id
        ),
      };

      const saved = await patchAdminEmployeePersonalDetails(employee.id, payload);
      if (personalCustomMasters.definitions.length > 0) {
        await personalCustomMasters.save([""]);
      }
      if (saved) {
        setPersonalDetails(saved);
        const nextEmployee = personalDetailsToEmployee(employee, saved);
        setPersonal(nextEmployee);
        dispatch(updateAdminEmployee(nextEmployee));
        syncAuthAvatarIfSelf(nextEmployee.avatar);
      }
      setPersonalEdit(false);
      dispatch(addNotification({ type: "success", message: "Personal information updated." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save personal details.";
      setPersonalError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setPersonalSaving(false);
    }
  };

  const saveAddressDetails = async () => {
    if (!employee.id) return;

    const currentValidation = validateAddressRow("Current", addr.current, true);
    if (currentValidation) {
      setAddressError(currentValidation);
      dispatch(addNotification({ type: "warning", message: currentValidation }));
      return;
    }

    const permanentAddress = normalizePermanentAddress(addr.current, addr.permanent, addr.same);
    const permanentValidation = validateAddressRow("Permanent", permanentAddress, false);
    if (permanentValidation) {
      setAddressError(permanentValidation);
      dispatch(addNotification({ type: "warning", message: permanentValidation }));
      return;
    }

    setAddressSaving(true);
    setAddressError(null);
    try {
      const payload = {
        current_address: employeeAddressToSubmitRow(
          { ...(addr.current || {}), isSameAsPermanent: addr.same } as EmployeeProfileAddress,
          "CURRENT",
          addressChoices,
          addr.same
        ),
        ...(addr.same || hasAddressContent(permanentAddress)
          ? {
            permanent_address: employeeAddressToSubmitRow(
              permanentAddress,
              "PERMANENT",
              addressChoices,
              false
            ),
          }
          : {}),
      };

      const saved = await patchAdminEmployeeAddressDetails(employee.id, payload);
      // Persist custom master selections for Address section (additive — does not affect Country/State/City)
      if (addressCustomMasters.definitions.length > 0) {
        await addressCustomMasters.save([""]);
      }
      setAddressDetails(saved);
      const addressPatch = addressDetailsToEmployeePatch(employee, saved);
      const currentAddress = addressPatch.currentAddress as EmployeeProfileAddress | undefined;
      const same = addressPatch.currentAddress?.isSameAsPermanent ?? false;
      setAddr({
        current: currentAddress,
        permanent: normalizePermanentAddress(
          currentAddress,
          addressPatch.permanentAddress as EmployeeProfileAddress | undefined,
          same
        ),
        same,
      });
      setAddressEdit(false);
      dispatch(updateAdminEmployee({ ...employee, ...addressPatch }));
      dispatch(addNotification({ type: "success", message: "Address details updated." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save address details.";
      setAddressError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setAddressSaving(false);
    }
  };

  const saveWorkDetails = async () => {
    if (!employee.id) return;

    const noticePeriod = toNullableNumber(work.noticePeriod);
    const noticeDays = toNullableNumber(work.noticePeriodDays) ?? noticePeriod;
    if (noticeDays != null && (noticeDays < 0 || noticeDays > 365)) {
      const message = "Notice period days must be between 0 and 365.";
      setWorkError(message);
      dispatch(addNotification({ type: "warning", message }));
      return;
    }
    if (work.noticePeriod && noticePeriod == null) {
      const message = "Notice period must be a valid number.";
      setWorkError(message);
      dispatch(addNotification({ type: "warning", message }));
      return;
    }

    const probationDays = toNullableNumber(work.probationPeriod);
    if (work.probationPeriod && probationDays == null) {
      const message = "Probation period must be a valid number.";
      setWorkError(message);
      dispatch(addNotification({ type: "warning", message }));
      return;
    }
    if (probationDays != null && (probationDays < 0 || probationDays > 365)) {
      const message = "Probation period must be between 0 and 365 days.";
      setWorkError(message);
      dispatch(addNotification({ type: "warning", message }));
      return;
    }

    setWorkSaving(true);
    setWorkError(null);
    try {
      const payload: EmploymentDetailsSubmitPayload = {
        employee_category_id: toNullableNumber(
          resolveOptionId(work.employeeCategory || "", employeeCategoryOptions, workDetails?.employee_category_id)
        ),
        department_id: resolveOptionId(work.department || "", departmentOptions, workDetails?.department_id) as string | null,
        designation_id: resolveOptionId(work.designation || "", designationOptions, workDetails?.designation_id) as string | null,
        shift_id: resolveShiftDefinitionId(
          work.shift || "",
          shiftOptions,
          workDetails?.shift_definition_id ?? workDetails?.shift_master_id ?? workDetails?.shift_id ?? null,
        ),
        work_location_id: toNullableNumber(
          resolveOptionId(work.location || "", workLocationOptions, workDetails?.work_location_id)
        ),
        employee_type_id: toNullableNumber(
          resolveOptionId(work.employeeType || "", employeeTypeOptions, workDetails?.employee_type_id)
        ),
        grade_band_id: resolveOptionId(work.grade || "", gradeOptions, workDetails?.grade_band_id) as string | null,
        confirmation_date: work.confirmationDate || null,
        employment_status: work.employmentStatus || null,
        probation_period_days: probationDays,
        notice_period_days: noticeDays,
        referred_by_employee_id: work.referredById || null,
        referred_by: work.referredBy?.trim() || null,
        reporting_to_id: work.reportingToId || null,
        functional_manager_id: work.functionalManagerId || null,
        hr_partner_id: work.hrPartnerId || null,

        // Enhanced fields
        support_to_client: work.supportToClientList || null,
        cost_center: work.costCenter || null,
        division_id: toNullableNumber(
          resolveOptionId(work.division || "", divisionOptions, workDetails?.division_id)
        ),
        on_site_director_id: work.onSiteDirectorId || null,
        batch: work.batch || null,
        client: work.client || null,
        head_count: work.headCount ? Number(work.headCount) : null,
        increment_due_month: work.incrementDueMonth || null,
        building_id: toNullableNumber(
          resolveOptionId(work.building || "", buildingOptions, workDetails?.building_id)
        ),
        floor_id: toNullableNumber(
          resolveOptionId(work.floor || "", floorOptions, workDetails?.floor_id)
        ),
      };

      const selectedTeam = teamOptions.find((option) => option.label === work.team || option.value === work.team);
      if (selectedTeam?.value) {
        payload.team_id = selectedTeam.value;
      }
      await patchAdminEmployeeEmploymentDetails(employee.id, payload);
      if (workCustomMasters.definitions.length > 0) {
        await workCustomMasters.save([""]);
      }

      const saved = await getAdminEmployeeEmploymentDetails(employee.id);
      if (saved) {
        setWorkDetails(saved);
        const nextEmployee = employmentDetailsToEmployee(employee, saved);
        setWork(nextEmployee);
        dispatch(updateAdminEmployee(nextEmployee));
      }
      setWorkEdit(false);
      dispatch(addNotification({ type: "success", message: "Work details updated." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save work details.";
      setWorkError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setWorkSaving(false);
    }
  };

  const addLanguageRow = () => {
    const defaultProficiency = languageProficiencyChoices[0];
    setLanguages((rows) => [
      ...rows,
      {
        language: "",
        proficiency: defaultProficiency?.label || "",
        canRead: true,
        canWrite: true,
        canSpeak: true,
        languageId: null,
        proficiencyLevelId: defaultProficiency?.id ?? null,
        readProficiencyId: defaultProficiency?.id ?? null,
        writeProficiencyId: defaultProficiency?.id ?? null,
        speakProficiencyId: defaultProficiency?.id ?? null,
        isMotherTongue: false,
      },
    ]);
    setLangEdit(true);
  };

  const saveLanguageDetails = async () => {
    if (!languageProficiencyChoices.length) {
      const message = "No active language proficiency masters found. Add active records in Language Proficiency master first.";
      setLanguageError(message);
      dispatch(addNotification({ type: "error", message }));
      return;
    }
    if (languages.some((row) => !row.proficiency)) {
      const message = "Select a proficiency level for each language row.";
      setLanguageError(message);
      dispatch(addNotification({ type: "warning", message }));
      return;
    }

    setLanguageSaving(true);
    setLanguageError(null);
    try {
      validateLanguageRowsForSubmit(languages, {
        languages: languageChoices,
        proficiencies: languageProficiencyChoices,
      });
      const syncedLanguages = languages.map((row) =>
        syncLanguageRowMasterIds(row, {
          languages: languageChoices,
          proficiencies: languageProficiencyChoices,
        }),
      );
      const payload = employeeLanguageRowsToPayload(syncedLanguages, {
        languages: languageChoices,
        proficiencies: languageProficiencyChoices,
      });
      const saved = await patchEmployeeLanguageDetails(employee.id, payload);
      if (languageCustomMasters.definitions.length > 0) {
        await languageCustomMasters.save([""]);
      }
      const nextLanguages = languageDetailsToEmployeeRows(saved);
      setLanguages(nextLanguages);
      setSavedLanguages(nextLanguages);
      setLangEdit(false);
      dispatch(updateAdminEmployee({ ...employee, languages: nextLanguages }));
      dispatch(addNotification({ type: "success", message: "Language details updated." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save language details.";
      setLanguageError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setLanguageSaving(false);
    }
  };

  const saveMedicalDetails = async () => {
    if (!employee.id) return;
    const validationMessage = validateEmergencyMedicalDetails(emergency);
    if (validationMessage) {
      setMedicalError(validationMessage);
      dispatch(addNotification({ type: "warning", message: validationMessage }));
      return;
    }

    setMedicalSaving(true);
    setMedicalError(null);
    try {
      const saved = await patchEmployeeMedicalDetails(
        employee.id,
        employeeMedicalDetailsToPayload(emergency)
      );
      if (medicalCustomMasters.definitions.length > 0) {
        await medicalCustomMasters.save([""]);
      }
      const medicalPatch = medicalDetailsToEmployeePatch(saved);
      const nextEmergency = {
        ec: medicalPatch.emergencyContact,
        med: medicalPatch.medicalInfo,
      };
      setEmergency(nextEmergency);
      setSavedEmergency(nextEmergency);
      setEmEdit(false);
      dispatch(updateAdminEmployee({ ...employee, ...medicalPatch }));
      dispatch(addNotification({ type: "success", message: "Emergency and medical information updated." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save emergency and medical information.";
      setMedicalError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setMedicalSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flat-card bg-card text-card-foreground p-8 relative overflow-hidden border border-border">
        <div className="absolute right-0 top-0 w-1/3 h-full bg-gradient-to-l from-primary/10 to-transparent pointer-events-none" />
        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 relative z-10">
          <div className="relative group">
<div
  className="relative w-24 h-24 rounded-[20px] overflow-hidden flex items-center justify-center bg-[#2b1555] text-white shadow-elevated ring-1 ring-primary/20"
>
  <span className="text-3xl font-black">
    {employee.initials || personal.name?.split(" ").map((n) => n[0]).join("").slice(0, 2)}
  </span>

  {displayAvatar && !avatarLoadFailed ? (
    <img
      src={displayAvatar}
      alt={employee.name}
      onLoad={() => setAvatarLoaded(true)}
      onError={() => {
        setAvatarLoadFailed(true);
        setAvatarLoaded(false);
      }}
      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
        avatarLoaded ? "opacity-100" : "opacity-0"
      }`}
    />
  ) : null}
</div>
          </div>
          <div className="flex-1 text-center md:text-left space-y-4">
            <div>
              <h2 className="text-3xl font-black tracking-tight">{personal.name}</h2>
              <p className="text-muted-foreground text-base font-bold mt-1 tracking-wide">{employee.designation}</p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mt-3">
                <span
                  className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${statusStyle[employee.status] ?? "bg-secondary text-muted-foreground"
                    }`}
                >
                  {employee.status}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10 pt-8 border-t border-border relative z-10">
          {[
            { icon: Mail, value: employee.email, label: "Email Address" },
            { icon: Phone, value: employee.phone, label: "Phone Number" },
            { icon: Phone, value: employee.alternateMobile, label: "Alternate Mobile" },
            { icon: MapPin, value: employee.location, label: "Current Location" },
          ].map((contact) => (
            <div
              key={contact.label}
              className="flex items-center gap-4 bg-secondary p-4 rounded-2xl border border-border"
            >
              <div className="w-10 h-10 rounded-xl bg-background flex items-center justify-center border border-border">
                <contact.icon className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{contact.label}</p>
                <p className="text-sm font-bold truncate">{contact.value || "—"}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <EditableSectionCard
        title="Personal Information"
        icon={User}
        sectionId="profile-personal"
        canEmployeeEdit={isEditable("profile-personal")}
        profileLocked={employee.profileLocked || isFinalSubmitted}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "profile-personal", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={personalEdit}
        onEdit={() => {
          setPersonalErrors({});
          setPersonalEdit(true);
        }}
        onCancel={() => {
          setPersonal(employeeWithApiPersonalDetails);
          setPersonalErrors({});
          setPersonalEdit(false);
        }}
        onSave={savePersonalDetails}
      >
        {personalLoading ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Loading saved personal details...
          </div>
        ) : null}
        {personalError ? (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {personalError}
          </div>
        ) : null}
        {personalSaving ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Saving personal details...
          </div>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ProfileInfoField
            label="First Name"
            value={personal.firstName || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, firstName: v }))}
          />
          <ProfileInfoField
            label="Middle Name"
            value={personal.middleName || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, middleName: v }))}
          />
          <ProfileInfoField
            label="Last Name"
            value={personal.lastName || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, lastName: v }))}
          />
          <ProfileInfoField
            label="Father's Name"
            value={personal.fathersName || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, fathersName: v }))}
          />
          <ProfileInfoField
            label="Spouse's Name"
            value={personal.spouseName || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, spouseName: v }))}
          />
          <ProfileInfoField
            label="Date of Birth"
            value={personal.dateOfBirth}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, dateOfBirth: v }))}
            type="date"
          />
          <ProfileInfoField
            label="Actual DOB"
            value={personal.actualDob || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, actualDob: v }))}
            type="date"
          />
          <ProfileInfoField
            label="Place of Birth"
            value={personal.placeOfBirth || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, placeOfBirth: v }))}
          />
          <ProfileInfoField
            label="Gender"
            value={personal.gender}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            placeholder="Select Gender"
            onChange={(v) => setPersonal((p) => ({ ...p, gender: v }))}
            options={labelSelectOptions(genderOptions)}
          />
          <ProfileInfoField
            label="Marital Status"
            value={personal.maritalStatus}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            placeholder="Select Marital Status"
            onChange={(v) => setPersonal((p) => ({ ...p, maritalStatus: v }))}
            options={labelSelectOptions(maritalStatusOptions)}
          />
          <ProfileInfoField
            label="Blood Group"
            value={personal.bloodGroup}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            placeholder="Select Blood Group"
            onChange={(v) => setPersonal((p) => ({ ...p, bloodGroup: v }))}
            options={labelSelectOptions(bloodGroupOptions)}
          />
          <ProfileInfoField
            label="Nationality"
            value={personal.nationality}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            placeholder="Select Nationality"
            onChange={(v) => setPersonal((p) => ({ ...p, nationality: v }))}
            options={labelSelectOptions(nationalityOptions)}
          />
          <ProfileInfoField
            label="Religion"
            value={personal.religion || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            placeholder="Select Religion"
            onChange={(v) => setPersonal((p) => ({ ...p, religion: v }))}
            options={labelSelectOptions(religionOptions)}
          />
          <ProfileInfoField
            label="Caste"
            value={personal.caste || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            placeholder="Select Caste"
            onChange={(v) => setPersonal((p) => ({ ...p, caste: v }))}
            options={labelSelectOptions(casteOptions)}
          />
          <ProfileInfoField
            label="Caste Category"
            value={personal.casteCategory || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            placeholder="Select Caste Category"
            onChange={(v) => setPersonal((p) => ({ ...p, casteCategory: v }))}
            options={labelSelectOptions(casteCategoryOptions)}
          />
          <ProfileInfoField
            label="Identification Mark"
            value={personal.identificationMark || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, identificationMark: v }))}
          />
          <ProfileInfoField
            label="Physically Challenged"
            value={personal.isPhysicallyChallenged ? "Yes" : "No"}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            type="select"
            options={YES_NO_OPTIONS}
            placeholder="Select Physically Challenged"
            onChange={(v) =>
              setPersonal((p) => ({ ...p, isPhysicallyChallenged: v === "Yes" }))
            }
          />
          <ProfileInfoField
            label="International Employee"
            value={personal.isInternationalEmployee ? "Yes" : "No"}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            type="select"
            options={YES_NO_OPTIONS}
            placeholder="Select International Employee"
            onChange={(v) =>
              setPersonal((p) => ({ ...p, isInternationalEmployee: v === "Yes" }))
            }
          />
          <ProfileInfoField
            label="Joining Date"
            value={personal.joiningDate}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setPersonal((p) => ({ ...p, joiningDate: v }))}
            type="date"
          />
          <ProfileInfoField
            label="Alternate Mobile No"
            value={personal.alternateMobile || employee.alternateMobile || ""}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            type="tel"
            onChange={(v) => setPersonal((p) => ({ ...p, alternateMobile: v }))}
          />
          <div className="md:col-span-2">
            <UploadField
              label="Passport Size Photo"
              fileName={personal.passportSizePhotoFileName}
              dataUrl={personal.passportSizePhotoDataUrl || personal.passportSizePhotoUrl}
              editing={personalEdit && !isFinalSubmitted}
              accept={PASSPORT_PHOTO_ACCEPT}
              onFileChange={(fileName, dataUrl, file) => {
                if (file) {
                  const photoError = validatePassportPhotoFile(file);
                  if (photoError) {
                    setPersonalErrors((prev) => ({ ...prev, passportSizePhoto: photoError }));
                    return;
                  }
                }
                setPersonalErrors((prev) => ({ ...prev, passportSizePhoto: "" }));
                setPersonal((p) => ({
                  ...p,
                  passportSizePhotoFileName: fileName,
                  passportSizePhotoDataUrl: dataUrl,
                }));
              }}
              onRemove={() => {
                setPersonalErrors((prev) => ({ ...prev, passportSizePhoto: "" }));
                setPersonal((p) => ({
                  ...p,
                  passportSizePhotoFileName: "",
                  passportSizePhotoDataUrl: "",
                  passportSizePhotoUrl: "",
                  avatar: undefined,
                }));
              }}
            />
            {personalErrors.passportSizePhoto ? (
              <p className="text-xs text-destructive mt-1">{personalErrors.passportSizePhoto}</p>
            ) : null}
            {personalEdit && !isFinalSubmitted ? (
              <p className="text-[11px] text-muted-foreground mt-1">
                Allowed formats: JPG, JPEG, PNG. Maximum file size: 5 MB.
              </p>
            ) : null}
          </div>
          <CustomMasterFieldsBlock
            custom={personalCustomMasters}
            Field={ProfileInfoField}
            editing={personalEdit}
            readOnly={isFinalSubmitted}
            subsection="general"
          />
        </div>
      </EditableSectionCard>

      <EditableSectionCard
        title="Address Details"
        icon={MapPin}
        sectionId="profile-address"
        canEmployeeEdit={isEditable("profile-address")}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "profile-address", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={addressEdit}
        onEdit={() => setAddressEdit(true)}
        onCancel={() => {
          const currentAddress = employeeWithApiAddressDetails.currentAddress as EmployeeProfileAddress | undefined;
          const same = employeeWithApiAddressDetails.currentAddress?.isSameAsPermanent ?? false;
          setAddr({
            current: currentAddress,
            permanent: normalizePermanentAddress(
              currentAddress,
              employeeWithApiAddressDetails.permanentAddress as EmployeeProfileAddress | undefined,
              same
            ),
            same,
          });
          setAddressEdit(false);
        }}
        onSave={saveAddressDetails}
      >
        {addressLoading ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Loading saved address details...
          </div>
        ) : null}
        {addressError ? (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {addressError}
          </div>
        ) : null}
        {addressSaving ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Saving address details...
          </div>
        ) : null}
        <div className="space-y-8">
          <div>
            <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">
              Current Address
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  ["addressLine1", "Address Line 1"],
                  ["addressLine2", "Address Line 2"],
                  ["landmark", "Landmark"],
                  ["city", "City"],
                  ["state", "State"],
                  ["country", "Country"],
                  ["pincode", "Pincode"],
                  ["startDate", "Start Date"],
                  ["toDate", "To Date"],
                ] as const
              ).map(([key, label]) => {
                const options =
                  key === "city"
                    ? addressChoiceOptions(filteredCityChoices(addr.current, addressChoices.cities, addressChoices.states))
                    : key === "state"
                      ? addressChoiceOptions(filteredStateChoices(addr.current, addressChoices.states, addressChoices.countries))
                      : key === "country"
                        ? addressChoiceOptions(addressChoices.countries)
                        : undefined;

                return (
                  <ProfileInfoField
                    key={key}
                    label={label}
                    value={(addr.current?.[key] as string) || ""}
                    editing={addressEdit}
                    readOnly={isFinalSubmitted}
                    type={key.includes("Date") ? "date" : "text"}
                    options={options}
                    onChange={(v) =>
                      setAddr((a) => {
                        const current = updateAddressField(a.current, key, v, addressChoices);
                        return {
                          ...a,
                          current,
                          permanent: a.same ? copyCurrentToPermanent(current, a.permanent) : a.permanent,
                        };
                      })
                    }
                  />
                );
              })}
              {addressCustomMasters.definitions.length > 0 ? (
                <CustomMasterFieldsBlock
                  custom={addressCustomMasters}
                  Field={ProfileInfoField}
                  editing={addressEdit}
                  readOnly={isFinalSubmitted}
                  subsection="current-address"
                />
              ) : null}
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={addr.same}
                  disabled={!addressEdit}
                  onChange={() =>
                    setAddr((a) => {
                      const nextSame = !a.same;
                      return {
                        ...a,
                        same: nextSame,
                        permanent: nextSame
                          ? copyCurrentToPermanent(a.current, a.permanent)
                          : normalizePermanentAddress(a.current, a.permanent, false),
                      };
                    })
                  }
                />
                Same as permanent address
              </label>
            </div>
          </div>
          <div className="pt-6 border-t border-border">
            <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">
              Permanent Address
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  ["addressLine1", "Address Line 1"],
                  ["addressLine2", "Address Line 2"],
                  ["landmark", "Landmark"],
                  ["city", "City"],
                  ["state", "State"],
                  ["country", "Country"],
                  ["pincode", "Pincode"],
                  ["startDate", "Start Date"],
                  ["toDate", "To Date"],
                ] as const
              ).map(([key, label]) => {
                const options =
                  key === "city"
                    ? addressChoiceOptions(filteredCityChoices(addr.permanent, addressChoices.cities, addressChoices.states))
                    : key === "state"
                      ? addressChoiceOptions(filteredStateChoices(addr.permanent, addressChoices.states, addressChoices.countries))
                      : key === "country"
                        ? addressChoiceOptions(addressChoices.countries)
                        : undefined;

                return (
                  <ProfileInfoField
                    key={`p-${key}`}
                    label={label}
                    value={(addr.permanent?.[key] as string) || ""}
                    editing={addressEdit && !addr.same}
                    readOnly={isFinalSubmitted}
                    type={key.includes("Date") ? "date" : "text"}
                    options={options}
                    onChange={(v) =>
                      setAddr((a) => ({
                        ...a,
                        permanent: updateAddressField(a.permanent, key, v, addressChoices),
                      }))
                    }
                  />
                );
              })}
              <CustomMasterFieldsBlock
                custom={addressCustomMasters}
                Field={ProfileInfoField}
                editing={addressEdit && !addr.same}
                readOnly={isFinalSubmitted}
                subsection="permanent-address"
              />
            </div>
          </div>
          {addressCustomMasters.definitions.some(
            (d) => (d.subsection || "general") === "general",
          ) ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 pt-4 border-t border-border">
              <CustomMasterFieldsBlock
                custom={addressCustomMasters}
                Field={ProfileInfoField}
                editing={addressEdit}
                readOnly={isFinalSubmitted}
                subsection="general"
              />
            </div>
          ) : null}
        </div>
      </EditableSectionCard>

      <EditableSectionCard
        title="Work Details"
        icon={Briefcase}
        sectionId="profile-work"
        canEmployeeEdit={isEditable("profile-work")}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "profile-work", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={workEdit}
        onEdit={() => setWorkEdit(true)}
        onCancel={() => {
          setWork(employeeWithApiWorkDetails);
          setWorkEdit(false);
        }}
        onSave={saveWorkDetails}
        headerExtra={null}
      >
        {workLoading ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Loading saved work details...
          </div>
        ) : null}
        {workError ? (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {workError}
          </div>
        ) : null}
        {workSaving ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Saving work details...
          </div>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ProfileInfoField label="Employee ID" value={employee.employeeId} editing={false} />
          <ProfileInfoField
            label="Employee Category"
            value={work.employeeCategory || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, employeeCategory: v }))}
            options={labelSelectOptions(employeeCategoryOptions)}
          />
          <ProfileInfoField
            label="Department"
            value={work.department}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, department: v }))}
            options={labelSelectOptions(departmentOptions)}
          />
          <TeamSelectField
            value={work.team}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            loading={teamsLoading}
            options={teamOptions}
            onChange={(v) => setWork((w) => ({ ...w, team: v }))}
          />
          <ProfileInfoField
            label="Designation"
            value={work.designation}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, designation: v }))}
            options={labelSelectOptions(designationOptions)}
          />
          <ProfileInfoField
            label="Shift"
            value={work.shift || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, shift: v }))}
            options={labelSelectOptions(shiftOptions)}
          />
          <ProfileInfoField
            label="Work Location"
            value={work.location}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, location: v }))}
            options={labelSelectOptions(workLocationOptions)}
          />
          <ProfileInfoField label="Employment Type" value={work.employeeType || ""} editing={workEdit} readOnly={isFinalSubmitted} onChange={(v) => setWork((w) => ({ ...w, employeeType: v }))} options={labelSelectOptions(employeeTypeOptions)} />
          <ProfileInfoField label="Leave Policy" value={workDetails?.leave_policy || "—"} editing={false} />
          <ProfileInfoField
            label="Confirmation Date"
            value={work.confirmationDate || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, confirmationDate: v }))}
            type="date"
          />
          <ProfileInfoField
            label="Building"
            value={work.building || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, building: v }))}
            options={buildingOptions}
          />
          <ProfileInfoField
            label="Floor"
            value={work.floor || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, floor: v }))}
            options={floorOptions}
          />
          <ProfileInfoField
            label="Grade"
            value={work.grade || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, grade: v }))}
            options={gradeOptions}
          />
          <ProfileInfoField
            label="Cost Center"
            value={work.costCenter || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, costCenter: v }))}
            options={costCenterOptions}
          />
          <ProfileInfoField
            label="Division"
            value={work.division || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, division: v }))}
            options={divisionOptions}
          />
          <EmployeeSearchField
            label="On-site Director"
            value={work.onSiteDirector || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v, employeeId) => setWork((w) => ({ ...w, onSiteDirector: v, onSiteDirectorId: employeeId }))}
            placeholder="Search employee"
          />
          <ProfileInfoField
            label="Batch"
            value={work.batch || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, batch: v }))}
            options={batchOptions}
          />
          <ProfileInfoField
            label="Probation Period"
            value={work.probationPeriod || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, probationPeriod: v }))}
            type="number"
            min="0"
          />
          <ProfileInfoField
            label="Notice Period"
            value={work.noticePeriod || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, noticePeriod: v, noticePeriodDays: v }))}
            type="number"
            min="0"
          />
          <EmployeeSearchField
            label="Referred By"
            value={work.referredBy || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v, employeeId) => setWork((w) => ({ ...w, referredBy: v, referredById: employeeId }))}
            placeholder="Search employee"
          />
          <EmployeeSearchField
            label="Reporting To"
            value={work.reportingTo || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v, employeeId) => setWork((w) => ({ ...w, reportingTo: v, reportingToId: employeeId }))}
            placeholder="Search employee"
          />
          <EmployeeSearchField
            label="Functional Manager"
            value={work.functionalManager || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v, employeeId) => setWork((w) => ({ ...w, functionalManager: v, functionalManagerId: employeeId }))}
            placeholder="Search employee"
          />
          <EmployeeSearchField
            label="HR Partner"
            value={work.hrPartner || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v, employeeId) => setWork((w) => ({ ...w, hrPartner: v, hrPartnerId: employeeId }))}
            placeholder="Search employee"
          />
          <ProfileInfoField
            label="Client"
            value={work.client || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, client: v }))}
            options={clientOptions}
          />
          <ProfileInfoField
            label="Head Count"
            value={work.headCount || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, headCount: v }))}
            type="number"
            min="0"
          />
          <ProfileInfoField
            label="Increment Due Month"
            value={work.incrementDueMonth || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, incrementDueMonth: v }))}
          />
          <ProfileInfoField
            label="Support to Client List"
            value={work.supportToClientList || ""}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setWork((w) => ({ ...w, supportToClientList: v }))}
            options={supportToClientListOptions}
          />
          <CustomMasterFieldsBlock
            custom={workCustomMasters}
            Field={ProfileInfoField}
            editing={workEdit}
            readOnly={isFinalSubmitted}
            subsection="general"
          />
        </div>
      </EditableSectionCard>

      <EditableSectionCard
        title="Language Details"
        icon={Languages}
        sectionId="profile-languages"
        requestStatus={employee.editRequestStatus}
        isEditing={langEdit}
        onEdit={() => {
          if (!savedLanguages.length) {
            addLanguageRow();
            return;
          }
          setLangEdit(true);
        }}
        onCancel={() => {
          setLanguages(savedLanguages);
          setLangEdit(false);
        }}
        onSave={saveLanguageDetails}
        headerExtra={null}
      >
        {languageLoading ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Loading saved language details...
          </div>
        ) : null}
        {languageError ? (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {languageError}
          </div>
        ) : null}
        {languageSaving ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Saving language details...
          </div>
        ) : null}
        {!languages.length && !langEdit ? (
          <EmptyStateCard
            icon={Languages}
            title="No languages recorded"
            description="Click Edit to add or update language proficiency."
          />
        ) : (
          <div className="space-y-4">
            {languages.map((row, idx) => (
              <div key={idx} className="rounded-xl border border-border bg-background p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ProfileInfoField
                    label="Language Name"
                    value={row.language}
                    editing={langEdit}
                    readOnly={isFinalSubmitted}
                    onChange={(v) =>
                      setLanguages((rows) =>
                        rows.map((r, i) => {
                          if (i !== idx) return r;
                          const match = languageChoices.find((choice) => choice.label === v);
                          return { ...r, language: v, languageId: match?.id ?? null };
                        }),
                      )
                    }
                    options={languageSelectOptions}
                  />
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">
                      Proficiency Level
                    </span>
                    {langEdit ? (
                      <select
                        value={row.proficiency}
                        disabled={isFinalSubmitted || !langEdit}
                        onChange={(e) =>
                          setLanguages((rows) =>
                            rows.map((r, i) => {
                              if (i !== idx) return r;
                              const label = e.target.value;
                              const match = languageProficiencyChoices.find((choice) => choice.label === label);
                              return {
                                ...r,
                                proficiency: label,
                                proficiencyLevelId: match?.id ?? null,
                              };
                            }),
                          )
                        }
                        className="w-full rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm font-medium"
                      >
                        <option value="">Select Proficiency</option>
                        {proficiencySelectOptions.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm font-semibold">
                        {row.proficiency || "—"}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-6">
                  {(
                    [
                      ["canRead", "Read"],
                      ["canWrite", "Write"],
                      ["canSpeak", "Speak"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row[key]}
                        disabled={isFinalSubmitted || !langEdit}
                        onChange={() =>
                          setLanguages((rows) =>
                            rows.map((r, i) => (i === idx ? { ...r, [key]: !r[key] } : r))
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {languageCustomMasters.definitions.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 pt-4 border-t border-border">
            <CustomMasterFieldsBlock
              custom={languageCustomMasters}
              Field={ProfileInfoField}
              editing={langEdit}
              readOnly={isFinalSubmitted}
              subsection="general"
            />
          </div>
        ) : null}
      </EditableSectionCard>

      <EditableSectionCard
        title="Emergency & Medical Information"
        icon={Heart}
        sectionId="profile-medical"
        canEmployeeEdit={isEditable("profile-medical")}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "profile-medical", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={emEdit}
        onEdit={() => setEmEdit(true)}
        onCancel={() => {
          setEmergency(savedEmergency);
          setEmEdit(false);
        }}
        headerExtra={null}
        onSave={saveMedicalDetails}
      >
        {medicalLoading ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Loading saved emergency and medical information...
          </div>
        ) : null}
        {/* Top-level medicalError banner removed — inline errors appear on the field */}
        {medicalSaving ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Saving emergency and medical information...
          </div>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ProfileInfoField
            label="Emergency Contact Name"
            value={emergency.ec?.name || ""}
            editing={emEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) => setEmergency((e) => ({ ...e, ec: { ...e.ec, name: v, relationship: e.ec?.relationship || "", phone: e.ec?.phone || "" } }))}
          />
          <ProfileInfoField
            label="Emergency Contact #"
            value={emergency.ec?.phone || ""}
            editing={emEdit}
            readOnly={isFinalSubmitted}
            onChange={(v) =>
              setEmergency((e) => ({
                ...e,
                ec: {
                  name: e.ec?.name || "",
                  relationship: e.ec?.relationship || "",
                  phone: v,
                  alternatePhone: e.ec?.alternatePhone,
                },
              }))
            }
          />
          <ProfileInfoField
            label="Relationship"
            value={emergency.ec?.relationship || ""}
            editing={emEdit}
            readOnly={isFinalSubmitted}
            options={labelSelectOptions(relationOptions)}
            onChange={(v) =>
              setEmergency((e) => ({
                ...e,
                ec: { name: e.ec?.name || "", phone: e.ec?.phone || "", relationship: v },
              }))
            }
          />
          <CustomMasterFieldsBlock
            custom={medicalCustomMasters}
            Field={ProfileInfoField}
            editing={emEdit}
            readOnly={isFinalSubmitted}
            subsection="emergency-contact"
          />

          {/* Disease Details Checkbox & Textarea */}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-3 mb-3">
              <input
                type="checkbox"
                checked={!!emergency.med?.hasDisease}
                disabled={!emEdit}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEmergency((prev) => ({
                    ...prev,
                    med: {
                      ...prev.med,
                      hasDisease: checked,
                      ...(checked ? {} : { diseaseDetails: "" }),
                    },
                  }));
                }}
              />
              <span className="text-sm font-semibold text-foreground">Has Any Disease?</span>
            </label>
            {emergency.med?.hasDisease ? (
              <ProfileInfoField
                label="Disease Details"
                value={emergency.med?.diseaseDetails || ""}
                editing={emEdit && !!emergency.med?.hasDisease}
                readOnly={isFinalSubmitted}
                type="textarea"
                placeholder="Enter disease name, description, medication, since when, etc."
                onChange={(v) => setEmergency((e) => ({ ...e, med: { ...e.med, diseaseDetails: v } }))}
              />
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-3">
              <CustomMasterFieldsBlock
                custom={medicalCustomMasters}
                Field={ProfileInfoField}
                editing={emEdit}
                readOnly={isFinalSubmitted}
                subsection="has-any-disease"
              />
            </div>
          </div>

          {/* Surgery Details Checkbox & Textarea */}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-3 mb-3">
              <input
                type="checkbox"
                checked={!!emergency.med?.hasSurgery}
                disabled={!emEdit}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEmergency((prev) => ({
                    ...prev,
                    med: {
                      ...prev.med,
                      hasSurgery: checked,
                      ...(checked ? {} : { surgeryDetails: "" }),
                    },
                  }));
                }}
              />
              <span className="text-sm font-semibold text-foreground">Any Surgery or Operation Done?</span>
            </label>
            {emergency.med?.hasSurgery ? (
              <ProfileInfoField
                label="Surgery / Operation Details"
                value={emergency.med?.surgeryDetails || ""}
                editing={emEdit && !!emergency.med?.hasSurgery}
                readOnly={isFinalSubmitted}
                type="textarea"
                placeholder="Enter surgery name, hospital, date, recovery status, etc."
                onChange={(v) => setEmergency((e) => ({ ...e, med: { ...e.med, surgeryDetails: v } }))}
              />
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-3">
              <CustomMasterFieldsBlock
                custom={medicalCustomMasters}
                Field={ProfileInfoField}
                editing={emEdit}
                readOnly={isFinalSubmitted}
                subsection="surgery-or-operation"
              />
            </div>
          </div>

          {/* Allergy Details Checkbox & Textarea */}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-3 mb-3">
              <input
                type="checkbox"
                checked={!!emergency.med?.hasAllergies}
                disabled={!emEdit}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEmergency((prev) => ({
                    ...prev,
                    med: {
                      ...prev.med,
                      hasAllergies: checked,
                      ...(checked ? {} : { allergyDetails: "" }),
                    },
                  }));
                }}
              />
              <span className="text-sm font-semibold text-foreground">Any Allergies?</span>
            </label>
            {emergency.med?.hasAllergies ? (
              <ProfileInfoField
                label="Allergy Details"
                value={emergency.med?.allergyDetails || ""}
                editing={emEdit && !!emergency.med?.hasAllergies}
                readOnly={isFinalSubmitted}
                type="textarea"
                placeholder="Enter allergy type and description."
                onChange={(v) => setEmergency((e) => ({ ...e, med: { ...e.med, allergyDetails: v } }))}
              />
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-3">
              <CustomMasterFieldsBlock
                custom={medicalCustomMasters}
                Field={ProfileInfoField}
                editing={emEdit}
                readOnly={isFinalSubmitted}
                subsection="any-allergies"
              />
            </div>
          </div>
        </div>
      </EditableSectionCard>


    </div>
  );
}
