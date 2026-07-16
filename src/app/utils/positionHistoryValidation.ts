import type { PositionHistoryEntry } from '../components/employees/mockData';
import { isValidUuid } from './employeeApiMappers';

export type PositionRowFieldErrors = {
  designationId?: string;
  departmentId?: string;
  from?: string;
  to?: string;
  reportingManagerId?: string;
};

export function positionRowHasInput(row: PositionHistoryEntry): boolean {
  return Boolean(
    row.designationId?.trim() ||
      row.departmentId?.trim() ||
      row.title?.trim() ||
      row.department?.trim() ||
      row.from?.trim() ||
      row.to?.trim() ||
      row.reportingManagerId?.trim() ||
      row.reportingTo?.trim(),
  );
}

export function validatePositionHistoryClient(
  rows: PositionHistoryEntry[],
  employeeId: string,
): { rowErrors: Record<number, PositionRowFieldErrors>; message?: string } {
  const rowErrors: Record<number, PositionRowFieldErrors> = {};
  let currentCount = 0;

  rows.forEach((row, index) => {
    if (!positionRowHasInput(row)) return;

    const errors: PositionRowFieldErrors = {};
    if (!row.designationId?.trim() && !row.departmentId?.trim()) {
      errors.designationId = 'Select designation or department.';
      errors.departmentId = 'Select designation or department.';
    }
    if (!row.from?.trim()) {
      errors.from = 'From date is required.';
    }
    const isCurrent = Boolean(row.isCurrentPosition || row.to === 'Present');
    if (isCurrent) currentCount += 1;
    if (!isCurrent && row.from && row.to && row.to !== 'Present' && row.to < row.from) {
      errors.to = 'To date cannot be before from date.';
    }
    if (row.reportingManagerId?.trim() === employeeId) {
      errors.reportingManagerId = 'Employee cannot report to themselves.';
    }
    if (Object.keys(errors).length) rowErrors[index] = errors;
  });

  if (currentCount > 1) {
    return {
      rowErrors,
      message: 'Only one position can be marked as current.',
    };
  }

  const hasRowErrors = Object.keys(rowErrors).length > 0;
  return {
    rowErrors,
    message: hasRowErrors ? 'Please correct the highlighted fields.' : undefined,
  };
}

function flattenApiErrors(data: unknown, prefix = ''): string[] {
  if (!data || typeof data !== 'object') return [];
  const messages: string[] = [];
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (typeof item === 'string') messages.push(item);
        else messages.push(...flattenApiErrors(item, path));
      });
    } else if (typeof value === 'string') {
      messages.push(value);
    } else if (value && typeof value === 'object') {
      messages.push(...flattenApiErrors(value, path));
    }
  }
  return messages;
}

export function parsePositionHistoryApiError(err: unknown): string {
  const response = (err as { response?: { data?: unknown } })?.response?.data;
  if (!response) {
    return err instanceof Error ? err.message : 'Failed to save position history.';
  }
  if (typeof response === 'object' && response !== null && 'detail' in response) {
    const detail = (response as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
  }
  const messages = flattenApiErrors(response);
  return messages[0] ?? 'Failed to save position history.';
}

export function positionHistorySnapshot(rows: PositionHistoryEntry[]): string {
  return JSON.stringify(
    rows.map((row) => ({
      id: row.id,
      designationId: row.designationId ?? '',
      departmentId: row.departmentId ?? '',
      from: row.from ?? '',
      to: row.isCurrentPosition || row.to === 'Present' ? 'Present' : row.to ?? '',
      reportingManagerId: row.reportingManagerId ?? '',
      isCurrentPosition: Boolean(row.isCurrentPosition || row.to === 'Present'),
    })),
  );
}

export function positionRowChanged(
  row: PositionHistoryEntry,
  baseline?: PositionHistoryEntry,
): boolean {
  if (!baseline) return true;
  return positionHistorySnapshot([row]) !== positionHistorySnapshot([baseline]);
}

export function isPersistedPositionId(id: string | undefined): boolean {
  return Boolean(id && isValidUuid(id));
}
