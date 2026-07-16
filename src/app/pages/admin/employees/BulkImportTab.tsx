import { useState, useRef } from "react";
import { 
  Download, 
  Upload, 
  FileText, 
  CheckCircle, 
  X, 
  AlertCircle, 
  Loader2, 
  Plus, 
  Check, 
  FileSpreadsheet,
  ArrowRight,
  Database
} from "lucide-react";
import * as XLSX from "xlsx";
import { useQueryClient } from "@tanstack/react-query";
import { addNotification } from "@/store/slices/notificationSlice";
import { useDispatch } from "react-redux";
import { AppDispatch } from "@/store";
import { addAdminEmployee } from "@/store/slices/adminSlice";
import type { Employee } from "@/app/components/employees/mockData";
import { downloadBulkImportTemplate, type BulkImportResult } from "@/api/addEmployeeApi";
import {
  buildEmployeesFromImportResult,
  cellToIsoDate,
  normalizeMobileDigits,
  runBulkImport,
  type BulkPreviewRow,
} from "./bulkImportUtils";
import {
  BULK_IMPORT_HEADERS,
  BULK_IMPORT_REQUIRED_HEADERS,
  BULK_IMPORT_SAMPLE_ROW,
  BULK_IMPORT_TEMPLATE_VERSION,
} from "./bulkImportConstants";
import { validatePersonName } from "@/app/utils/personNameValidation";
import { validateBulkImportFields } from "@/app/utils/employeeFieldValidation";

interface BulkImportTabProps {
  onImportComplete?: (employees: Employee[]) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ");
}

function validateRow(row: Record<string, unknown>, rowNum: number): string[] {
  const errors: string[] = [];
  const requireField = (header: string, label: string) => {
    const val = row[header];
    if (val == null || String(val).trim() === "") {
      errors.push(`Row ${rowNum}: ${label} is required`);
    }
  };

  for (const header of BULK_IMPORT_REQUIRED_HEADERS) {
    requireField(header, header);
  }

  const firstNameErr = validatePersonName(String(row["First Name"] ?? ""), true, "First Name");
  if (firstNameErr) {
    errors.push(`Row ${rowNum}: ${firstNameErr}`);
  }
  const lastNameErr = validatePersonName(String(row["Last Name"] ?? ""), true, "Last Name");
  if (lastNameErr) {
    errors.push(`Row ${rowNum}: ${lastNameErr}`);
  }

  const email = String(row["Email"] ?? "").trim();
  if (email && !EMAIL_RE.test(email)) {
    errors.push(`Row ${rowNum}: Invalid Email format`);
  }

  const mobile = normalizeMobileDigits(row["Mobile Number"]);
  if (!mobile || mobile.length !== 10) {
    errors.push(`Row ${rowNum}: Mobile Number must be exactly 10 digits`);
  }

  for (const dateHeader of ["Date of Birth", "Date of Joining"] as const) {
    const raw = row[dateHeader];
    if (raw == null || String(raw).trim() === "") continue;
    const iso = cellToIsoDate(raw);
    if (!DATE_RE.test(iso)) {
      errors.push(`Row ${rowNum}: ${dateHeader} must be YYYY-MM-DD`);
    }
  }

  const dobIso = cellToIsoDate(row["Date of Birth"]);
  const joiningIso = cellToIsoDate(row["Date of Joining"]);
  if (DATE_RE.test(dobIso) && DATE_RE.test(joiningIso)) {
    if (joiningIso < dobIso) {
      errors.push(`Row ${rowNum}: Joining date cannot be before date of birth`);
    }
    const maxFuture = new Date();
    maxFuture.setFullYear(maxFuture.getFullYear() + 1);
    const joiningDate = new Date(`${joiningIso}T00:00:00`);
    if (joiningDate > maxFuture) {
      errors.push(`Row ${rowNum}: Joining date cannot be more than 1 year in the future`);
    }
  }

  errors.push(...validateBulkImportFields(row, rowNum));

  return errors;
}

