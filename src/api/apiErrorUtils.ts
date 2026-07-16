export type HrmsApiError = Error & { responseData?: unknown };

function humanizeApiField(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function firstValidationMessage(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = firstValidationMessage(item);
      if (message) return message;
    }
    return undefined;
  }
  if (value && typeof value === 'object') {
    for (const nested of Object.values(value as Record<string, unknown>)) {
      const message = firstValidationMessage(nested);
      if (message) return message;
    }
  }
  return undefined;
}

export function formatFieldErrorsRecord(errors: Record<string, unknown>): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(errors)) {
    if (['message', 'error', 'errors'].includes(key)) continue;
    const label = humanizeApiField(key);
    const message = firstValidationMessage(value);
    if (message) {
      lines.push(key === 'detail' ? message : `${label}: ${message}`);
      continue;
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nested = formatFieldErrorsRecord(value as Record<string, unknown>);
      if (nested) {
        lines.push(key === 'detail' ? nested : `${label}: ${nested.replace(/\n/g, '; ')}`);
      }
    }
  }
  return lines.join('\n');
}

function collectFieldErrorsFromRecord(
  source: Record<string, unknown>,
  into: Record<string, string>,
): void {
  for (const [key, value] of Object.entries(source)) {
    if (['detail', 'message', 'error', 'errors'].includes(key)) continue;
    const message = firstValidationMessage(value);
    if (message) {
      into[key] = message;
      continue;
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      collectFieldErrorsFromRecord(value as Record<string, unknown>, into);
    }
  }
}

export function formatHrmsApiErrorMessage(
  data: unknown,
  fallback = 'Something went wrong',
): string {
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (!data || typeof data !== 'object') return fallback;

  const record = data as Record<string, unknown>;

  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message.trim();
  }
  if (typeof record.detail === 'string' && record.detail.trim()) {
    return record.detail.trim();
  }
  if (record.detail && typeof record.detail === 'object' && !Array.isArray(record.detail)) {
    const formatted = formatFieldErrorsRecord(record.detail as Record<string, unknown>);
    if (formatted) return formatted;
  }
  if (typeof record.error === 'string' && record.error.trim()) {
    return record.error.trim();
  }
  if (Array.isArray(record.detail) && record.detail.length > 0) {
    return record.detail.map(String).join('\n');
  }
  if (
    record.errors &&
    typeof record.errors === 'object' &&
    !Array.isArray(record.errors)
  ) {
    const formatted = formatFieldErrorsRecord(record.errors as Record<string, unknown>);
    if (formatted) return formatted;
  }
  if (Array.isArray(record.errors) && record.errors.length > 0) {
    return record.errors.map(String).join('\n');
  }

  const flat = formatFieldErrorsRecord(record);
  return flat || fallback;
}

export function getHrmsApiErrorData(err: unknown): unknown {
  if (err && typeof err === 'object') {
    if ('responseData' in err) {
      return (err as HrmsApiError).responseData;
    }
    if ('response' in err) {
      return (err as { response?: { data?: unknown } }).response?.data;
    }
  }
  return undefined;
}

export function resolveHrmsApiErrorMessage(
  err: unknown,
  fallback: string,
): string {
  const data = getHrmsApiErrorData(err);
  if (data) {
    const formatted = formatHrmsApiErrorMessage(data, '');
    if (formatted) return formatted;
  }
  if (err instanceof Error && err.message.trim() && err.message !== 'Something went wrong') {
    return err.message;
  }
  return fallback;
}

export function extractHrmsFieldErrors(data: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!data || typeof data !== 'object') return result;

  const record = data as Record<string, unknown>;

  if (record.errors && typeof record.errors === 'object' && !Array.isArray(record.errors)) {
    collectFieldErrorsFromRecord(record.errors as Record<string, unknown>, result);
  }

  if (record.detail && typeof record.detail === 'object' && !Array.isArray(record.detail)) {
    collectFieldErrorsFromRecord(record.detail as Record<string, unknown>, result);
  }

  if (Object.keys(result).length > 0) return result;

  collectFieldErrorsFromRecord(record, result);
  return result;
}
