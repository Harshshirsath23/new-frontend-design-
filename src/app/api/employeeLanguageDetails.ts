import api, { unwrap } from '../../api/client';
import { Employee } from '../components/employees/mockData';

export interface LanguageMasterOption {
  id: number;
  code?: string | null;
  label: string;
  is_active?: boolean;
}

export interface LanguageProficiencyMasterOption {
  id: number;
  code?: string | null;
  label: string;
  level_order?: number;
  is_active?: boolean;
}

export interface EmployeeLanguageDetailApi {
  id?: string | null;
  language_id?: number | null;
  language?: string | null;
  proficiency_level_id?: number | null;
  proficiency_level?: string | null;
  read_proficiency_id?: number | null;
  read_proficiency?: string | null;
  write_proficiency_id?: number | null;
  write_proficiency?: string | null;
  speak_proficiency_id?: number | null;
  speak_proficiency?: string | null;
  can_read?: boolean;
  can_write?: boolean;
  can_speak?: boolean;
  is_mother_tongue?: boolean;
}

export type EmployeeLanguageRow = NonNullable<Employee['languages']>[number] & {
  id?: string | null;
  apiId?: string | null;
  languageId?: number | null;
  proficiencyLevelId?: number | null;
  readProficiencyId?: number | null;
  writeProficiencyId?: number | null;
  speakProficiencyId?: number | null;
  isMotherTongue?: boolean;
};

export interface LanguageDetailsSubmitPayload {
  language_details: Array<{
    id?: string | null;
    language_id?: number | null;
    language?: string | null;
    proficiency_level_id?: number | null;
    proficiency_level?: string | null;
    read_proficiency_id?: number | null;
    write_proficiency_id?: number | null;
    speak_proficiency_id?: number | null;
    can_read: boolean;
    can_write: boolean;
    can_speak: boolean;
    is_mother_tongue?: boolean;
  }>;
  remarks?: string;
}

interface LanguageDetailsResponse {
  language_details?: EmployeeLanguageDetailApi[];
}

type MasterListApiResponse<T> =
  | T[]
  | { results?: T[]; data?: T[] | { results?: T[] } };

function normalizeMasterList<T>(data: MasterListApiResponse<T>): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  return data.results ?? data.data?.results ?? [];
}

function labelFromMaster(value: unknown) {
  if (!value || typeof value !== 'object') return value == null ? '' : String(value);
  const record = value as { label?: unknown; name?: unknown; code?: unknown };
  return String(record.label ?? record.name ?? record.code ?? '');
}

function idFromMaster(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const record = value as { id?: unknown };
  return typeof record.id === 'number' ? record.id : null;
}

function languageLabel(row: EmployeeLanguageDetailApi) {
  return labelFromMaster(row.language) || '';
}

function proficiencyLabel(row: EmployeeLanguageDetailApi) {
  return (
    labelFromMaster(row.proficiency_level) ||
    labelFromMaster(row.read_proficiency) ||
    labelFromMaster(row.write_proficiency) ||
    labelFromMaster(row.speak_proficiency) ||
    ''
  );
}

function proficiencyId(row: EmployeeLanguageDetailApi) {
  return (
    row.proficiency_level_id ??
    row.read_proficiency_id ??
    row.write_proficiency_id ??
    row.speak_proficiency_id ??
    idFromMaster(row.proficiency_level) ??
    idFromMaster(row.read_proficiency) ??
    idFromMaster(row.write_proficiency) ??
    idFromMaster(row.speak_proficiency)
  );
}

export async function getMyLanguageDetails() {
  const data = await unwrap<LanguageDetailsResponse>(
    await api.get('/employee/my-language-details/'),
  );
  return data.language_details ?? [];
}

export async function postMyLanguageDetails(payload: LanguageDetailsSubmitPayload) {
  return unwrap(await api.post('/employee/my-language-details/', payload));
}

export async function patchMyLanguageDetails(payload: LanguageDetailsSubmitPayload) {
  return unwrap(await api.patch('/employee/my-language-details/', payload));
}

export async function getEmployeeLanguageDetails(employeeId: string) {
  const data = await unwrap<LanguageDetailsResponse>(
    await api.get(`/admin/employees/${employeeId}/language-details/`),
  );
  return data.language_details ?? [];
}

export async function patchEmployeeLanguageDetails(
  employeeId: string,
  payload: LanguageDetailsSubmitPayload,
) {
  const data = await unwrap<LanguageDetailsResponse>(
    await api.patch(`/admin/employees/${employeeId}/language-details/`, payload),
  );
  return data.language_details ?? [];
}

const MASTER_LIST_PARAMS = { is_active: true, page: 1, page_size: 200 };

export async function getLanguageChoices() {
  const data = await unwrap<MasterListApiResponse<LanguageMasterOption>>(
    await api.get('/masters/misc/languages/', { params: MASTER_LIST_PARAMS }),
  );
  return normalizeMasterList(data);
}

