import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { unwrap } from '../api/client';
import { type EmployeePortal } from '../api/employeeModuleApi';

export interface EmployeeDocumentPayload {
  documentName?: string;
  documentType?: number | string;
  documentCategory?: string;
  uploadType?: string;
  allowedFileTypes?: string[];
  mandatory?: boolean;
  displayOrder?: number;
  documentNumber?: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  document?: File;
  documentSide?: number | string;
  documentSideCode?: string;
  slotKey?: string;
  slotIndex?: number;
  slotLabel?: string;
  verificationStatus?: string;
  verification_status?: string;
}

export function useEmployeeDocumentsList(portal: EmployeePortal, employeeId: string) {
  return useQuery({
    queryKey: ['employee-documents', portal, employeeId],
    queryFn: async () => {
      const endpoint =
        portal === 'admin'
          ? `/admin/employees/${employeeId}/documents/`
          : `/employee/my-documents/`;
      const res = await api.get(endpoint);
      return unwrap<any>(res);
    },
    enabled: Boolean(employeeId),
  });
}

/** Published docs from /admin/documents (incl. bulk) for Official section. */
export function usePublishedOfficialDocuments(portal: EmployeePortal, employeeId: string) {
  return useQuery({
    queryKey: ['published-official-documents', portal, employeeId],
    queryFn: async () => {
      const { documentsApi } = await import('../api/documentsApi');
      if (portal === 'admin') {
        return documentsApi.listPublishedForEmployee(employeeId);
      }
      return documentsApi.listMyPublishedDocuments();
    },
    enabled: Boolean(employeeId),
  });
}

export function useCreateEmployeeDocument(portal: EmployeePortal, employeeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: EmployeeDocumentPayload) => {
      const formData = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          if (k === 'document' && v instanceof File) {
            formData.append(k, v);
          } else if (Array.isArray(v)) {
            v.forEach(val => formData.append(k, val));
          } else {
            formData.append(k, String(v));
          }
        }
      });
      const endpoint = portal === 'admin' 
        ? `/admin/employees/${employeeId}/documents/`
        : `/employee/my-documents/`;
      const res = await api.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return unwrap<any>(res);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employee-documents', portal, employeeId] });
    },
  });
}

export function useUpdateEmployeeDocument(portal: EmployeePortal, employeeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ documentId, payload }: { documentId: string; payload: EmployeeDocumentPayload }) => {
      const endpoint = portal === 'admin'
        ? `/admin/employees/${employeeId}/documents/${documentId}/`
        : `/employee/my-documents/?id=${documentId}`;

      // Verification / metadata-only updates: send JSON so fields persist reliably.
      // File uploads still use multipart FormData.
      const hasFile = payload.document instanceof File;
      if (!hasFile) {
        const res = await api.patch(endpoint, payload);
        return unwrap<any>(res);
      }

      const formData = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          if (k === 'document' && v instanceof File) {
            formData.append(k, v);
          } else if (Array.isArray(v)) {
            v.forEach(val => formData.append(k, String(val)));
          } else {
            formData.append(k, String(v));
          }
        }
      });
      const res = await api.patch(endpoint, formData);
      return unwrap<any>(res);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employee-documents', portal, employeeId] });
    },
  });
}

export function useDeleteEmployeeDocument(portal: EmployeePortal, employeeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (documentId: string) => {
      const endpoint = portal === 'admin'
        ? `/admin/employees/${employeeId}/documents/${documentId}/`
        : `/employee/my-documents/?id=${documentId}`;
      const res = await api.delete(endpoint);
      return unwrap<any>(res);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employee-documents', portal, employeeId] });
    },
  });
}

export function useDeleteEmployeeDocumentType(portal: EmployeePortal, employeeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (documentTypeId: number | string) => {
      const endpoint =
        portal === 'admin'
          ? `/admin/employees/${employeeId}/documents/?documentType=${documentTypeId}`
          : `/employee/my-documents/?documentType=${documentTypeId}`;
      const res = await api.delete(endpoint);
      return unwrap<any>(res);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employee-documents', portal, employeeId] });
    },
  });
}
