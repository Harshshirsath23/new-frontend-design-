import { Employee } from "../components/employees/mockData";

import { apiAuthHeaders, apiUrl, resolveApiBase } from '../../api/apiBase';
const API_BASE_URL = resolveApiBase();

const MY_ADDRESS_DETAILS_URL = `${API_BASE_URL}/api/employee/my-address-details/`;
const adminAddressDetailsUrl = (employeeId: string) =>
  `${API_BASE_URL}/api/admin/employees/${encodeURIComponent(employeeId)}/address-details/`;
const ADDRESS_COUNTRIES_URL = `${API_BASE_URL}/api/employee/address/choices/countries/`;
const ADDRESS_STATES_URL = `${API_BASE_URL}/api/employee/address/choices/states/`;
const ADDRESS_CITIES_URL = `${API_BASE_URL}/api/employee/address/choices/cities/`;

export interface AddressChoiceApi {
  id: number;
  label: string;
  code?: string | null;
  country_id?: number | null;
  state_id?: number | null;
  pincode?: string | null;
}

export interface EmployeeAddressRowApi {
  id?: string | null;
  address_type: "CURRENT" | "PERMANENT" | "CORRESPONDENCE" | "TEMPORARY";
  address_line1?: string | null;
  address_line2?: string | null;
  landmark?: string | null;
  city_id?: number | null;
  city?: string | null;
  state_id?: number | null;
  state?: string | null;
  country_id?: number | null;
  country?: string | null;
  pincode?: string | null;
  start_date?: string | null;
  to_date?: string | null;
  is_same_as_permanent?: boolean;
}

export interface AddressDetailsResponse {
  current_address?: EmployeeAddressRowApi | null;
  permanent_address?: EmployeeAddressRowApi | null;
  address_details?: EmployeeAddressRowApi[];
}

export type AddressSubmitRow = Partial<{
  id: string | null;
  address_type: "CURRENT" | "PERMANENT";
  address_line1: string | null;
  address_line2: string | null;
  landmark: string | null;
  city_id: number | null;
  state_id: number | null;
  country_id: number | null;
  pincode: string | null;
  start_date: string | null;
  to_date: string | null;
  is_same_as_permanent: boolean;
}>;

export interface AddressDetailsSubmitPayload {
  current_address?: AddressSubmitRow;
  permanent_address?: AddressSubmitRow;
  address_details?: AddressSubmitRow[];
  remarks?: string;
}

export type EmployeeProfileAddress = NonNullable<Employee["currentAddress"]> & {
  apiId?: string | null;
  cityId?: number | null;
  stateId?: number | null;
  countryId?: number | null;
};

interface ChoicesResponse {
  next?: string | null;
  results?: AddressChoiceApi[];
  data?: {
    next?: string | null;
    results?: AddressChoiceApi[];
  };
}


async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...apiAuthHeaders(),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return (await response.json()) as T;
}

export async function getMyAddressDetails() {
  return requestJson<AddressDetailsResponse>(MY_ADDRESS_DETAILS_URL, {
    method: "GET",
  });
}

export async function getAdminEmployeeAddressDetails(employeeId: string) {
  return requestJson<AddressDetailsResponse>(adminAddressDetailsUrl(employeeId), {
    method: "GET",
  });
}

function choiceResults(data: ChoicesResponse) {
  return data.results ?? data.data?.results ?? [];
}

function choiceNextUrl(data: ChoicesResponse) {
  return data.next ?? data.data?.next ?? null;
}

function resolveChoiceRequestUrl(url: string) {
  if (!url) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return apiUrl(url.startsWith("/") ? url : `/${url}`);
}

async function requestAllChoices(url: string) {
  const choices: AddressChoiceApi[] = [];
  let nextUrl: string | null = resolveChoiceRequestUrl(url);

  while (nextUrl) {
    const data = await requestJson<ChoicesResponse>(nextUrl, {
      method: "GET",
    });
    choices.push(...choiceResults(data));
    const rawNext = choiceNextUrl(data);
    nextUrl = rawNext ? resolveChoiceRequestUrl(rawNext) : null;
  }

  return choices;
}

