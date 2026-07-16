import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MapPin, User, Briefcase, Heart, Languages, Plus, Trash2,
} from "lucide-react";
import { useDispatch } from "react-redux";
import { Employee } from "../mockData";
import {
  EditableSectionCard,
  ProfileInfoField,
  UploadField,
  EmptyStateCard,
} from "../employee-details";
import { PASSPORT_PHOTO_ACCEPT, validatePassportPhotoFile } from "@/app/utils/documentUpload";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";
import {
  EmployeePersonalDetailsApi,
  employeeToPersonalDetailsPayload,
  getMyPersonalDetails,
  patchMyPersonalDetails,
  personalDetailsToEmployee,
  postMyPersonalDetails,
  removeMyProfilePicture,
} from "../../../api/employeePersonalDetails";
import {
  EmployeeEmploymentDetailsApi,
  employmentDetailsToEmployee,
  getMyEmploymentDetails,
} from "../../../api/employeeEmploymentDetails";
import {
  AddressChoiceApi,
  AddressDetailsResponse,
  EmployeeProfileAddress,
  addressDetailsToEmployeePatch,
  employeeAddressToSubmitRow,
  getAddressCityChoices,
  getAddressStateChoices,
  getMyAddressDetails,
  loadAddressChoiceBundle,
  mergeAddressChoices,
  patchMyAddressDetails,
  postMyAddressDetails,
} from "../../../api/employeeAddressDetails";
import {
  EmployeeLanguageRow,
  LanguageMasterOption,
  LanguageProficiencyMasterOption,
  employeeLanguageRowsToPayload,
  getLanguageChoices,
  getLanguageProficiencyChoices,
  getMyLanguageDetails,
  languageDetailsToEmployeeRows,
  patchMyLanguageDetails,
  postMyLanguageDetails,
  syncLanguageRowMasterIds,
  validateLanguageRowsForSubmit,
} from "../../../api/employeeLanguageDetails";
import {
  employeeMedicalDetailsToPayload,
  getMyMedicalDetails,
  hasMedicalDetails,
  medicalDetailsToEmployeePatch,
  patchMyMedicalDetails,
  postMyMedicalDetails,
} from "../../../api/employeeMedicalDetails";
import { useMasterList } from "../../../modules/masters/hooks";
import type { MasterRecord } from "../../../modules/masters/types";
import { addNotification } from "../../../../store/slices/notificationSlice";
import { updateAdminEmployee } from "../../../../store/slices/adminSlice";
import type { AppDispatch } from "../../../../store";
import {
  getAddressFieldErrors,
  getLanguageRequestErrors,
  getMedicalFieldErrors,
  getProfileFieldErrors,
} from "../../../modules/ess/requestValidation";

interface Props {
  employee: Employee;
  /** Changes when parent profile query refetches (e.g. after admin approval). */
  profileRefreshKey?: number;
  onProfilePictureRemoved?: () => void | Promise<void>;
}

type LangRow = EmployeeLanguageRow;

const YES_NO_OPTIONS = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

const ESS_EDITABLE_PROFILE_SECTIONS = new Set([
  "profile-personal",
  "profile-address",
  "profile-languages",
  "profile-medical",
]);

function addressHasContent(address?: EmployeeProfileAddress | null) {
  if (!address) return false;
  return Object.entries(address).some(([key, value]) => {
    if (["apiId", "isSameAsPermanent", "countryId", "stateId", "cityId"].includes(key)) {
      return false;
    }
    return typeof value === "string" ? value.trim().length > 0 : Boolean(value);
  });
}

function employeeHasAddressDraft(employee: Employee) {
  return addressHasContent(employee.currentAddress) || addressHasContent(employee.permanentAddress);
}

const ADDRESS_DETAIL_FIELDS = [
  "addressLine1",
  "addressLine2",
  "landmark",
  "country",
  "state",
  "city",
  "pincode",
  "startDate",
  "toDate",
] as const;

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
  countries: AddressChoiceApi[],
) {
  const countryId = address?.countryId ?? findAddressChoiceByLabel(countries, address?.country || "")?.id;
  if (!countryId) return states;
  return states.filter((choice) => choice.country_id === countryId);
}

function filteredCityChoices(
  address: EmployeeProfileAddress | undefined,
  cities: AddressChoiceApi[],
  states: AddressChoiceApi[],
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
  },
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

function cloneAddressRow(
  source?: EmployeeProfileAddress,
  keep?: EmployeeProfileAddress,
): EmployeeProfileAddress | undefined {
  if (!source) return undefined;
  return {
    ...(keep || {}),
    ...source,
    apiId: keep?.apiId ?? source.apiId,
    countryId: source.countryId ?? keep?.countryId ?? null,
    stateId: source.stateId ?? keep?.stateId ?? null,
    cityId: source.cityId ?? keep?.cityId ?? null,
    isSameAsPermanent: source.isSameAsPermanent ?? keep?.isSameAsPermanent ?? false,
  };
}

const PERSONAL_DRAFT_FIELDS = [
  "firstName",
  "middleName",
  "lastName",
  "fathersName",
  "spouseName",
  "dateOfBirth",
  "actualDob",
  "placeOfBirth",
  "gender",
  "maritalStatus",
  "bloodGroup",
  "nationality",
  "religion",
  "caste",
  "casteCategory",
  "identificationMark",
  "isPhysicallyChallenged",
  "isInternationalEmployee",
  "joiningDate",
  "alternateMobile",
  "passportSizePhotoFileName",
  "passportSizePhotoDataUrl",
  "passportSizePhotoUrl",
] as const;

function buildPersonalDraftPatch(source: Employee): Partial<Employee> {
  const patch: Partial<Employee> = {};
  PERSONAL_DRAFT_FIELDS.forEach((key) => {
    const value = source[key as keyof Employee];
    if (typeof value === "boolean") {
      (patch as Record<string, unknown>)[key] = value;
      return;
    }
    if (value !== undefined && value !== null && value !== "") {
      (patch as Record<string, unknown>)[key] = value;
    }
  });
  return patch;
}

function employeeHasPersonalDraft(employee: Employee) {
  return PERSONAL_DRAFT_FIELDS.some((key) => {
    const value = employee[key as keyof Employee];
    return typeof value === "string" ? value.trim().length > 0 : value !== undefined && value !== null;
  });
}

function masterLabel(record: MasterRecord) {
  return String(record.label ?? record.name ?? record.title ?? record.code ?? record.id);
}

function masterOptions(records: MasterRecord[]) {
  return records.map((record) => {
    const label = masterLabel(record);
    return { value: label, label };
  });
}

function toNumericId(value: string | number | null | undefined) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return undefined;
}

function resolveMasterId(
  label: string,
  records: MasterRecord[],
  currentId: number | null | undefined
) {
  if (!label) return null;
  // If user provided a numeric id string, accept it directly
  if (/^\d+$/.test(label)) return Number(label);
  const selected = records.find((record) => masterLabel(record) === label);
  return toNumericId(selected?.id) ?? currentId ?? undefined;
}