export function BulkImportTab({ onImportComplete }: BulkImportTabProps) {
  const dispatch = useDispatch<AppDispatch>();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [allowEmployeeSelfFill, setAllowEmployeeSelfFill] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadTemplate = async () => {
    try {
      const blob = await downloadBulkImportTemplate();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `employee_import_template_v${BULK_IMPORT_TEMPLATE_VERSION}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      dispatch(addNotification({ type: "success", message: "Template downloaded successfully" }));
    } catch {
      const ws = XLSX.utils.json_to_sheet([BULK_IMPORT_SAMPLE_ROW], { header: [...BULK_IMPORT_HEADERS] });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Employee Import");
      XLSX.writeFile(wb, `employee_import_template_v${BULK_IMPORT_TEMPLATE_VERSION}.xlsx`);
      dispatch(addNotification({ type: "success", message: "Template downloaded (offline mode)" }));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) processFile(f);
  };

  const processFile = async (f: File) => {
    const ext = f.name.split('.').pop()?.toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext || '')) {
      dispatch(addNotification({ type: "error", message: "Invalid file format. Support .xlsx, .xls, .csv" }));
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      dispatch(addNotification({ type: "error", message: "File size must not exceed 10 MB." }));
      return;
    }

    setFile(f);
    setValidating(true);
    setUploadProgress(0);
    setErrors([]);
    setPreviewData([]);
    setImportResult(null);

    const interval = setInterval(() => {
      setUploadProgress(p => p < 90 ? p + 10 : p);
    }, 100);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet);

        if (json.length === 0) {
          setErrors(["The file is empty."]);
          return;
        }

        const headers = (XLSX.utils.sheet_to_json(worksheet, { header: 1 })[0] as string[]) || [];
        if (!headers.length) {
          setErrors(["The file has no header row."]);
          return;
        }

        const normalizedHeaders = new Set(headers.map(normalizeHeader));
        const missingHeaders = BULK_IMPORT_REQUIRED_HEADERS.filter(
          (h) => !normalizedHeaders.has(normalizeHeader(h)),
        );
        if (missingHeaders.length > 0) {
          setErrors([
            `Missing required column(s): ${missingHeaders.join(", ")}. Download the v${BULK_IMPORT_TEMPLATE_VERSION} template.`,
          ]);
          return;
        }

        if (json.length > 500) {
          setErrors(["The file exceeds the 500-row limit."]);
          return;
        }

        const validationErrors: string[] = [];
        const seenCodes = new Set<string>();
        const seenEmails = new Set<string>();
        const seenMobiles = new Set<string>();

        const processedData = json.map((row: any, index: number) => {
          const rowNum = index + 2;
          const rowErrors = validateRow(row, rowNum);

          const employeeCode = String(row["Employee No"] ?? "").trim().toUpperCase();
          const email = String(row["Email"] ?? "").trim().toLowerCase();
          const mobile = normalizeMobileDigits(row["Mobile Number"]);

          if (employeeCode) {
            if (seenCodes.has(employeeCode)) {
              rowErrors.push(`Row ${rowNum}: Duplicate Employee No in this file`);
            } else {
              seenCodes.add(employeeCode);
            }
          }
          if (email) {
            if (seenEmails.has(email)) {
              rowErrors.push(`Row ${rowNum}: Duplicate Email in this file`);
            } else {
              seenEmails.add(email);
            }
          }
          if (mobile.length === 10) {
            if (seenMobiles.has(mobile)) {
              rowErrors.push(`Row ${rowNum}: Duplicate Mobile Number in this file`);
            } else {
              seenMobiles.add(mobile);
            }
          } else if (row["Mobile Number"]) {
            rowErrors.push(`Row ${rowNum}: Mobile Number must be exactly 10 digits`);
          }

          if (rowErrors.length > 0) validationErrors.push(...rowErrors);

          return {
            ...row,
            isValid: rowErrors.length === 0,
            error: rowErrors.join(", "),
          };
        });

        setErrors(validationErrors);
        setPreviewData(processedData);
        setUploadProgress(100);
      } catch {
        setErrors(["Failed to parse excel file."]);
      } finally {
        clearInterval(interval);
        setValidating(false);
      }
    };
    reader.readAsBinaryString(f);
  };

  const handleImport = async () => {
    if (errors.length > 0) {
      dispatch(addNotification({ type: "error", message: "Please fix validation errors before importing." }));
      return;
    }
    if (!file) return;

    setLoading(true);
    try {
      const validRows = previewData.filter((row) => row.isValid) as BulkPreviewRow[];
      const result = await runBulkImport(file, validRows, {
        sendWelcomeEmail,
        allowEmployeeToFillInformation: allowEmployeeSelfFill,
      });
      setImportResult(result);

      const imported = buildEmployeesFromImportResult(result, previewData);
      for (const emp of imported) {
        dispatch(addAdminEmployee(emp));
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-employee-directory"] });
      await queryClient.invalidateQueries({ queryKey: ["employees-list"] });

      onImportComplete?.(imported);
      dispatch(
        addNotification({
          type: result.failed_count > 0 ? 'error' : 'success',
          message: `Imported ${result.success_count} of ${result.total_rows} rows.${
            result.failed_count > 0 ? ` ${result.failed_count} rows had errors.` : ''
          }`,
        }),
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ??
        'Bulk import failed. Please check your file and try again.';
      dispatch(addNotification({ type: 'error', message: msg }));
    } finally {
      setLoading(false);
    }
  };

  const removeFile = () => {
    setFile(null);
    setPreviewData([]);
    setErrors([]);
    setImportResult(null);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-6">
      <div className="flat-card bg-card p-6 border-border">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Bulk Employee Import</h3>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
              Template v{BULK_IMPORT_TEMPLATE_VERSION} · Max 500 rows · 10 MB
            </p>
          </div>
          <button
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-xs font-bold hover:bg-secondary transition-all"
          >
            <Download size={14} />
            Download Template
          </button>
        </div>

        {!file ? (
          <div
            className="border-2 border-dashed border-border rounded-2xl p-10 text-center hover:bg-secondary/20 transition-colors cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-12 h-12 rounded-2xl bg-secondary mx-auto flex items-center justify-center mb-4">
              <Upload size={20} className="text-muted-foreground" />
            </div>
            <p className="text-sm font-semibold text-foreground">Upload employee spreadsheet</p>
            <p className="text-xs text-muted-foreground mt-1">.xlsx, .xls, or .csv</p>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between p-4 rounded-2xl bg-secondary/30 border border-border mb-4">
              <div className="flex items-center gap-3">
                <FileSpreadsheet size={18} className="text-foreground" />
                <div>
                  <p className="text-xs font-bold text-foreground">{file.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {validating ? `Validating… ${uploadProgress}%` : `${previewData.length} row(s) parsed`}
                  </p>
                </div>
              </div>
              <button onClick={removeFile} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground">
                <X size={16} />
              </button>
            </div>

            {validating ? (
              <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
                <Loader2 size={16} className="animate-spin" />
                <span className="text-xs font-medium">Validating file…</span>
              </div>
            ) : (
              <div>
                {errors.length > 0 ? (
                  <div className="p-4 rounded-2xl bg-red-50 border border-red-100 mb-6">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold text-red-700">Validation Failed</h4>
                        <p className="text-xs text-red-600 mt-1">Please fix the following {errors.length} error(s) and re-upload.</p>
                        <ul className="mt-3 space-y-1">
                          {errors.slice(0, 8).map((err, i) => (
                            <li key={i} className="text-[11px] font-medium text-red-600 flex items-center gap-2">
                              <span className="w-1 h-1 rounded-full bg-red-400 shrink-0" />
                              {err}
                            </li>
                          ))}
                          {errors.length > 8 && (
                            <li className="text-[11px] font-bold text-red-700 mt-2">
                              + {errors.length - 8} more errors…
                            </li>
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-green-50 border border-green-100 mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center">
                        <Check size={16} strokeWidth={3} />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-green-700">Validation Successful</h4>
                        <p className="text-xs text-green-600">{previewData.length} record(s) ready to import.</p>
                      </div>
                    </div>
                  </div>
                )}

                {previewData.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Import Preview</h4>
                      <div className="flex gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-secondary text-[10px] font-bold text-muted-foreground uppercase">
                          {previewData.length} Total
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-green-100 text-[10px] font-bold text-green-700 uppercase">
                          {previewData.filter(d => d.isValid).length} Valid
                        </span>
                      </div>
                    </div>

                    <div className="border border-border rounded-2xl overflow-hidden overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead className="bg-secondary/50">
                          <tr>
                            <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Employee</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Dept & Role</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Email</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {previewData.slice(0, 5).map((row, i) => (
                            <tr key={i} className="hover:bg-secondary/10 transition-colors">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold ${row.isValid ? "bg-foreground text-primary-foreground" : "bg-red-100 text-red-500"}`}>
                                    {row.isValid ? String(row["First Name"] ?? "")[0] + String(row["Last Name"] ?? "")[0] : "!"}
                                  </div>
                                  <div>
                                    <p className="text-xs font-bold text-foreground">{row["First Name"]} {row["Last Name"]}</p>
                                    <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-tighter">{row["Employee No"]}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <p className="text-xs font-medium text-foreground">{row["Department"]}</p>
                                <p className="text-[10px] text-muted-foreground">{row["Designation"]}</p>
                              </td>
                              <td className="px-4 py-3">
                                <p className="text-xs text-foreground font-medium">{row["Email"]}</p>
                              </td>
                              <td className="px-4 py-3 text-right">
                                {row.isValid ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-600 uppercase">
                                    <Check size={10} strokeWidth={3} /> Ready
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-500 uppercase">
                                    <X size={10} strokeWidth={3} /> Failed
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pt-4">
                      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={allowEmployeeSelfFill}
                          onClick={() => setAllowEmployeeSelfFill((v) => !v)}
                          className="flex items-start gap-3 text-left"
                        >
                          <span
                            className={[
                              "relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full transition-colors",
                              allowEmployeeSelfFill ? "bg-foreground" : "bg-muted-foreground/30",
                            ].join(" ")}
                          >
                            <span
                              className={[
                                "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-background transition-transform",
                                allowEmployeeSelfFill ? "translate-x-4" : "translate-x-0",
                              ].join(" ")}
                            />
                          </span>
                          <span>
                            <span className="block text-xs font-bold text-foreground">Allow Self-Fill Profile</span>
                            <span className="block text-[11px] text-muted-foreground mt-0.5">
                              Let each imported employee complete their own profile information after login.
                            </span>
                          </span>
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={sendWelcomeEmail}
                          onClick={() => setSendWelcomeEmail((v) => !v)}
                          className="flex items-start gap-3 text-left"
                        >
                        <span
                          className={[
                            "relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full transition-colors",
                            sendWelcomeEmail ? "bg-foreground" : "bg-muted-foreground/30",
                          ].join(" ")}
                        >
                          <span
                            className={[
                              "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-background transition-transform",
                              sendWelcomeEmail ? "translate-x-4" : "translate-x-0",
                            ].join(" ")}
                          />
                        </span>
                        <span>
                          <span className="block text-xs font-bold text-foreground">Send Welcome Email</span>
                          <span className="block text-[11px] text-muted-foreground mt-0.5">
                            Queue login credentials to each imported employee after successful creation.
                          </span>
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center justify-end gap-3">
                        <button
                          onClick={removeFile}
                          className="px-6 py-2 rounded-xl border border-border text-xs font-bold text-foreground hover:bg-secondary transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          disabled={loading || errors.length > 0}
                          onClick={handleImport}
                          className="px-8 py-2 rounded-xl bg-foreground text-primary-foreground text-xs font-bold hover:bg-accent transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                          {loading ? <Loader2 size={14} className="animate-spin" /> : <Database size={14} />}
                          {loading ? "Importing..." : "Confirm & Import Employees"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {importResult && (
        <div className="flat-card bg-card p-6 border-border">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Import Results</h3>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Row-wise import status from the server
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <span className="px-3 py-1.5 rounded-lg bg-secondary text-[10px] font-bold text-muted-foreground uppercase">
                Total: {importResult.total_rows}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-green-100 text-[10px] font-bold text-green-700 uppercase">
                Success: {importResult.success_count}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-red-100 text-[10px] font-bold text-red-700 uppercase">
                Failed: {importResult.failed_count}
              </span>
            </div>
          </div>

          <div className="border border-border rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-secondary/50">
                <tr>
                  <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Row</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Employee Code</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Status</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {importResult.results.map((row) => {
                  const errorMessage = row.errors
                    ? Object.entries(row.errors).map(([field, message]) => `${field}: ${message}`).join("; ")
                    : "";
                  return (
                    <tr key={`${row.row}-${row.employee_code ?? "empty"}`} className="hover:bg-secondary/10 transition-colors">
                      <td className="px-4 py-3 text-xs font-mono text-foreground">{row.row}</td>
                      <td className="px-4 py-3 text-xs font-mono text-foreground">{row.employee_code || "-"}</td>
                      <td className="px-4 py-3">
                        <span className={[
                          "inline-flex items-center gap-1 text-[10px] font-bold uppercase",
                          row.status === "success" ? "text-green-600" : "text-red-500",
                        ].join(" ")}>
                          {row.status === "success" ? <Check size={10} strokeWidth={3} /> : <X size={10} strokeWidth={3} />}
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{errorMessage || "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="flat-card bg-secondary/30 p-4 border-border flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-foreground/5 flex items-center justify-center shrink-0">
            <CheckCircle size={14} className="text-foreground" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Required Fields</p>
            <p className="text-[11px] font-medium text-foreground mt-0.5">
              Employee No, name, email, mobile, DOB, gender, department, designation, employment type, and work location. Joining date is optional and can be left blank.
            </p>
          </div>
        </div>
        <div className="flat-card bg-secondary/30 p-4 border-border flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-foreground/5 flex items-center justify-center shrink-0">
            <CheckCircle size={14} className="text-foreground" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Master Matching</p>
            <p className="text-[11px] font-medium text-foreground mt-0.5">
              Department, designation, gender, employment type, and location must match existing master records (name or code).
            </p>
          </div>
        </div>
        <div className="flat-card bg-secondary/30 p-4 border-border flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-foreground/5 flex items-center justify-center shrink-0">
            <CheckCircle size={14} className="text-foreground" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Auto Setup</p>
            <p className="text-[11px] font-medium text-foreground mt-0.5">
              Login ID = Employee No, system role = EMPLOYEE. Self-fill profile and welcome email can be applied to all imported rows.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