function normalizeChoiceLabel(label?: string | null) {
  return (label || "").trim().toLocaleLowerCase();
}

function findChoiceByLabel(choices: AddressChoiceApi[], label?: string | null) {
  const normalized = normalizeChoiceLabel(label);
  if (!normalized) return undefined;
  return choices.find((choice) => normalizeChoiceLabel(choice.label) === normalized);
}

function uniqueNumericIds(values: Array<number | null | undefined>) {
  return [...new Set(values.filter((value): value is number => value != null && Number.isFinite(value)))];
}

export function mergeAddressChoices(
  existing: AddressChoiceApi[],
  incoming: AddressChoiceApi[],
): AddressChoiceApi[] {
  const merged = new Map<number, AddressChoiceApi>();
  for (const choice of [...existing, ...incoming]) {
    merged.set(choice.id, choice);
  }
  return [...merged.values()].sort((left, right) => left.label.localeCompare(right.label));
}

function resolveCountryId(
  address: Partial<EmployeeProfileAddress> | undefined,
  countries: AddressChoiceApi[],
) {
  if (!address) return null;
  return address.countryId ?? findChoiceByLabel(countries, address.country)?.id ?? null;
}

function resolveStateId(
  address: Partial<EmployeeProfileAddress> | undefined,
  states: AddressChoiceApi[],
) {
  if (!address) return null;
  return address.stateId ?? findChoiceByLabel(states, address.state)?.id ?? null;
}

export async function getAddressCountryChoices() {
  return requestAllChoices(ADDRESS_COUNTRIES_URL);
}

export async function getAddressStateChoices(countryId?: number | null) {
  if (countryId == null) return [];
  return requestAllChoices(`${ADDRESS_STATES_URL}?country_id=${countryId}`);
}

export async function getAddressCityChoices(stateId?: number | null) {
  if (stateId == null) return [];
  return requestAllChoices(`${ADDRESS_CITIES_URL}?state_id=${stateId}`);
}

/** Load countries plus states/cities only for the address rows already on screen. */
export async function loadAddressChoiceBundle(
  addresses: Array<Partial<EmployeeProfileAddress> | undefined>,
  countries?: AddressChoiceApi[],
) {
  const countryList = countries ?? (await getAddressCountryChoices());
  const countryIds = uniqueNumericIds(addresses.map((address) => resolveCountryId(address, countryList)));
  const stateBatches = await Promise.all(countryIds.map((countryId) => getAddressStateChoices(countryId)));
  const states = mergeAddressChoices([], stateBatches.flat());
  const stateIds = uniqueNumericIds(addresses.map((address) => resolveStateId(address, states)));
  const cityBatches = await Promise.all(stateIds.map((stateId) => getAddressCityChoices(stateId)));
  const cities = mergeAddressChoices([], cityBatches.flat());
  return { countries: countryList, states, cities };
}

/** Resolve master labels only when address rows lack stored ids (final submit). */
export async function getAddressChoicesForFinalSubmit(
  current?: EmployeeProfileAddress,
  permanent?: EmployeeProfileAddress,
) {
  const addresses = [current, permanent].filter(Boolean) as EmployeeProfileAddress[];

  const needsLookup = (
    labelKey: keyof EmployeeProfileAddress,
    idKey: keyof EmployeeProfileAddress,
  ) =>
    addresses.some((addr) => {
      const label = addr[labelKey];
      const id = addr[idKey];
      return typeof label === "string" && label.trim() && (id == null || id === "");
    });

  if (
    !needsLookup("country", "countryId") &&
    !needsLookup("state", "stateId") &&
    !needsLookup("city", "cityId")
  ) {
    return { countries: [] as AddressChoiceApi[], states: [] as AddressChoiceApi[], cities: [] as AddressChoiceApi[] };
  }

  const countries = needsLookup("country", "countryId")
    ? await getAddressCountryChoices()
    : [];
  const states: AddressChoiceApi[] = [];
  if (needsLookup("state", "stateId")) {
    const countryIds = new Set<number>();
    for (const addr of addresses) {
      const countryId = addr.countryId ?? findChoiceByLabel(countries, addr.country)?.id;
      if (countryId != null) countryIds.add(Number(countryId));
    }
    if (countryIds.size) {
      for (const countryId of countryIds) {
        states.push(...(await getAddressStateChoices(countryId)));
      }
    }
  }

  const cities: AddressChoiceApi[] = [];
  if (needsLookup("city", "cityId")) {
    const stateIds = new Set<number>();
    for (const addr of addresses) {
      if (addr.city?.trim() && addr.cityId == null && addr.stateId != null) {
        stateIds.add(Number(addr.stateId));
      }
    }
    if (stateIds.size) {
      for (const stateId of stateIds) {
        cities.push(...(await getAddressCityChoices(stateId)));
      }
    }
  }

  return { countries, states, cities };
}

