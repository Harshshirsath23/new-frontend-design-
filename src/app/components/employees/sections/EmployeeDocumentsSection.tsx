import { useState, useMemo, useCallback, useRef } from "react";
import { FileText, Lock, ShieldCheck, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Employee } from "../mockData";
import { useAdminSync } from "../../admin/useAdminSync";
import { EditableSectionCard, ProfileInfoField } from "../employee-details";
import { DocumentTypeModal } from "../../../modules/employees/documentTypes/DocumentTypeModal";
import { EmployeeDocumentsGrid } from "../../../modules/employees/documentTypes/EmployeeDocumentsGrid";
import type { DocumentTypeConfig } from "../../../modules/employees/documentTypes/types";
import {
  useEmployeeDocumentsList,
  usePublishedOfficialDocuments,
  useCreateEmployeeDocument,
  useUpdateEmployeeDocument,
  useDeleteEmployeeDocument,
  useDeleteEmployeeDocumentType,
} from "../../../../hooks/useEmployeeProfileDocuments";
import type { EmployeeDocumentMeta } from "../mockData";
import { resolveEmployeeDocumentViewUrl } from "../../../utils/documentUpload";
import { documentsApi } from "../../../../api/documentsApi";
import { getMasterListAll } from "../../../modules/masters/api";
import { useCustomMastersForSection } from "../../../hooks/useCustomMastersForSection";
import { CustomMasterFieldsBlock } from "../../CustomMasterFieldsBlock";

interface Props {
  employee: Employee;
  showAddButton?: boolean;
}

// Persist final-submit state per employee in localStorage
function getFinalSubmitKey(employeeId: string) {
  return `hrms_docs_final_submitted_${employeeId}`;
}

function readFinalSubmitted(employeeId: string): boolean {
  try {
    return localStorage.getItem(getFinalSubmitKey(employeeId)) === "true";
  } catch {
    return false;
  }
}

function writeFinalSubmitted(employeeId: string, value: boolean) {
  try {
    localStorage.setItem(getFinalSubmitKey(employeeId), String(value));
  } catch {
    // ignore storage errors
  }
}