export async function getLanguageProficiencyChoices() {
  const data = await unwrap<MasterListApiResponse<LanguageProficiencyMasterOption>>(
    await api.get('/masters/misc/proficiency-levels/', { params: MASTER_LIST_PARAMS }),
  );
  return normalizeMasterList(data);
}

export function languageDetailsToEmployeeRows(rows: EmployeeLanguageDetailApi[]): EmployeeLanguageRow[] {
  return rows.map((row) => ({
    id: row.id ?? undefined,
    apiId: row.id ?? undefined,
    language: languageLabel(row),
    proficiency: proficiencyLabel(row),
    canRead: Boolean(row.can_read),
    canWrite: Boolean(row.can_write),
    canSpeak: Boolean(row.can_speak),
    languageId: row.language_id ?? idFromMaster(row.language),
    proficiencyLevelId: proficiencyId(row),
    readProficiencyId: row.read_proficiency_id ?? null,
    writeProficiencyId: row.write_proficiency_id ?? null,
    speakProficiencyId: row.speak_proficiency_id ?? null,
    isMotherTongue: Boolean(row.is_mother_tongue),
  }));
}

function resolveMasterId<T extends { id: number; label: string; code?: string | null }>(
  value: string,
  records: T[],
  current?: number | null,
) {
  if (current != null) {
    const currentRecord = records.find((record) => record.id === current);
    if (currentRecord) return current;
  }
  const normalizedValue = value.trim().toLowerCase();
  if (!normalizedValue) return current ?? null;
  const selected = records.find(
    (record) =>
      record.label.trim().toLowerCase() === normalizedValue ||
      String(record.code ?? '').trim().toLowerCase() === normalizedValue,
  );
  return selected?.id ?? current ?? null;
}

export function syncLanguageRowMasterIds(
  row: EmployeeLanguageRow,
  masters: {
    languages: LanguageMasterOption[];
    proficiencies: LanguageProficiencyMasterOption[];
  },
): EmployeeLanguageRow {
  return {
    ...row,
    languageId: resolveMasterId(row.language ?? '', masters.languages, row.languageId),
    proficiencyLevelId: resolveMasterId(
      row.proficiency ?? '',
      masters.proficiencies,
      row.proficiencyLevelId,
    ),
  };
}

export function validateLanguageRowsForSubmit(
  rows: EmployeeLanguageRow[],
  masters: {
    languages: LanguageMasterOption[];
    proficiencies: LanguageProficiencyMasterOption[];
  },
): void {
  if (!masters.proficiencies.length) {
    throw new Error(
      'No active language proficiency masters found. Ask HR to configure Language Proficiency master data.',
    );
  }

  const inputRows = rows.filter((row) => Boolean(row.language?.trim()));
  for (const row of inputRows) {
    const synced = syncLanguageRowMasterIds(row, masters);
    if (!synced.languageId) {
      throw new Error(`Language "${row.language}" must match an active language master.`);
    }
    if (!synced.proficiency?.trim()) {
      throw new Error(`Select a proficiency level for "${row.language}".`);
    }
    if (!synced.proficiencyLevelId) {
      const options = masters.proficiencies.map((item) => item.label).join(', ');
      throw new Error(
        `Proficiency "${row.proficiency}" for "${row.language}" must match an active language proficiency master. Valid options: ${options}.`,
      );
    }
  }
}

export function employeeLanguageRowsToPayload(
  rows: EmployeeLanguageRow[],
  masters: {
    languages: LanguageMasterOption[];
    proficiencies: LanguageProficiencyMasterOption[];
  },
): LanguageDetailsSubmitPayload {
  return {
    language_details: rows.map((row) => {
      const synced = syncLanguageRowMasterIds(row, masters);
      const languageId = synced.languageId;
      const proficiencyLevelId = synced.proficiencyLevelId;
      const readProficiencyId = row.canRead
        ? proficiencyLevelId ?? row.readProficiencyId ?? null
        : null;
      const writeProficiencyId = row.canWrite
        ? proficiencyLevelId ?? row.writeProficiencyId ?? null
        : null;
      const speakProficiencyId = row.canSpeak
        ? proficiencyLevelId ?? row.speakProficiencyId ?? null
        : null;

      return {
        id: row.apiId ?? row.id ?? undefined,
        language_id: languageId,
        language: row.language || null,
        proficiency_level_id: proficiencyLevelId,
        proficiency_level: proficiencyLevelId ? synced.proficiency || null : null,
        read_proficiency_id: readProficiencyId,
        write_proficiency_id: writeProficiencyId,
        speak_proficiency_id: speakProficiencyId,
        can_read: Boolean(row.canRead),
        can_write: Boolean(row.canWrite),
        can_speak: Boolean(row.canSpeak),
        is_mother_tongue: Boolean(row.isMotherTongue),
      };
    }),
  };
}

export function languageRowHasInput(row: EmployeeLanguageRow): boolean {
  return Boolean(row.language?.trim());
}
