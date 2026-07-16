import type { QueryClient } from '@tanstack/react-query';

const ROOT = ['attendance'] as const;

/** Invalidate only request-related queries (avoids refetching the whole attendance module). */
export function invalidateAttendanceRequests(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: [...ROOT, 'requests'], refetchType: 'active' });
  void qc.invalidateQueries({ queryKey: [...ROOT, 'request-stats'], refetchType: 'active' });
  void qc.invalidateQueries({ queryKey: [...ROOT, 'request-workflow'], refetchType: 'active' });
}

/** Broader invalidation — only refetch queries currently mounted in the UI. */
export function invalidateAttendanceData(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: ROOT, refetchType: 'active' });
}