export function EssEmployeeProfile({ employee, profileRefreshKey = 0, onProfilePictureRemoved }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const formContext = useEmployeeFormContext();
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const masterQuery = useMemo(() => ({ is_active: "true" as const, page: 1 }), []);

  const genderRecords = useMasterList("Gender", masterQuery).data?.results ?? [];
  const maritalStatusRecords = useMasterList("MaritalStatus", masterQuery).data?.results ?? [];
  const bloodGroupRecords = useMasterList("BloodGroup", masterQuery).data?.results ?? [];
  const nationalityRecords = useMasterList("Nationality", masterQuery).data?.results ?? [];
  const religionRecords = useMasterList("Religion", masterQuery).data?.results ?? [];
  const casteRecords = useMasterList("Caste", masterQuery).data?.results ?? [];
  const casteCategoryRecords = useMasterList("CasteCategory", masterQuery).data?.results ?? [];
  const relationRecords = useMasterList("Relation", masterQuery).data?.results ?? [];

  const [personalEdit, setPersonalEdit] = useState(false);
  const [personal, setPersonal] = useState(employee);
  const [personalDetails, setPersonalDetails] = useState<EmployeePersonalDetailsApi | null>(null);
  const [personalLoading, setPersonalLoading] = useState(false);
  const [personalSaving, setPersonalSaving] = useState(false);
  const [profilePictureRemoving, setProfilePictureRemoving] = useState(false);
  const [personalError, setPersonalError] = useState<string | null>(null);
  const [personalErrors, setPersonalErrors] = useState<Record<string, string>>({});
  const [addressErrors, setAddressErrors] = useState<{ current?: Record<string, string>; permanent?: Record<string, string> }>({});
  const [languageErrors, setLanguageErrors] = useState<Record<number, Record<string, string>>>({});
  const [medicalErrors, setMedicalErrors] = useState<Record<string, string>>({});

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

  const [work, setWork] = useState(employee);
  const [workDetails, setWorkDetails] = useState<EmployeeEmploymentDetailsApi | null>(null);
  const [workLoading, setWorkLoading] = useState(false);
  const [workError, setWorkError] = useState<string | null>(null);

  const [langEdit, setLangEdit] = useState(false);
  const [languages, setLanguages] = useState<LangRow[]>(employee.languages || []);
  const [savedLanguages, setSavedLanguages] = useState<LangRow[]>(employee.languages || []);
  const [languageDetailsLoaded, setLanguageDetailsLoaded] = useState(false);
  const [hasExistingLanguageDetails, setHasExistingLanguageDetails] = useState(false);
  const [languageChoices, setLanguageChoices] = useState<LanguageMasterOption[]>([]);
  const [languageProficiencyChoices, setLanguageProficiencyChoices] = useState<LanguageProficiencyMasterOption[]>([]);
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
  const [hasExistingMedicalDetails, setHasExistingMedicalDetails] = useState(false);
  const [medicalLoading, setMedicalLoading] = useState(false);
  const [medicalSaving, setMedicalSaving] = useState(false);
  const [medicalError, setMedicalError] = useState<string | null>(null);

  const languageSelectOptions = useMemo(
    () => languageChoices.map((choice) => ({ value: choice.label, label: choice.label })),
    [languageChoices]
  );

  const languageProficiencySelectOptions = useMemo(
    () => languageProficiencyChoices.map((choice) => ({ value: choice.label, label: choice.label })),
    [languageProficiencyChoices]
  );

  const employeeWithApiPersonalDetails = useMemo(() => {
    const fromApi = personalDetails ? personalDetailsToEmployee(employee, personalDetails) : employee;
    if (draftOnly && employeeHasPersonalDraft(employee)) {
      return { ...fromApi, ...employee };
    }
    return fromApi;
  }, [employee, personalDetails, draftOnly]);

  const employeeWithApiAddressDetails = useMemo(() => {
    const fromApi = addressDetails
      ? { ...employee, ...addressDetailsToEmployeePatch(employee, addressDetails) }
      : employee;
    if (employeeHasAddressDraft(employee)) {
      return {
        ...fromApi,
        currentAddress: employee.currentAddress ?? fromApi.currentAddress,
        permanentAddress: employee.permanentAddress ?? fromApi.permanentAddress,
      };
    }
    return fromApi;
  }, [employee, addressDetails]);

  const employeeWithApiWorkDetails = useMemo(
    () => (workDetails ? employmentDetailsToEmployee(employee, workDetails) : employee),
    [employee, workDetails]
  );

  const workDisplay = employeeWithApiWorkDetails;

  useEffect(() => {
    // Use API-enriched data — the profile shell lacks address fields and may expose UUID FKs for work.
    if (!personalEdit) {
      setPersonal(employeeWithApiPersonalDetails);
    }
    if (!addressEdit) {
      const preferDraft = draftOnly && employeeHasAddressDraft(employee);
      const source = preferDraft ? employee : employeeWithApiAddressDetails;
      const currentAddress = source.currentAddress as EmployeeProfileAddress | undefined;
      const same = source.currentAddress?.isSameAsPermanent ?? false;
      setAddr({
        current: currentAddress,
        permanent: source.permanentAddress as EmployeeProfileAddress | undefined,
        same,
      });
    }
    setWork(employeeWithApiWorkDetails);
    if (!languageDetailsLoaded) {
      const draftLanguages = employee.languages?.length ? employee.languages : [];
      setLanguages(draftLanguages);
      setSavedLanguages(draftLanguages);
    } else if (draftOnly && !langEdit && employee.languages?.length) {
      setLanguages(employee.languages);
      setSavedLanguages(employee.languages);
    }
    if (!medicalDetailsLoaded) {
      let nextEmergency = { ec: employee.emergencyContact, med: employee.medicalInfo };
      if (formContext?.draftOnly && employee?.id) {
        try {
          const raw = localStorage.getItem("hrms_employee_profile_drafts");
          if (raw) {
            const store = JSON.parse(raw) as Record<string, any>;
            const saved = store[employee.id];
            const profileDraft = saved?.profileDraft;
            if (profileDraft) {
              const ec = profileDraft.emergencyContact;
              const med = profileDraft.medicalInfo;
              if (ec || med) {
                nextEmergency = {
                  ec: ec ?? nextEmergency.ec,
                  med: med ?? nextEmergency.med,
                };
              }
            }
          }
        } catch {
          // ignore localStorage errors and fall back to server values
        }
      }
      setEmergency(nextEmergency);
      setSavedEmergency(nextEmergency);
    } else if (draftOnly && !emEdit && (employee.emergencyContact || employee.medicalInfo)) {
      const nextEmergency = { ec: employee.emergencyContact, med: employee.medicalInfo };
      setEmergency(nextEmergency);
      setSavedEmergency(nextEmergency);
    }
  }, [
    employee,
    employeeWithApiPersonalDetails,
    employeeWithApiAddressDetails,
    employeeWithApiWorkDetails,
    personalEdit,
    addressEdit,
    draftOnly,
    formContext?.draftOnly,
    languageDetailsLoaded,
    medicalDetailsLoaded,
    langEdit,
    emEdit,
  ]);

  // Also attempt to restore emergency/medical draft whenever employee or draft mode changes
  useEffect(() => {
    if (!formContext?.draftOnly || !employee?.id || emEdit) return;
    try {
      const raw = localStorage.getItem("hrms_employee_profile_drafts");
      if (!raw) return;
      const store = JSON.parse(raw) as Record<string, any>;
      const saved = store[employee.id];
      const profileDraft = saved?.profileDraft;
      if (!profileDraft) return;
      const ec = profileDraft.emergencyContact;
      const med = profileDraft.medicalInfo;
      if (ec || med) {
        const nextEmergency = { ec: ec ?? emergency.ec, med: med ?? emergency.med };
        setEmergency(nextEmergency);
        setSavedEmergency(nextEmergency);
      }
    } catch {
      // ignore
    }
  }, [employee?.id, formContext?.draftOnly, emEdit]);

  useEffect(() => {
    let cancelled = false;

    async function loadPersonalDetails() {
      setPersonalLoading(true);
      setPersonalError(null);
      try {
        const details = await getMyPersonalDetails();
        if (cancelled || !details) return;
        setPersonalDetails(details);
        const nextEmployee = personalDetailsToEmployee(employee, details);
        if (!personalEdit) {
          if (formContext?.draftOnly && employeeHasPersonalDraft(employee)) {
            setPersonal({ ...nextEmployee, ...employee });
          } else {
            setPersonal(nextEmployee);
          }
        }
        // Avoid dispatching to Redux while in draft-only flow — this can cause
        // parent re-renders that overwrite local draft state.
        if (!formContext?.draftOnly) dispatch(updateAdminEmployee(nextEmployee));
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
  }, [dispatch, employee.id, profileRefreshKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadMedicalDetails() {
      setMedicalLoading(true);
      setMedicalError(null);
      try {
        const details = await getMyMedicalDetails();
        if (cancelled) return;

        const medicalPatch = medicalDetailsToEmployeePatch(details);
        const draftEmergency =
          formContext?.draftOnly && (employee.emergencyContact || employee.medicalInfo)
            ? { ec: employee.emergencyContact, med: employee.medicalInfo }
            : {
                ec: medicalPatch.emergencyContact,
                med: medicalPatch.medicalInfo,
              };
        setMedicalDetailsLoaded(true);
        setHasExistingMedicalDetails(hasMedicalDetails(details));
        setEmergency(draftEmergency);
        setSavedEmergency(draftEmergency);
        if (!formContext?.draftOnly) {
          dispatch(updateAdminEmployee({ ...employee, ...medicalPatch }));
        }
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
  }, [dispatch, employee.id, profileRefreshKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadAddressDetails() {
      setAddressLoading(true);
      setAddressError(null);
      try {
        const details = await getMyAddressDetails();
        if (cancelled) return;

        setAddressDetails(details);
        const addressPatch = addressDetailsToEmployeePatch(employee, details);
        const bundle = await loadAddressChoiceBundle([
          addressPatch.currentAddress,
          addressPatch.permanentAddress,
        ]);
        if (cancelled) return;
        setAddressChoices(bundle);
        const preferDraft = formContext?.draftOnly && employeeHasAddressDraft(employee);
        if (!addressEdit && !preferDraft) {
          setAddr({
            current: addressPatch.currentAddress as EmployeeProfileAddress | undefined,
            permanent: addressPatch.permanentAddress as EmployeeProfileAddress | undefined,
            same: addressPatch.currentAddress?.isSameAsPermanent ?? false,
          });
        }
        if (!formContext?.draftOnly) {
          dispatch(updateAdminEmployee({ ...employee, ...addressPatch }));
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

    // Re-fetch when the tab regains focus so approved changes are reflected
    // immediately without requiring a full page reload.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible" && !addressEdit) {
        loadAddressDetails();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [dispatch, employee.id, profileRefreshKey, addressEdit]);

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

    async function loadEmploymentDetails() {
      setWorkLoading(true);
      setWorkError(null);
      try {
        const details = await getMyEmploymentDetails();
        if (cancelled || !details) return;

        setWorkDetails(details);
        const nextEmployee = employmentDetailsToEmployee(employee, details);
        setWork(nextEmployee);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not load work details.";
        setWorkError(message);
        dispatch(addNotification({ type: "error", message }));
      } finally {
        if (!cancelled) setWorkLoading(false);
      }
    }

    loadEmploymentDetails();

    return () => {
      cancelled = true;
    };
  }, [dispatch, employee.id, profileRefreshKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadLanguageDetails() {
      setLanguageLoading(true);
      setLanguageError(null);
      try {
        const [details, languageMaster, proficiencyMaster] = await Promise.all([
          getMyLanguageDetails(),
          getLanguageChoices(),
          getLanguageProficiencyChoices(),
        ]);
        if (cancelled) return;

        const nextLanguages = languageDetailsToEmployeeRows(details);
        setLanguageDetailsLoaded(true);
        setHasExistingLanguageDetails(details.length > 0);
        setLanguageChoices(languageMaster);
        setLanguageProficiencyChoices(proficiencyMaster);
        const draftLanguages =
          formContext?.draftOnly && employee.languages?.length ? employee.languages : nextLanguages;
        setLanguages(draftLanguages);
        setSavedLanguages(draftLanguages);
        if (!formContext?.draftOnly) {
          dispatch(updateAdminEmployee({ ...employee, languages: nextLanguages }));
        }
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
  }, [dispatch, employee.id, profileRefreshKey]);

  const saveDraft = useCallback(
    (
      sectionKey: string,
      patch: Partial<Employee>,
      submitPayload?: unknown,
    ) => {
      // Only call onDraftSave — do NOT dispatch updateAdminEmployee here.
      // Dispatching to Redux causes a parent re-render → employee prop changes
      // → useEffect resets personal/addr local state → fields appear erased.
      // The draft is persisted to local storage via onDraftSave; Redux sync
      // happens later when the full profile is submitted/approved.
      return formContext?.onDraftSave?.(sectionKey, patch as Record<string, unknown>, submitPayload) !== false;
    },
    [formContext],
  );

  const isEditable = (id: string) => {
    if (id === "profile-work") return false;
    if (draftOnly && ESS_EDITABLE_PROFILE_SECTIONS.has(id)) return true;
    return employee.editableSections?.includes(id) === true;
  };

  const savePersonalDetails = async () => {
    const nextErrors: Record<string, string> = {};
    if (!personal.firstName?.trim()) {
      nextErrors.firstName = "First name is required.";
    }
    if (!personal.lastName?.trim()) {
      nextErrors.lastName = "Last name is required.";
    }
    Object.assign(nextErrors, getProfileFieldErrors(personal as unknown as Record<string, unknown>));
    if (Object.keys(nextErrors).length > 0) {
      setPersonalErrors(nextErrors);
      dispatch(addNotification({ type: "warning", message: Object.values(nextErrors)[0] ?? "Please fix the personal detail validation errors." }));
      return;
    }
    if (personalErrors.passportSizePhoto) {
      dispatch(addNotification({ type: "warning", message: personalErrors.passportSizePhoto }));
      return;
    }
    setPersonalErrors({});

    setPersonalSaving(true);
    setPersonalError(null);
    try {
      const payload = {
        ...employeeToPersonalDetailsPayload(personal, personalDetails ?? undefined),
        gender_id: resolveMasterId(personal.gender, genderRecords, personalDetails?.gender_id),
        marital_status_id: resolveMasterId(
          personal.maritalStatus,
          maritalStatusRecords,
          personalDetails?.marital_status_id
        ),
        blood_group_id: resolveMasterId(personal.bloodGroup, bloodGroupRecords, personalDetails?.blood_group_id),
        nationality_id: resolveMasterId(personal.nationality, nationalityRecords, personalDetails?.nationality_id),
        religion_id: resolveMasterId(personal.religion || "", religionRecords, personalDetails?.religion_id),
        caste_id: resolveMasterId(personal.caste || "", casteRecords, personalDetails?.caste_id),
        caste_category_id: resolveMasterId(
          personal.casteCategory || "",
          casteCategoryRecords,
          personalDetails?.caste_category_id
        ),
        alternate_mobile_number: personal.alternateMobile?.trim() || undefined,
      };

      if (draftOnly) {
        if (!saveDraft("personal_details", personal as Partial<Employee>, payload)) return;
        setPersonalEdit(false);
        setPersonalErrors({});
        dispatch(addNotification({ type: "success", message: "Personal details draft saved." }));
        return;
      }

      const submitPersonalDetails = personalDetails ? patchMyPersonalDetails : postMyPersonalDetails;
      await submitPersonalDetails(payload);
      setPersonalEdit(false);
      dispatch(
        addNotification({
          type: "success",
          message: "Personal details submitted for admin approval.",
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not submit personal details.";
      setPersonalError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setPersonalSaving(false);
    }
  };

  const clearPersonalProfilePicture = useCallback(() => {
    setPersonalErrors((prev) => ({ ...prev, passportSizePhoto: "" }));
    setPersonal((p) => ({
      ...p,
      passportSizePhotoFileName: "",
      passportSizePhotoDataUrl: "",
      passportSizePhotoUrl: "",
      avatar: undefined,
    }));
  }, []);

  const removeProfilePicture = async () => {
    if (profilePictureRemoving) return;
    setProfilePictureRemoving(true);
    setPersonalError(null);
    const clearedPatch: Partial<Employee> = {
      passportSizePhotoFileName: "",
      passportSizePhotoDataUrl: "",
      passportSizePhotoUrl: "",
      avatar: undefined,
    };
    try {
      await removeMyProfilePicture();
      clearPersonalProfilePicture();
      if (draftOnly) {
        saveDraft("personal_details", clearedPatch, {
          passport_size_photo_file_name: null,
          passport_size_photo_url: null,
        });
      }
      dispatch(updateAdminEmployee({
        ...employee,
        ...clearedPatch,
      }));
      await onProfilePictureRemoved?.();
      dispatch(addNotification({ type: "success", message: "Profile picture removed." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not remove profile picture.";
      setPersonalError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setProfilePictureRemoving(false);
    }
  };

  const saveAddressDetails = async () => {
    const currentAddress = {
      ...(addr.current || {}),
      isSameAsPermanent: addr.same,
    } as EmployeeProfileAddress;
    const permanentAddress = addr.same
      ? cloneAddressRow(currentAddress, addr.permanent)
      : (addr.permanent as EmployeeProfileAddress | undefined);

    const nextErrors: { current?: Record<string, string>; permanent?: Record<string, string> } = {};
    const checkAddressFill = (address?: EmployeeProfileAddress) => {
      if (!address) return false;
      return Object.entries(address).some(([key, val]) => {
        if (["apiId", "isSameAsPermanent", "countryId", "stateId", "cityId"].includes(key)) return false;
        return typeof val === "string" ? val.trim().length > 0 : Boolean(val);
      });
    };

    if (checkAddressFill(currentAddress)) {
      const currentErrs: Record<string, string> = {};
      if (!currentAddress.addressLine1?.trim()) currentErrs.addressLine1 = "Address Line 1 is required.";
      if (!currentAddress.country?.trim()) currentErrs.country = "Country is required.";
      if (!currentAddress.state?.trim()) currentErrs.state = "State is required.";
      if (Object.keys(currentErrs).length > 0) nextErrors.current = currentErrs;
    }

    if (!addr.same && checkAddressFill(permanentAddress)) {
      const permanentErrs: Record<string, string> = {};
      if (!permanentAddress.addressLine1?.trim()) permanentErrs.addressLine1 = "Address Line 1 is required.";
      if (!permanentAddress.country?.trim()) permanentErrs.country = "Country is required.";
      if (!permanentAddress.state?.trim()) permanentErrs.state = "State is required.";
      if (Object.keys(permanentErrs).length > 0) nextErrors.permanent = permanentErrs;
    }

    const sharedAddressErrors = getAddressFieldErrors({
      currentAddress,
      permanentAddress,
      same: addr.same,
    });
    nextErrors.current = { ...(nextErrors.current ?? {}), ...(sharedAddressErrors.current ?? {}) };
    nextErrors.permanent = { ...(nextErrors.permanent ?? {}), ...(sharedAddressErrors.permanent ?? {}) };
    if (nextErrors.current && Object.keys(nextErrors.current).length === 0) delete nextErrors.current;
    if (nextErrors.permanent && Object.keys(nextErrors.permanent).length === 0) delete nextErrors.permanent;

    if (Object.keys(nextErrors).length > 0) {
      setAddressErrors(nextErrors);
      dispatch(addNotification({
        type: "warning",
        message: Object.values(nextErrors.current ?? {})[0] ?? Object.values(nextErrors.permanent ?? {})[0] ?? "Please fix the address validation errors.",
      }));
      return;
    }
    setAddressErrors({});

    setAddressSaving(true);
    setAddressError(null);
    try {
      const payload = {
        current_address: employeeAddressToSubmitRow(
          currentAddress,
          "CURRENT",
          addressChoices,
          addr.same
        ),
        permanent_address: employeeAddressToSubmitRow(
          permanentAddress,
          "PERMANENT",
          addressChoices,
          false
        ),
      };

      if (draftOnly) {
        const patch = {
          currentAddress,
          permanentAddress,
        };
        if (!saveDraft("address_details", patch, payload)) return;
        setAddressEdit(false);
        setAddressErrors({});
        dispatch(addNotification({ type: "success", message: "Address details draft saved." }));
        return;
      }

      const submitAddressDetails = addressDetails ? patchMyAddressDetails : postMyAddressDetails;
      await submitAddressDetails(payload);
      setAddressEdit(false);
      dispatch(
        addNotification({
          type: "success",
          message: "Address details submitted for admin approval.",
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not submit address details.";
      setAddressError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setAddressSaving(false);
    }
  };

  const saveLanguageDetails = async () => {
    if (!languageProficiencyChoices.length) {
      const message = "No active language proficiency masters found. Add active records in Language Proficiency master first.";
      setLanguageError(message);
      dispatch(addNotification({ type: "error", message }));
      return;
    }
    const nextErrors: Record<number, Record<string, string>> = {};
    languages.forEach((row, idx) => {
      const errors: Record<string, string> = {};
      if (!row.language || !row.language.trim()) {
        errors.language = "Language name is required.";
      }
      if (!row.proficiency || !row.proficiency.trim()) {
        errors.proficiency = "Proficiency level is required.";
      }
      if (Object.keys(errors).length > 0) {
        nextErrors[idx] = errors;
      }
    });
    const sharedLanguageErrors = getLanguageRequestErrors(languages);
    Object.entries(sharedLanguageErrors).forEach(([idx, errors]) => {
      nextErrors[Number(idx)] = { ...(nextErrors[Number(idx)] ?? {}), ...errors };
    });

    if (Object.keys(nextErrors).length > 0) {
      setLanguageErrors(nextErrors);
      dispatch(addNotification({ type: "warning", message: "Please resolve the language validation errors." }));
      return;
    }
    setLanguageErrors({});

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
      if (draftOnly) {
        if (!saveDraft("language_details", { languages }, payload)) return;
        setLangEdit(false);
        setLanguageErrors({});
        setHasExistingLanguageDetails(true);
        setSavedLanguages(languages);
        dispatch(addNotification({ type: "success", message: "Language details draft saved." }));
        return;
      }

      const submitLanguageDetails = hasExistingLanguageDetails ? patchMyLanguageDetails : postMyLanguageDetails;
      await submitLanguageDetails(payload);
      setLangEdit(false);
      setHasExistingLanguageDetails(true);
      setSavedLanguages(languages);
      dispatch(updateAdminEmployee({ ...employee, languages }));
      dispatch(
        addNotification({
          type: "success",
          message: "Language details submitted for admin approval.",
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not submit language details.";
      setLanguageError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setLanguageSaving(false);
    }
  };

  const addLanguageRow = () => {
    setLanguages((rows) => [
      ...rows,
      {
        language: "",
        proficiency: languageProficiencyChoices[0]?.label || "",
        canRead: true,
        canWrite: true,
        canSpeak: true,
        languageId: null,
        proficiencyLevelId: languageProficiencyChoices[0]?.id ?? null,
        readProficiencyId: languageProficiencyChoices[0]?.id ?? null,
        writeProficiencyId: languageProficiencyChoices[0]?.id ?? null,
        speakProficiencyId: languageProficiencyChoices[0]?.id ?? null,
        isMotherTongue: false,
      },
    ]);
    setLangEdit(true);
  };

  const saveMedicalDetails = async () => {
    // Validate emergency contact details before attempting save
    setMedicalError(null);
    const nextErrors: Record<string, string> = {};
    if (!emergency.ec?.name?.trim()) {
      nextErrors.name = "Emergency contact name is required.";
    }
    const rawPhone = emergency.ec?.phone ? String(emergency.ec.phone).trim() : "";
    const digits = rawPhone ? String(rawPhone).replace(/\D/g, '') : '';
    if (!rawPhone) {
      nextErrors.phone = "Emergency contact number is required.";
    } else if (digits.length !== 10) {
      nextErrors.phone = "Emergency contact must contain exactly 10 digits.";
    }
    if (!emergency.ec?.relationship?.trim() && !emergency.med?.relationship?.trim()) {
      nextErrors.relationship = "Relationship is required.";
    }
    Object.assign(nextErrors, getMedicalFieldErrors({
      emergencyContact: emergency.ec,
      medicalInfo: emergency.med,
    }));
    if (Object.keys(nextErrors).length > 0) {
      setMedicalErrors(nextErrors);
      dispatch(addNotification({ type: "warning", message: Object.values(nextErrors)[0] ?? "Please fix the emergency and medical validation errors." }));
      return;
    }
    setMedicalErrors({});

    setMedicalSaving(true);
    try {
      const payload = employeeMedicalDetailsToPayload(emergency);
      if (draftOnly) {
        if (!saveDraft(
          "medical_details",
          { emergencyContact: emergency.ec, medicalInfo: emergency.med },
          payload,
        )) return;
        setEmEdit(false);
        setMedicalErrors({});
        setHasExistingMedicalDetails(true);
        setSavedEmergency(emergency);
        dispatch(addNotification({ type: "success", message: "Emergency and medical information draft saved." }));
        return;
      }

      const submitMedicalDetails = hasExistingMedicalDetails ? patchMyMedicalDetails : postMyMedicalDetails;
      await submitMedicalDetails(payload);
      setEmEdit(false);
      setHasExistingMedicalDetails(true);
      setSavedEmergency(emergency);
      dispatch(updateAdminEmployee({ ...employee, emergencyContact: emergency.ec, medicalInfo: emergency.med }));
      dispatch(
        addNotification({
          type: "success",
          message: "Emergency and medical information submitted for admin approval.",
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not submit emergency and medical information.";
      setMedicalError(message);
      dispatch(addNotification({ type: "error", message }));
    } finally {
      setMedicalSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Personal Information */}
      <EditableSectionCard
        title="Personal Information"
        icon={User}
        sectionId="profile-personal"
        canEmployeeEdit={isEditable("profile-personal")}
        hideAdminControls
        requestStatus={employee.editRequestStatus}
        isEditing={personalEdit}
        onEdit={isEditable("profile-personal") ? () => { setPersonalErrors({}); setPersonalEdit(true); } : undefined}
        onCancel={() => { setPersonal(employeeWithApiPersonalDetails); setPersonalEdit(false); setPersonalErrors({}); }}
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
            Submitting personal details...
          </div>
        ) : null}
        {profilePictureRemoving ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Removing profile picture...
          </div>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ProfileInfoField
            label="First Name"
            value={personal.firstName || ""}
            editing={personalEdit}
            error={personalErrors.firstName}
            onChange={(v) => {
              setPersonal((p) => ({ ...p, firstName: v }));
              if (personalErrors.firstName) setPersonalErrors((prev) => ({ ...prev, firstName: "" }));
            }}
          />
          <ProfileInfoField label="Middle Name" value={personal.middleName || ""} editing={personalEdit} error={personalErrors.middleName} onChange={(v) => setPersonal((p) => ({ ...p, middleName: v }))} />
          <ProfileInfoField
            label="Last Name"
            value={personal.lastName || ""}
            editing={personalEdit}
            error={personalErrors.lastName}
            onChange={(v) => {
              setPersonal((p) => ({ ...p, lastName: v }));
              if (personalErrors.lastName) setPersonalErrors((prev) => ({ ...prev, lastName: "" }));
            }}
          />
          <ProfileInfoField label="Father's Name" value={personal.fathersName || ""} editing={personalEdit} error={personalErrors.fathersName} onChange={(v) => setPersonal((p) => ({ ...p, fathersName: v }))} />
          <ProfileInfoField label="Spouse's Name" value={personal.spouseName || ""} editing={personalEdit} error={personalErrors.spouseName} onChange={(v) => setPersonal((p) => ({ ...p, spouseName: v }))} />
          <ProfileInfoField label="Date of Birth" value={personal.dateOfBirth} editing={personalEdit} error={personalErrors.dateOfBirth} onChange={(v) => setPersonal((p) => ({ ...p, dateOfBirth: v }))} type="date" />
          <ProfileInfoField label="Actual DOB" value={personal.actualDob || ""} editing={personalEdit} error={personalErrors.actualDob} onChange={(v) => setPersonal((p) => ({ ...p, actualDob: v }))} type="date" />
          <ProfileInfoField label="Place of Birth" value={personal.placeOfBirth || ""} editing={personalEdit} error={personalErrors.placeOfBirth} onChange={(v) => setPersonal((p) => ({ ...p, placeOfBirth: v }))} />
          <ProfileInfoField label="Gender" value={personal.gender} editing={personalEdit} options={masterOptions(genderRecords)} placeholder="Select Gender" onChange={(v) => setPersonal((p) => ({ ...p, gender: v }))} />
          <ProfileInfoField label="Marital Status" value={personal.maritalStatus} editing={personalEdit} options={masterOptions(maritalStatusRecords)} placeholder="Select Marital Status" onChange={(v) => setPersonal((p) => ({ ...p, maritalStatus: v }))} />
          <ProfileInfoField label="Blood Group" value={personal.bloodGroup} editing={personalEdit} options={masterOptions(bloodGroupRecords)} placeholder="Select Blood Group" onChange={(v) => setPersonal((p) => ({ ...p, bloodGroup: v }))} />
          <ProfileInfoField label="Nationality" value={personal.nationality} editing={personalEdit} error={personalErrors.nationality} options={masterOptions(nationalityRecords)} placeholder="Select Nationality" onChange={(v) => setPersonal((p) => ({ ...p, nationality: v }))} />
          <ProfileInfoField label="Religion" value={personal.religion || ""} editing={personalEdit} error={personalErrors.religion} options={masterOptions(religionRecords)} placeholder="Select Religion" onChange={(v) => setPersonal((p) => ({ ...p, religion: v }))} />
          <ProfileInfoField label="Caste" value={personal.caste || ""} editing={personalEdit} error={personalErrors.caste} options={masterOptions(casteRecords)} placeholder="Select Caste" onChange={(v) => setPersonal((p) => ({ ...p, caste: v }))} />
          <ProfileInfoField label="Caste Category" value={personal.casteCategory || ""} editing={personalEdit} options={masterOptions(casteCategoryRecords)} placeholder="Select Caste Category" onChange={(v) => setPersonal((p) => ({ ...p, casteCategory: v }))} />
          <ProfileInfoField label="Identification Mark" value={personal.identificationMark || ""} editing={personalEdit} error={personalErrors.identificationMark} onChange={(v) => setPersonal((p) => ({ ...p, identificationMark: v }))} />
          <ProfileInfoField label="Physically Challenged" value={personal.isPhysicallyChallenged ? "Yes" : "No"} editing={personalEdit} options={YES_NO_OPTIONS} placeholder="Select Physically Challenged" onChange={(v) => setPersonal((p) => ({ ...p, isPhysicallyChallenged: v === "Yes" }))} />
          <ProfileInfoField label="International Employee" value={personal.isInternationalEmployee ? "Yes" : "No"} editing={personalEdit} options={YES_NO_OPTIONS} placeholder="Select International Employee" onChange={(v) => setPersonal((p) => ({ ...p, isInternationalEmployee: v === "Yes" }))} />
          <ProfileInfoField label="Joining Date" value={personal.joiningDate} editing={personalEdit} onChange={(v) => setPersonal((p) => ({ ...p, joiningDate: v }))} type="date" />
          <ProfileInfoField
            label="Alternate Mobile No"
            value={personal.alternateMobile || employee.alternateMobile || ""}
            editing={personalEdit}
            type="tel"
            onChange={(v) => {
              setPersonal((p) => ({ ...p, alternateMobile: v }));
              if (personalErrors.alternateMobile) {
                setPersonalErrors((prev) => ({ ...prev, alternateMobile: "" }));
              }
            }}
            error={personalErrors.alternateMobile}
          />
          <div>
            <UploadField
              label="Passport Size Photo"
              fileName={personal.passportSizePhotoFileName}
              dataUrl={personal.passportSizePhotoDataUrl || personal.passportSizePhotoUrl}
              editing={personalEdit}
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
              onRemove={personalEdit ? clearPersonalProfilePicture : removeProfilePicture}
            />
            {personalErrors.passportSizePhoto ? (
              <p className="text-xs text-destructive mt-1">{personalErrors.passportSizePhoto}</p>
            ) : null}
            {personalEdit ? (
              <p className="text-[11px] text-muted-foreground mt-1">
                Allowed formats: JPG, JPEG, PNG. Maximum file size: 5 MB.
              </p>
            ) : null}
          </div>
        </div>
      </EditableSectionCard>

      {/* Address Details */}
      <EditableSectionCard
        title="Address Details"
        icon={MapPin}
        sectionId="profile-address"
        canEmployeeEdit={isEditable("profile-address")}
        hideAdminControls
        requestStatus={employee.editRequestStatus}
        isEditing={addressEdit}
        onEdit={isEditable("profile-address") ? () => { setAddressErrors({}); setAddressEdit(true); } : undefined}
        onCancel={() => {
          const source = employeeHasAddressDraft(employee) ? employee : employeeWithApiAddressDetails;
          setAddr({
            current: source.currentAddress as EmployeeProfileAddress | undefined,
            permanent: source.permanentAddress as EmployeeProfileAddress | undefined,
            same: source.currentAddress?.isSameAsPermanent ?? false,
          });
          setAddressEdit(false);
          setAddressErrors({});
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
            Submitting address details...
          </div>
        ) : null}
        <div className="space-y-8">
          <div>
            <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">Current Address</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ADDRESS_DETAIL_FIELDS.map((key) => (
                <ProfileInfoField
                  key={key}
                  label={key === "addressLine1" ? "Address Line 1" : key === "addressLine2" ? "Address Line 2" : key === "startDate" ? "StartDate" : key === "toDate" ? "ToDate" : key.charAt(0).toUpperCase() + key.slice(1)}
                  value={(addr.current?.[key] as string) || ""}
                  editing={addressEdit}
                  error={addressErrors.current?.[key]}
                  type={key.includes("Date") ? "date" : "text"}
                  options={
                    key === "country"
                      ? addressChoiceOptions(addressChoices.countries)
                      : key === "state"
                        ? addressChoiceOptions(filteredStateChoices(addr.current, addressChoices.states, addressChoices.countries))
                        : key === "city"
                          ? addressChoiceOptions(filteredCityChoices(addr.current, addressChoices.cities, addressChoices.states))
                          : undefined
                  }
                  onChange={(v) => {
                    if (addressErrors.current?.[key]) {
                      setAddressErrors((prev) => ({
                        ...prev,
                        current: { ...(prev.current || {}), [key]: "" },
                      }));
                    }
                    setAddr((a) => {
                      const nextCurrent = updateAddressField(a.current, key, v, addressChoices);

                      return {
                        ...a,
                        current: nextCurrent,
                        permanent: a.same
                          ? cloneAddressRow(nextCurrent, a.permanent)
                          : a.permanent,
                      };
                    });
                  }}
                />
              ))}
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer sm:col-span-2 lg:col-span-3">
                <input
                  type="checkbox"
                  checked={addr.same}
                  disabled={!addressEdit}
                  onChange={() =>
                    setAddr((a) => {
                      const nextSame = !a.same;
                      if (nextSame) {
                        return {
                          ...a,
                          same: true,
                          permanent: cloneAddressRow(a.current, a.permanent),
                        };
                      }
                      return {
                        ...a,
                        same: false,
                        permanent: { ...(a.permanent || {}), isSameAsPermanent: false } as EmployeeProfileAddress,
                      };
                    })
                  }
                />
                Same As Current Address
              </label>
            </div>
          </div>
          <div className="pt-6 border-t border-border">
            <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">Permanent Address</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ADDRESS_DETAIL_FIELDS.map((key) => (
                <ProfileInfoField
                  key={`p-${key}`}
                  label={key === "addressLine1" ? "Address Line 1" : key === "addressLine2" ? "Address Line 2" : key === "startDate" ? "StartDate" : key === "toDate" ? "ToDate" : key.charAt(0).toUpperCase() + key.slice(1)}
                  value={(addr.permanent?.[key] as string) || ""}
                  editing={addressEdit && !addr.same}
                  error={addressErrors.permanent?.[key]}
                  type={key.includes("Date") ? "date" : "text"}
                  options={
                    key === "country"
                      ? addressChoiceOptions(addressChoices.countries)
                      : key === "state"
                        ? addressChoiceOptions(filteredStateChoices(addr.permanent, addressChoices.states, addressChoices.countries))
                        : key === "city"
                          ? addressChoiceOptions(filteredCityChoices(addr.permanent, addressChoices.cities, addressChoices.states))
                          : undefined
                  }
                  onChange={(v) => {
                    if (addressErrors.permanent?.[key]) {
                      setAddressErrors((prev) => ({
                        ...prev,
                        permanent: { ...(prev.permanent || {}), [key]: "" },
                      }));
                    }
                    setAddr((a) => {
                      const nextPerm = updateAddressField(a.permanent, key, v, addressChoices);

                      return {
                        ...a,
                        permanent: nextPerm,
                      };
                    });
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </EditableSectionCard>

      {/* Work Details */}
      <EditableSectionCard
        title="Work Details"
        icon={Briefcase}
        hideAdminControls
        requestStatus={employee.editRequestStatus}
        isEditing={false}
        onCancel={() => setWork(employeeWithApiWorkDetails)}
        onSave={() => undefined}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ProfileInfoField label="Employee ID" value={workDisplay.employeeId} editing={false} />
          <ProfileInfoField label="Employee Category" value={workDisplay.employeeCategory || ""} editing={false} />
          <ProfileInfoField label="Department" value={workDisplay.department} editing={false} />
          <ProfileInfoField label="Team" value={workDisplay.team} editing={false} />
          <ProfileInfoField label="Designation" value={workDisplay.designation} editing={false} />
          <ProfileInfoField label="Shift" value={workDisplay.shift || ""} editing={false} />
          <ProfileInfoField label="Work Location" value={workDisplay.location} editing={false} />
          <ProfileInfoField label="Employment Type" value={workDisplay.employeeType || ""} editing={false} />
          <ProfileInfoField label="Leave Policy" value={workDetails?.leave_policy || "—"} editing={false} />
          <ProfileInfoField label="Confirmation Date" value={workDisplay.confirmationDate || ""} editing={false} />
          <ProfileInfoField label="Building" value={workDisplay.building || ""} editing={false} />
          <ProfileInfoField label="Floor" value={workDisplay.floor || ""} editing={false} />
          <ProfileInfoField label="Grade" value={workDisplay.grade || ""} editing={false} />
          <ProfileInfoField label="Cost Center" value={workDisplay.costCenter || ""} editing={false} />
          <ProfileInfoField label="Division" value={workDisplay.division || ""} editing={false} />
          <ProfileInfoField label="On-site Director" value={workDisplay.onSiteDirector || ""} editing={false} />
          <ProfileInfoField label="Batch" value={workDisplay.batch || ""} editing={false} />
          <ProfileInfoField label="Probation Period" value={workDetails?.probation_period || workDisplay.probationPeriod || ""} editing={false} />
          <ProfileInfoField label="Notice Period" value={workDisplay.noticePeriod || ""} editing={false} />
          <ProfileInfoField label="Referred By" value={workDisplay.referredBy || ""} editing={false} />
          <ProfileInfoField label="Reporting To" value={workDisplay.reportingTo || ""} editing={false} />
          <ProfileInfoField label="Functional Manager" value={workDisplay.functionalManager || "—"} editing={false} />
          <ProfileInfoField label="HR Partner" value={workDisplay.hrPartner || "—"} editing={false} />
          <ProfileInfoField label="Client" value={workDisplay.client || "—"} editing={false} />
          <ProfileInfoField label="Head Count" value={workDisplay.headCount || "—"} editing={false} />
          <ProfileInfoField label="Increment Due Month" value={workDisplay.incrementDueMonth || "—"} editing={false} />
          <ProfileInfoField label="Support to Client List" value={workDisplay.supportToClientList || "—"} editing={false} />
        </div>
      </EditableSectionCard>

      {/* Language Details */}
      <EditableSectionCard
        title="Language Details"
        icon={Languages}
        sectionId="profile-languages"
        canEmployeeEdit={isEditable("profile-languages") || (employee.allowEmployeeToFillInfo === true && !hasExistingLanguageDetails)}
        hideAdminControls
        requestStatus={employee.editRequestStatus}
        isEditing={langEdit}
        onEdit={
          isEditable("profile-languages") || (employee.allowEmployeeToFillInfo === true && !hasExistingLanguageDetails)
            ? () => {
                setLanguageErrors({});
                if (!savedLanguages.length) {
                  addLanguageRow();
                  return;
                }
                setLangEdit(true);
              }
            : undefined
        }
        editDisabled={!savedLanguages.length && hasExistingLanguageDetails}
        onCancel={() => { setLanguages(savedLanguages); setLangEdit(false); setLanguageErrors({}); }}
        onSave={saveLanguageDetails}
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
            Submitting language details...
          </div>
        ) : null}
        {!languages.length && !langEdit ? (
          <EmptyStateCard
            icon={Languages}
            title="No languages recorded"
            description="Click Edit to add language proficiency details."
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
                    options={languageSelectOptions}
                    error={languageErrors[idx]?.language}
                    onChange={(v) => {
                      if (languageErrors[idx]?.language) {
                        setLanguageErrors(prev => {
                          const next = { ...prev };
                          if (next[idx]) {
                            next[idx] = { ...next[idx], language: "" };
                          }
                          return next;
                        });
                      }
                      setLanguages((rows) =>
                        rows.map((r, i) => {
                          if (i !== idx) return r;
                          const match = languageChoices.find((choice) => choice.label === v);
                          return { ...r, language: v, languageId: match?.id ?? null };
                        }),
                      );
                    }}
                  />
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">Proficiency Level</span>
                    {langEdit ? (
                      <>
                        <select
                          value={row.proficiency}
                          onChange={(e) => {
                            if (languageErrors[idx]?.proficiency) {
                              setLanguageErrors(prev => {
                                const next = { ...prev };
                                if (next[idx]) {
                                  next[idx] = { ...next[idx], proficiency: "" };
                                }
                                return next;
                              });
                            }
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
                            );
                          }}
                          className={`w-full rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm font-medium ${languageErrors[idx]?.proficiency ? 'hrms-field-error-input' : ''}`}
                        >
                          <option value="">Select Proficiency</option>
                          {languageProficiencySelectOptions.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                        </select>
                        {languageErrors[idx]?.proficiency && <p className="hrms-field-error text-xs">{languageErrors[idx].proficiency}</p>}
                      </>
                    ) : (
                      <div className="rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm font-semibold">{row.proficiency || "—"}</div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-6">
                  {(["canRead", "canWrite", "canSpeak"] as const).map((key) => (
                    <label key={key} className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                      <input type="checkbox" checked={row[key]} disabled={!langEdit} onChange={() => setLanguages((rows) => rows.map((r, i) => (i === idx ? { ...r, [key]: !r[key] } : r)))} />
                      {key.replace("can", "")}
                    </label>
                  ))}
                  {langEdit ? (
                    <button
                      type="button"
                      onClick={() => setLanguages((rows) => rows.filter((_, i) => i !== idx))}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {langEdit ? (
              <button
                type="button"
                onClick={addLanguageRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add another language
              </button>
            ) : null}
          </div>
        )}
      </EditableSectionCard>

      {/* Emergency & Medical */}
      <EditableSectionCard
        title="Emergency & Medical Information"
        icon={Heart}
        sectionId="profile-medical"
        canEmployeeEdit={isEditable("profile-medical")}
        hideAdminControls
        requestStatus={employee.editRequestStatus}
        isEditing={emEdit}
        onEdit={isEditable("profile-medical") ? () => { setMedicalErrors({}); setEmEdit(true); } : undefined}
        onCancel={() => { setEmergency(savedEmergency); setEmEdit(false); setMedicalErrors({}); }}
        onSave={saveMedicalDetails}
      >
        {medicalLoading ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Loading saved emergency and medical information...
          </div>
        ) : null}
        {/* Top-level medicalError banner removed — show inline field errors instead */}
        {medicalSaving ? (
          <div className="mb-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
            Submitting emergency and medical information...
          </div>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ProfileInfoField
            label="Emergency Contact Name"
            value={emergency.ec?.name || ""}
            editing={emEdit}
            error={medicalErrors.name}
            onChange={(v) => {
              if (medicalErrors.name) setMedicalErrors(prev => ({ ...prev, name: "" }));
              setEmergency((e) => ({
                ...e,
                ec: {
                  name: v,
                  relationship: e.ec?.relationship || "",
                  phone: e.ec?.phone || "",
                  alternatePhone: e.ec?.alternatePhone,
                },
              }));
            }}
          />
          <ProfileInfoField
            label="Emergency Contact #"
            value={emergency.ec?.phone || ""}
            editing={emEdit}
            onChange={(v) => {
              const cleaned = String(v || "").replace(/\D/g, '').slice(0, 10);
              setMedicalError(null);
              if (medicalErrors.phone) setMedicalErrors(prev => ({ ...prev, phone: "" }));
              setEmergency((e) => ({
                ...e,
                ec: {
                  name: e.ec?.name || "",
                  relationship: e.ec?.relationship || "",
                  phone: cleaned,
                  alternatePhone: e.ec?.alternatePhone,
                },
              }));
            }}
            error={medicalErrors.phone || medicalError || undefined}
          />
          <ProfileInfoField
            label="Relationship"
            value={emergency.ec?.relationship || emergency.med?.relationship || ""}
            editing={emEdit}
            options={masterOptions(relationRecords)}
            error={medicalErrors.relationship}
            onChange={(v) => {
              if (medicalErrors.relationship) setMedicalErrors(prev => ({ ...prev, relationship: "" }));
              setEmergency((e) => ({
                ...e,
                ec: { name: e.ec?.name || "", phone: e.ec?.phone || "", relationship: v },
                med: { ...e.med, relationship: v },
              }));
            }}
          />

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-3 mb-3 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={Boolean(emergency.med?.hasDisease)}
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
              Has Any Disease?
            </label>
            {emergency.med?.hasDisease ? (
              <ProfileInfoField
                label="Disease Details"
                value={emergency.med?.diseaseDetails || ""}
                editing={emEdit}
                error={medicalErrors.diseaseDetails}
                type="textarea"
                placeholder="Enter disease name, description, medication, since when, etc."
                onChange={(v) => setEmergency((e) => ({ ...e, med: { ...e.med, diseaseDetails: v } }))}
              />
            ) : null}
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-3 mb-3 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={Boolean(emergency.med?.hasSurgery)}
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
              Any Surgery or Operation Done?
            </label>
            {emergency.med?.hasSurgery ? (
              <ProfileInfoField
                label="Surgery / Operation Details"
                value={emergency.med?.surgeryDetails || ""}
                editing={emEdit}
                error={medicalErrors.surgeryDetails}
                type="textarea"
                placeholder="Enter surgery name, hospital, date, recovery status, etc."
                onChange={(v) => setEmergency((e) => ({ ...e, med: { ...e.med, surgeryDetails: v } }))}
              />
            ) : null}
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-3 mb-3 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={Boolean(emergency.med?.hasAllergies)}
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
              Any Allergies?
            </label>
            {emergency.med?.hasAllergies ? (
              <ProfileInfoField
                label="Allergy Details"
                value={emergency.med?.allergyDetails || ""}
                editing={emEdit}
                error={medicalErrors.allergyDetails}
                type="textarea"
                placeholder="Enter allergy type and description."
                onChange={(v) =>
                  setEmergency((e) => ({
                    ...e,
                    med: { ...e.med, allergyDetails: v, allergies: v },
                  }))
                }
              />
            ) : null}
          </div>
        </div>
      </EditableSectionCard>
    </div>
  );
}
