import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Label } from "../../../components/ui/label";
import { Input } from "../../../components/ui/input";
import { Paperclip, Plus, X } from "lucide-react";
import {
  UPLOAD_TYPE_OPTIONS,
  type DocumentTypeConfig,
  type DocumentUploadType,
  slugifyDocumentId,
} from "./types";
import { useMasterCreate, useMasterList } from "../../masters/hooks";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: DocumentTypeConfig | null;
  existingIds: string[];
  onSave: (config: DocumentTypeConfig, files: File | File[] | { front: File | null; back: File | null } | null) => void;
  isAdminRoute?: boolean;
}

// ---------------------------------------------------------------------------
// TODO: replace these with data fetched from the master API once it's wired
// up (e.g. GET /master/document-names, GET /master/document-categories).
// Keeping them as local constants for now so the dropdowns have something
// to render; the "Other" option lets users enter a value that isn't in the
// list yet.
// ---------------------------------------------------------------------------
const OTHER_VALUE = "__other__";


const DOCUMENT_CATEGORY_OPTIONS = [
  "Personal",
];

const emptyForm = (): Pick<DocumentTypeConfig, "id" | "documentName" | "category" | "uploadType"> & {
  id: string;
} => ({
  id: "",
  documentName: "",
  category: "Personal",
  uploadType: "single",
});

// Match by label text instead of the raw value, since the exact string
// values in types.ts may differ from what's assumed here.
const singleOpt = UPLOAD_TYPE_OPTIONS.find((o) => o.label.toLowerCase().includes("single"));
const frontBackOpt = UPLOAD_TYPE_OPTIONS.find((o) => o.label.toLowerCase().includes("front"));
const multipleOpt = UPLOAD_TYPE_OPTIONS.find((o) => o.label.toLowerCase().includes("multiple"));

/** Aadhaar / Aadhar must always use Front & Back upload type. */
function isAadhaarDocumentName(name: string): boolean {
  const normalized = name.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("aadhaar") ||
    normalized.includes("aadhar") ||
    normalized === "adhar" ||
    normalized.includes("adharcard")
  );
}

// Helper: is the given value present in a known options list? If not (e.g.
// editing an existing config whose value came from elsewhere), fall back to
// the "Other" branch so the value isn't silently lost.
const isKnownOption = (value: string, options: string[]) => options.includes(value);