export function EmployeeDocumentsSection({ employee, showAddButton = true }: Props) {
  const { handleToggleEditAccess } = useAdminSync();
  const queryClient = useQueryClient();

  // Detect admin pages (hide add-button on admin routes)
  const isAdminRoute = typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
  const portal = isAdminRoute ? "admin" : "employee";

  const documentsCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-documents",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });
  const saveCustomRef = useRef(documentsCustomMasters.save);
  saveCustomRef.current = documentsCustomMasters.save;
  const saveCustomTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleCustomSave = useCallback(() => {
    if (saveCustomTimer.current) clearTimeout(saveCustomTimer.current);
    saveCustomTimer.current = setTimeout(() => {
      void saveCustomRef.current([""]).catch(() => {
        toast.error("Failed to save custom document fields");
      });
    }, 400);
  }, []);

  // --- Backend Data ---
  const { data: listResponse, isLoading: loading } = useEmployeeDocumentsList(portal, employee.id);
  const { data: publishedDocs = [], isLoading: publishedLoading } = usePublishedOfficialDocuments(
    portal,
    employee.id
  );
  // Categories marked "Show to Employee" in Document Category Master → tabs next to Personal
  const employeeCategoriesQ = useQuery({
    queryKey: ["masters", "DocumentCategory", "employee-visible-tabs"],
    queryFn: () => getMasterListAll("DocumentCategory", { is_active: "true" }),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const employeeVisibleCategories = useMemo(() => {
    return (employeeCategoriesQ.data?.results ?? [])
      .filter((row: any) => Boolean(row.show_to_employee ?? row.showToEmployee))
      .map((row: any) => ({
        id: String(row.code ?? row.id),
        label: String(row.label ?? row.name ?? row.code ?? ""),
      }))
      .filter((c) => c.label);
  }, [employeeCategoriesQ.data?.results]);
  const createDocument = useCreateEmployeeDocument(portal, employee.id);
  const updateDocument = useUpdateEmployeeDocument(portal, employee.id);
  const deleteDocument = useDeleteEmployeeDocument(portal, employee.id);
  const deleteDocumentType = useDeleteEmployeeDocumentType(portal, employee.id);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<DocumentTypeConfig | null>(null);
  const isEditable = employee.editableSections?.includes("employee-documents");

  // --- Map Backend Response to Grid Format ---
  const { documentTypes, docs } = useMemo(() => {
    const mappedTypes: DocumentTypeConfig[] = [];
    const mappedDocs: Partial<Record<string, EmployeeDocumentMeta>> = {};

    listResponse?.documentGroups?.forEach((group: any) => {
      const typeId = group.documentType; // DocumentType PK
      const sidesRequired = String(group.sidesRequired || "").toUpperCase();
      const rawUpload = String(group.uploadType || "").toUpperCase();
      const uploadType =
        rawUpload === "FRONT_BACK" ||
        rawUpload === "FRONT_AND_BACK" ||
        sidesRequired === "BOTH"
          ? "frontBack"
          : rawUpload === "MULTIPLE"
            ? "multiple"
            : "single";

      const groupDocs = Array.isArray(group.documents) ? group.documents : [];
      const uploadedDocs = groupDocs.filter(
        (doc: any) => doc?.fileName || doc?.file_name || doc?.fileUrl || doc?.file_url
      );
      const isVerified =
        uploadedDocs.length > 0 &&
        uploadedDocs.every((doc: any) => {
          const status = String(
            doc.verificationStatus || doc.verification_status || ""
          ).toUpperCase();
          return status === "VERIFIED";
        });

      mappedTypes.push({
        id: typeId,
        documentName: group.documentTypeLabel,
        category: group.documentCategory || "General",
        uploadType,
        allowedFileTypes: (group.allowedFileTypes || []).map((t: string) => t.toLowerCase()),
        mandatory: group.isMandatory,
        allowEmployeeEdit: true,
        displayOrder: group.displayOrder || 100,
        status: "Active",
        needsVerification: group.needsVerification,
        isVerified: Boolean(group.isVerified) || isVerified,
      });

      // Map documents
      groupDocs.forEach((doc: any) => {
         let storageKey = typeId; // single
         if (uploadType === 'frontBack') {
           const side = String(doc.documentSideCode || '').toUpperCase();
           storageKey = side === 'FRONT' ? `${typeId}_front` : side === 'BACK' ? `${typeId}_back` : typeId;
         } else if (uploadType === 'multiple') {
           // slots are FILE_1, FILE_2, etc
           // backend slotIndex is 1-indexed. frontend is 0-indexed.
           const idx = doc.slotIndex ? (doc.slotIndex - 1) : 0;
           storageKey = `${typeId}_${idx}`;
         }

         mappedDocs[storageKey] = {
           id: doc.id,
           fileName: doc.fileName || doc.documentName,
           dataUrl:
             resolveEmployeeDocumentViewUrl({
               portal,
               employeeId: employee.id,
               documentId: doc.id,
               viewUrl: doc.viewUrl,
               fileUrl: doc.fileUrl,
             }) || "",
           uploadedAt: doc.createdAt,
           sizeBytes: doc.fileSizeBytes || 0,
           verificationStatus: doc.verificationStatus || doc.verification_status,
         };
      });
    });

    // Merge published admin/bulk docs by Document Category (view-only, emp-mapped).
    publishedDocs.forEach((doc: any) => {
      const typeId = `published_${doc.id}`;
      const categoryLabel =
        doc.category_label || doc.category || "Documents";

      mappedTypes.push({
        id: typeId,
        documentName: doc.document_name || doc.original_file_name || categoryLabel,
        category: categoryLabel,
        uploadType: "single",
        allowedFileTypes: ["pdf", "jpg", "png", "doc", "docx"],
        mandatory: false,
        allowEmployeeEdit: false,
        displayOrder: 10,
        status: "Active",
        isSystem: true,
      });

      mappedDocs[typeId] = {
        id: String(doc.id),
        fileName: doc.original_file_name || doc.document_name || "document",
        dataUrl:
          portal === "admin"
            ? documentsApi.getDownloadUrl(String(doc.id), false)
            : documentsApi.getEmployeePublishedDownloadUrl(String(doc.id), false),
        uploadedAt: doc.published_at || doc.created_at,
        sizeBytes: doc.file_size || 0,
      };
    });

    mappedTypes.sort((a, b) => a.displayOrder - b.displayOrder);
    return { documentTypes: mappedTypes, docs: mappedDocs };
  }, [listResponse, publishedDocs, portal, employee.id]);

  // Extract IDs for the modal
  const existingIds = useMemo(() => documentTypes.map((t) => t.id), [documentTypes]);

  // --- Final Submit lock state ---
  const [finalSubmitted, setFinalSubmitted] = useState<boolean>(() =>
    readFinalSubmitted(employee.id)
  );
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [showUnlockConfirm, setShowUnlockConfirm] = useState(false);

  const isAdminView = showAddButton;
  const canEdit = isAdminView ? true : !!isEditable && !finalSubmitted;

  // Handles adding/updating a document type structure from the modal
  const handleSaveType = async (
    config: DocumentTypeConfig,
    files: File | File[] | { front: File | null; back: File | null } | null
  ) => {
    // Determine the payload to send to the backend
    const basePayload = {
      documentName: config.documentName,
      documentCategory: config.category,
      uploadType: config.uploadType === 'frontBack' ? 'FRONT_BACK' : config.uploadType === 'multiple' ? 'MULTIPLE' : 'SINGLE',
      allowedFileTypes: config.allowedFileTypes,
      mandatory: config.mandatory,
      displayOrder: config.displayOrder,
    };

    const toastId = toast.loading("Saving document type...");
    try {
      if (files) {
        // Create documents directly
        if (config.uploadType === "single" && files instanceof File) {
          await createDocument.mutateAsync({ ...basePayload, document: files });
        } else if (config.uploadType === "frontBack" && !(files instanceof File) && !Array.isArray(files)) {
          if (files.front) {
            await createDocument.mutateAsync({
              ...basePayload,
              document: files.front,
              documentSideCode: "FRONT",
            } as any);
          }
          if (files.back) {
            await createDocument.mutateAsync({
              ...basePayload,
              document: files.back,
              documentSideCode: "BACK",
            } as any);
          }
        } else if (config.uploadType === "multiple" && Array.isArray(files)) {
          for (let i = 0; i < files.length; i++) {
            await createDocument.mutateAsync({ ...basePayload, document: files[i] });
          }
        }
      } else {
        // Just create an empty slot (the backend will create the type if it doesn't exist)
        await createDocument.mutateAsync(basePayload);
      }
      
      toast.success("Document added successfully", { id: toastId });
      setEditingType(null);
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to add document type", { id: toastId });
    }
  };

  // Handles when Grid computes new docs after deletion
  const handleDocsChange = async (updatedDocs: typeof docs) => {
    // Find what was deleted by comparing old docs and new docs
    const oldKeys = Object.keys(docs);
    const newKeys = Object.keys(updatedDocs);
    const deletedKeys = oldKeys.filter((k) => !newKeys.includes(k));

    for (const key of deletedKeys) {
      const docId = docs[key]?.id;
      if (docId) {
        try {
          await deleteDocument.mutateAsync(String(docId));
          toast.success("Document removed");
        } catch (err: any) {
          toast.error(err.message || "Failed to remove document");
          // Re-fetch to rollback UI state
          queryClient.invalidateQueries({ queryKey: ["employee-documents", portal, employee.id] });
        }
      }
    }
  };

  const handleRemoveType = async (type: DocumentTypeConfig) => {
    if (String(type.id).startsWith("published_")) {
      toast.error("Published documents can only be managed from the Documents module.");
      return;
    }
    if (!window.confirm(`Remove document type "${type.documentName}"?`)) return;

    const typeId = String(type.id);
    if (!/^\d+$/.test(typeId)) {
      toast.error("Cannot remove this document type yet. Save it first, then try again.");
      return;
    }

    try {
      await deleteDocumentType.mutateAsync(typeId);
      toast.success(`Removed document type "${type.documentName}"`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove document type");
    }
  };

  const handleVerifyType = async (type: DocumentTypeConfig, verified: boolean) => {
    if (!isAdminRoute) return;
    if (!type.mandatory) {
      toast.error("Only required documents can be verified.");
      return;
    }

    
    const typeId = String(type.id);
    const related = Object.entries(docs).filter(([key, meta]) => {
      if (!meta?.id || !meta.fileName) return false;
      return key === typeId || key.startsWith(`${typeId}_`);
    });

    if (related.length === 0) {
      toast.error("Upload a file before verifying this document.");
      return;
    }

    const toastId = toast.loading(verified ? "Verifying document..." : "Removing verification...");
    try {
      for (const [, meta] of related) {
        await updateDocument.mutateAsync({
          documentId: String(meta!.id),
          payload: {
            verificationStatus: verified ? "VERIFIED" : "PENDING",
          },
        });
      }
      toast.success(verified ? "Document verified" : "Verification removed", { id: toastId });
    } catch (err: any) {
      toast.error(err?.message || "Failed to update verification", { id: toastId });
    }
  };

  const handleFinalSubmit = () => {
    setFinalSubmitted(true);
    writeFinalSubmitted(employee.id, true);
    setConfirmChecked(false);
    toast.success("Documents submitted. Sections are now locked. Contact HR to make changes.");
  };

  const handleAdminUnlock = () => {
    setFinalSubmitted(false);
    writeFinalSubmitted(employee.id, false);
    setShowUnlockConfirm(false);
    toast.success("Document sections unlocked for employee.");
  };

  return (
    <div className="space-y-5 pb-24">
      <div>
        <h2 className="text-lg font-bold text-foreground">Employee Documents</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Upload and manage personal documents for {employee.name}
        </p>
      </div>

      {/* ── Final Submitted Lock Banner (non-admin view) ── */}
      {finalSubmitted && !isAdminView && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-500/25 dark:bg-amber-500/10 px-5 py-4">
          <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
              Documents Locked
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 leading-relaxed">
              Your documents have been submitted and are now locked for review. Contact HR/Admin if you need to make changes.
            </p>
          </div>
        </div>
      )}

      {/* ── Admin: Unlock Option ── */}
      {finalSubmitted && isAdminView && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-500/25 dark:bg-blue-500/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">
              Employee has submitted documents — sections are locked.
            </p>
          </div>
          {!showUnlockConfirm ? (
            <button
              type="button"
              onClick={() => setShowUnlockConfirm(true)}
              className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-300 dark:border-blue-500/40 bg-white dark:bg-blue-500/15 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition-colors"
            >
              Unlock Sections
            </button>
          ) : (
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">Confirm unlock?</span>
              <button
                type="button"
                onClick={handleAdminUnlock}
                className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors"
              >
                Yes, Unlock
              </button>
              <button
                type="button"
                onClick={() => setShowUnlockConfirm(false)}
                className="px-2.5 py-1 rounded-md border border-border text-xs font-bold text-muted-foreground hover:bg-secondary transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── General Document Management Card ── */}
      <EditableSectionCard
        title="Document Management"
        icon={FileText}
        sectionId="employee-documents"
        canEmployeeEdit={isEditable}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "employee-documents", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={false}
        onSave={() => { }}
        onCancel={() => { }}
        headerExtra={showAddButton && !isAdminRoute ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setEditingType(null); setModalOpen(true); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-bold hover:bg-secondary transition-colors"
            >
              Add New Document
            </button>
          </div>
        ) : null}
      >
        {loading || publishedLoading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <span className="ml-3 text-sm text-muted-foreground font-medium">Loading documents...</span>
          </div>
        ) : (
          <EmployeeDocumentsGrid
            documentTypes={documentTypes}
            docs={docs}
            isEditing={canEdit}
            onChange={handleDocsChange}
            employeeVisibleCategories={employeeVisibleCategories}
            showTypeControls={showAddButton && !isAdminRoute}
            showVerificationControls={isAdminRoute}
            onVerifyChange={handleVerifyType}
            onEditType={(type) => {
              if (String(type.id).startsWith("published_")) return;
              setEditingType(type);
              setModalOpen(true);
            }}
            onRemoveType={handleRemoveType}
            onUploadFile={async (file, docName, storageKey, typeConfig) => {
              const uploadType =
                typeConfig.uploadType === "frontBack"
                  ? "FRONT_BACK"
                  : typeConfig.uploadType === "multiple"
                    ? "MULTIPLE"
                    : "SINGLE";

              const payload: any = {
                documentName: docName,
                documentCategory: typeConfig.category,
                uploadType,
                allowedFileTypes: (typeConfig.allowedFileTypes || []).map((t) =>
                  String(t).toUpperCase()
                ),
                mandatory: !!typeConfig.mandatory,
                displayOrder: typeConfig.displayOrder ?? 100,
                document: file,
              };

              // DocumentType PKs are integers (and may also be stringified). New modal drafts use slugs.
              const typeId = typeConfig.id;
              if (typeId != null && /^\d+$/.test(String(typeId))) {
                payload.documentType = Number(typeId);
              }

              if (typeConfig.uploadType === "frontBack") {
                payload.documentSideCode = storageKey.endsWith("_front") ? "FRONT" : "BACK";
                payload.slotKey = payload.documentSideCode;
              } else if (typeConfig.uploadType === "multiple") {
                const match = storageKey.match(/_(\d+)$/);
                if (match) {
                  const slotIndex = Number(match[1]) + 1; // frontend 0-based → backend 1-based
                  payload.slotIndex = slotIndex;
                  payload.slotKey = `FILE_${slotIndex}`;
                }
              }

              // Prefer PATCH when this slot already has a document (also safe if create upserts).
              const existingMeta = docs[storageKey];
              const run = existingMeta?.id
                ? () =>
                    updateDocument.mutateAsync({
                      documentId: existingMeta.id as string,
                      payload,
                    })
                : () => createDocument.mutateAsync(payload);

              const res = await run();
              const dataUrl =
                resolveEmployeeDocumentViewUrl({
                  portal,
                  employeeId: employee.id,
                  documentId: res.id,
                  viewUrl: res.viewUrl,
                  fileUrl: res.fileUrl,
                }) ||
                (portal === "admin"
                  ? `/admin/employees/${employee.id}/documents/${res.id}/file/`
                  : `/employee/my-documents/${res.id}/file/`);
              return { dataUrl, id: res.id };
            }}
          />
        )}
        {documentsCustomMasters.definitions.some(
          (d) => (d.subsection || "general") === "document-management",
        ) ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 pt-4 border-t border-border">
            <CustomMasterFieldsBlock
              custom={documentsCustomMasters}
              Field={ProfileInfoField}
              editing={canEdit || isAdminRoute}
              subsection="document-management"
              onChanged={scheduleCustomSave}
            />
          </div>
        ) : null}
      </EditableSectionCard>

      {/* ── Final Submit Banner (only in employee self-view, not already submitted) ── */}
      {!isAdminView && !finalSubmitted && (
        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="flex items-start gap-3 px-5 py-4 border-b border-border/60 bg-secondary/25">
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-foreground">Final Document Submission</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                Once you submit, all personal document sections will be locked. You will not be able to upload or edit documents without HR approval.
              </p>
            </div>
          </div>
          <div className="px-5 py-4 space-y-4">
            {documentsCustomMasters.definitions.some(
              (d) => (d.subsection || "general") === "final-document-submission",
            ) ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <CustomMasterFieldsBlock
                  custom={documentsCustomMasters}
                  Field={ProfileInfoField}
                  editing={canEdit}
                  subsection="final-document-submission"
                  onChanged={scheduleCustomSave}
                />
              </div>
            ) : null}
            <label className="flex items-start gap-3 cursor-pointer group select-none">
              <div className="mt-0.5 flex-shrink-0">
                <input
                  type="checkbox"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary focus:ring-primary"
                  id="final-submit-confirm"
                />
              </div>
              <span className="text-sm text-foreground leading-snug">
                I understand that I <span className="font-bold">cannot directly edit</span> my documents after final submission. I have reviewed all uploaded documents and they are accurate.
              </span>
            </label>

            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                disabled={!confirmChecked}
                onClick={handleFinalSubmit}
                className={[
                  "inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold transition-all",
                  confirmChecked
                    ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                    : "bg-secondary text-muted-foreground cursor-not-allowed opacity-60",
                ].join(" ")}
              >
                <Lock className="w-4 h-4" />
                Final Submit
              </button>
            </div>
          </div>
        </div>
      )}

      <DocumentTypeModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditingType(null);
        }}
        initial={editingType}
        existingIds={existingIds}
        onSave={handleSaveType}
        isAdminRoute={isAdminRoute}
      />
    </div>
  );
}