export async function patchMyAddressDetails(payload: AddressDetailsSubmitPayload) {
  return requestJson(MY_ADDRESS_DETAILS_URL, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function patchAdminEmployeeAddressDetails(
  employeeId: string,
  payload: AddressDetailsSubmitPayload
) {
  return requestJson<AddressDetailsResponse>(adminAddressDetailsUrl(employeeId), {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function postMyAddressDetails(payload: AddressDetailsSubmitPayload) {
  return requestJson(MY_ADDRESS_DETAILS_URL, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function toInputDate(value?: string | null) {
  if (!value) return "";
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  return value;
}

export function addressRowToEmployeeAddress(row?: EmployeeAddressRowApi | null): EmployeeProfileAddress | undefined {
  if (!row) return undefined;

  return {
    apiId: row.id ?? undefined,
    addressLine1: row.address_line1 ?? "",
    addressLine2: row.address_line2 ?? "",
    landmark: row.landmark ?? "",
    city: row.city ?? "",
    state: row.state ?? "",
    country: row.country ?? "",
    pincode: row.pincode ?? "",
    startDate: toInputDate(row.start_date),
    toDate: toInputDate(row.to_date),
    isSameAsPermanent: Boolean(row.is_same_as_permanent),
    cityId: row.city_id ?? null,
    stateId: row.state_id ?? null,
    countryId: row.country_id ?? null,
  };
}

export function addressDetailsToEmployeePatch(
  employee: Employee,
  details: AddressDetailsResponse
): Partial<Employee> {
  return {
    ...employee,
    currentAddress: addressRowToEmployeeAddress(details.current_address),
    permanentAddress: addressRowToEmployeeAddress(details.permanent_address),
  };
}

function resolveChoiceId(label: string | undefined, choices: AddressChoiceApi[], current?: number | null) {
  if (current != null && Number.isFinite(Number(current))) return Number(current);
  if (!label) return null;
  const selected = choices.find((choice) => choice.label === label);
  return selected?.id ?? undefined;
}

export function employeeAddressToSubmitRow(
  address: EmployeeProfileAddress | undefined,
  addressType: "CURRENT" | "PERMANENT",
  choices: {
    countries: AddressChoiceApi[];
    states: AddressChoiceApi[];
    cities: AddressChoiceApi[];
  },
  isSameAsPermanent = false
): AddressSubmitRow {
  return {
    id: address?.apiId ?? undefined,
    address_type: addressType,
    address_line1: address?.addressLine1 ?? "",
    address_line2: address?.addressLine2 ?? "",
    landmark: address?.landmark ?? "",
    city_id: resolveChoiceId(address?.city, choices.cities, address?.cityId),
    state_id: resolveChoiceId(address?.state, choices.states, address?.stateId),
    country_id: resolveChoiceId(address?.country, choices.countries, address?.countryId),
    pincode: address?.pincode ?? "",
    start_date: address?.startDate || null,
    to_date: address?.toDate || null,
    is_same_as_permanent: isSameAsPermanent,
  };
}