export function DocumentTypeModal({ open, onOpenChange, initial, existingIds, onSave, isAdminRoute }: Props) {
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState<string | null>(null);

  const { mutateAsync: createMaster } = useMasterCreate("EmployeeDocumentName", { page_size: 100 });
  const { data: docNamesData } = useMasterList("EmployeeDocumentName", { page_size: 100 });

  const masterNames = docNamesData?.results?.map((r: any) => r.name || r.label) || [];
  const allDynamicOptions = Array.from(new Set([...masterNames]));

  // We no longer filter them out; instead we show them as disabled in the dropdown
  // so the user knows they exist but are already added.
  const dynamicDocumentNameOptions = allDynamicOptions;

  // Track whether Document Name / Category are in "custom text" mode
  // (i.e. the "Other" option was chosen in the dropdown).
  const [nameIsCustom, setNameIsCustom] = useState(false);
  const [categoryIsCustom, setCategoryIsCustom] = useState(false);

  // Upload state — only the relevant one is used depending on uploadType
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [multipleFiles, setMultipleFiles] = useState<File[]>([]);

  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);
  const multiInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        id: initial.id,
        documentName: initial.documentName,
        category: initial.category,
        uploadType: initial.uploadType,
      });
      setNameIsCustom(!isKnownOption(initial.documentName, dynamicDocumentNameOptions));
      setCategoryIsCustom(!isKnownOption(initial.category, DOCUMENT_CATEGORY_OPTIONS));
    } else {
      const empty = emptyForm();
      setForm({
        ...empty,
        category: "Personal",
      });
      setNameIsCustom(false);
      setCategoryIsCustom(false);
    }
    setError(null);
    setSingleFile(null);
    setFrontFile(null);
    setBackFile(null);
    setMultipleFiles([]);
  }, [open, initial, dynamicDocumentNameOptions.length, isAdminRoute]);

  const resetFiles = () => {
    setSingleFile(null);
    setFrontFile(null);
    setBackFile(null);
    setMultipleFiles([]);
  };

  const forceFrontBack = isAadhaarDocumentName(form.documentName);
  const frontBackValue = (frontBackOpt?.value || "frontBack") as DocumentUploadType;

  // Keep Aadhaar locked to Front & Back whenever the name matches.
  useEffect(() => {
    if (!open || !forceFrontBack) return;
    if (form.uploadType === frontBackValue) return;
    setForm((f) => ({ ...f, uploadType: frontBackValue }));
    resetFiles();
  }, [open, forceFrontBack, form.uploadType, frontBackValue]);

  const addMultipleFile = (file: File | undefined) => {
    if (!file) return;
    setMultipleFiles((prev) => [...prev, file]);
    if (multiInputRef.current) multiInputRef.current.value = "";
  };

  const removeMultipleFile = (idx: number) => {
    setMultipleFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!form.documentName.trim()) {
      setError("Document name is required");
      return;
    }
    if (!form.category.trim()) {
      setError("Document category is required");
      return;
    }
    const id = initial?.id || slugifyDocumentId(form.documentName);
    if (!id) {
      setError("Could not generate document key — use a valid name");
      return;
    }
    // We no longer block existing IDs. If the user selects an existing document,
    // we will update it instead of creating a duplicate.

    if (nameIsCustom && !isKnownOption(form.documentName.trim(), dynamicDocumentNameOptions)) {
      try {
        await createMaster({ 
          code: id,
          name: form.documentName.trim(),
          category: form.category.trim(),
          upload_type: form.uploadType === "frontBack" ? "FRONT_BACK" : form.uploadType === "multiple" ? "MULTIPLE" : "SINGLE",
          is_active: true
        });
      } catch (err) {
        console.error("Failed to create document name master:", err);
      }
    }

    const masterRecord = docNamesData?.results?.find(
      (r: any) => (r.name || r.label) === form.documentName.trim()
    );
    const masterRequired = Boolean(
      masterRecord?.is_required ?? masterRecord?.isRequired ?? false
    );
    const resolvedUploadType = isAadhaarDocumentName(form.documentName.trim())
      ? frontBackValue
      : form.uploadType;

    // Keep the rest of the config as it was set on the admin side;
    // this modal no longer edits these fields.
    const config: DocumentTypeConfig = initial
      ? {
          ...initial,
          id,
          documentName: form.documentName.trim(),
          category: form.category.trim(),
          uploadType: resolvedUploadType,
          mandatory: masterRecord ? masterRequired : initial.mandatory,
        }
      : {
          id,
          documentName: form.documentName.trim(),
          category: form.category.trim(),
          uploadType: resolvedUploadType,
          allowedFileTypes: ["pdf", "jpg", "png", "doc", "docx"],
          mandatory: masterRequired,
          allowEmployeeEdit: true,
          displayOrder: 999,
          status: "Active",
        };

    let files: File | File[] | { front: File | null; back: File | null } | null = null;
    if (resolvedUploadType === singleOpt?.value) {
      files = singleFile;
    } else if (resolvedUploadType === frontBackOpt?.value || resolvedUploadType === "frontBack") {
      files = { front: frontFile, back: backFile };
    } else if (resolvedUploadType === multipleOpt?.value) {
      files = multipleFiles;
    }

    onSave(config, files);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit Document Type" : "Add New Document Type"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error ? <p className="text-sm text-destructive font-medium">{error}</p> : null}

          {/* Document Name — dropdown sourced from master API, with a
              manual-entry fallback for values not yet in the list. */}
          <div className="space-y-1.5">
            <Label>Document Name</Label>
            {!nameIsCustom ? (
              <select
                value={isKnownOption(form.documentName, dynamicDocumentNameOptions) ? form.documentName : ""}
                onChange={(e) => {
                  if (e.target.value === OTHER_VALUE) {
                    setNameIsCustom(true);
                    setForm((f) => ({ ...f, documentName: "" }));
                  } else {
                    const val = e.target.value;
                    setNameIsCustom(false);
                    const masterRecord = docNamesData?.results?.find((r: any) => (r.name || r.label) === val);
                    const lockFrontBack = isAadhaarDocumentName(val);
                    setForm((f) => {
                      const newForm = { ...f, documentName: val };
                      if (lockFrontBack) {
                        newForm.uploadType = frontBackValue;
                      } else if (masterRecord?.upload_type) {
                        newForm.uploadType =
                          masterRecord.upload_type === "FRONT_BACK" ? "frontBack" :
                          masterRecord.upload_type === "MULTIPLE" ? "multiple" :
                          "single";
                      }
                      if (masterRecord?.category) {
                        newForm.category = masterRecord.category;
                        setCategoryIsCustom(!isKnownOption(masterRecord.category, DOCUMENT_CATEGORY_OPTIONS));
                      }
                      return newForm;
                    });
                    if (lockFrontBack) resetFiles();
                  }
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="" disabled>
                  Select a document name
                </option>
                {dynamicDocumentNameOptions.map((name) => {
                  return (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  );
                })}
                <option value={OTHER_VALUE}>Other (type manually)</option>
              </select>
            ) : (
              <div className="flex items-center gap-2">
                <Input
                  value={form.documentName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const lockFrontBack = isAadhaarDocumentName(val);
                    setForm((f) => ({
                      ...f,
                      documentName: val,
                      ...(lockFrontBack ? { uploadType: frontBackValue } : {}),
                    }));
                    if (lockFrontBack && form.uploadType !== frontBackValue) resetFiles();
                  }}
                  placeholder="e.g. Driving Licence"
                  autoFocus
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setNameIsCustom(false);
                    setForm((f) => ({ ...f, documentName: "" }));
                  }}
                >
                  Choose from list
                </Button>
              </div>
            )}
          </div>

          {/* Document Category — dropdown sourced from master API, with a
              manual-entry fallback for values not yet in the list. */}
          <div className="space-y-1.5">
            <Label>Document Category</Label>
            {!categoryIsCustom ? (
              <select
                value={isKnownOption(form.category, DOCUMENT_CATEGORY_OPTIONS) ? form.category : ""}
                onChange={(e) => {
                  if (e.target.value === OTHER_VALUE) {
                    setCategoryIsCustom(true);
                    setForm((f) => ({ ...f, category: "" }));
                  } else {
                    setForm((f) => ({ ...f, category: e.target.value }));
                  }
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="" disabled>
                  Select a category
                </option>
                {DOCUMENT_CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-2">
                <Input
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="e.g. KYC, Onboarding"
                  autoFocus
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCategoryIsCustom(false);
                    setForm((f) => ({ ...f, category: "" }));
                  }}
                >
                  Choose from list
                </Button>
              </div>
            )}
          </div>



          {/* Upload Type — custom animated radio buttons */}
          <div className="space-y-2">
            <Label>Upload Type</Label>
            {forceFrontBack ? (
              <p className="text-xs text-muted-foreground">
                Aadhaar requires Front &amp; Back Side upload only.
              </p>
            ) : null}
            <div className="flex flex-col gap-2.5">
              {UPLOAD_TYPE_OPTIONS.map((opt) => {
                const checked = form.uploadType === opt.value;
                const disabled = forceFrontBack && opt.value !== frontBackValue;
                return (
                  <label
                    key={opt.value}
                    className={[
                      "flex items-center gap-2.5 text-sm select-none",
                      disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer",
                    ].join(" ")}
                  >
                    <input
                      type="radio"
                      name="uploadType"
                      className="sr-only"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => {
                        if (disabled) return;
                        setForm((f) => ({ ...f, uploadType: opt.value as DocumentUploadType }));
                        resetFiles();
                      }}
                    />
                    <span
                      className={`relative flex shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200 ease-out ${
                        checked ? "border-primary" : "border-input"
                      }`}
                      style={{ height: "18px", width: "18px" }}
                    >
                      <span
                        className={`h-2 w-2 rounded-full bg-primary transition-all duration-200 ease-out ${
                          checked ? "scale-100 opacity-100" : "scale-0 opacity-0"
                        }`}
                      />
                    </span>
                    <span className={checked ? "text-foreground font-medium" : "text-foreground"}>
                      {opt.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Upload control — behavior depends on the Upload Type selected above */}
          <div className="space-y-2">
            {form.uploadType === singleOpt?.value && (
              <div className="space-y-1.5">
                <Label>Upload File</Label>
                <div className="flex items-center gap-3">
                  <input
                    ref={singleInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => setSingleFile(e.target.files?.[0] || null)}
                  />
                  {/* Pin-style attach button */}
                  <button
                    type="button"
                    onClick={() => singleInputRef.current?.click()}
                    className="flex items-center gap-2 rounded-full border border-dashed border-input px-4 py-2 text-sm text-foreground hover:border-primary hover:text-primary transition-colors"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted">
                      <Paperclip className="h-3.5 w-3.5 rotate-45" />
                    </span>
                    {singleFile ? "Replace File" : "Attach File"}
                  </button>
                  {singleFile && (
                    <span className="flex items-center gap-1.5 text-sm text-muted-foreground truncate">
                      {singleFile.name}
                      <button
                        type="button"
                        onClick={() => setSingleFile(null)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
            )}

            {form.uploadType === frontBackOpt?.value && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Front Side</Label>
                  <input
                    ref={frontInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => setFrontFile(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    onClick={() => frontInputRef.current?.click()}
                    className="flex w-full items-center gap-2 rounded-full border border-dashed border-input px-4 py-2 text-sm text-foreground hover:border-primary hover:text-primary transition-colors"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted">
                      <Paperclip className="h-3.5 w-3.5 rotate-45" />
                    </span>
                    {frontFile ? "Replace" : "Attach Front"}
                  </button>
                  {frontFile && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                      {frontFile.name}
                      <button
                        type="button"
                        onClick={() => setFrontFile(null)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>Back Side</Label>
                  <input
                    ref={backInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => setBackFile(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    onClick={() => backInputRef.current?.click()}
                    className="flex w-full items-center gap-2 rounded-full border border-dashed border-input px-4 py-2 text-sm text-foreground hover:border-primary hover:text-primary transition-colors"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted">
                      <Paperclip className="h-3.5 w-3.5 rotate-45" />
                    </span>
                    {backFile ? "Replace" : "Attach Back"}
                  </button>
                  {backFile && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                      {backFile.name}
                      <button
                        type="button"
                        onClick={() => setBackFile(null)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
            )}

            {form.uploadType === multipleOpt?.value && (
              <div className="space-y-2">
                <Label>Upload Files</Label>
                {multipleFiles.map((file, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-sm border rounded-md px-3 py-2">
                    <Paperclip className="h-3.5 w-3.5 rotate-45 text-muted-foreground shrink-0" />
                    <span className="flex-1 truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeMultipleFile(idx)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <input
                  ref={multiInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => addMultipleFile(e.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => multiInputRef.current?.click()}
                  className="gap-2 border-dashed"
                >
                  <Plus className="h-4 w-4" />
                  Upload File
                </Button>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit}>
            {initial ? "Save Changes" : "Add Document Type"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

}
 