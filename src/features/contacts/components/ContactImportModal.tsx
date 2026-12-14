"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Modal, Select } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import type { ApiContactType, LeadSource } from "@/features/contacts/api/contacts";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { analyzeImport, commitImport, downloadImportTemplate, problemRowsCsv, type ImportOptions, type ImportReport, type ImportResult, type UploadProgress } from "@/features/contacts/api/contactsIo";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_EXTS = [".csv", ".xlsx", ".xls"];

// Import Contacts design: a three-step dialog in DM Sans, purple accent, 8px radii.
const ACCENT_BUTTON = "bg-brand-600 text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50";
const SELECT_CLASS = "h-[38px] w-full rounded-control border border-navy-200 bg-white px-2.5 text-[13px] text-navy-900 outline-none focus:outline-2 focus:outline-brand-300";
const SHOWN_ROWS = 50;
// Badge colours for rows that need attention, taken from the design's status palette.
const ROW_STATUS = {
  warning: { label: "Imported with a fix", tone: "bg-warning-50 text-warning-600" },
  duplicate: { label: "Already in CRM", tone: "bg-info-50 text-info-600" },
  error: { label: "Skipped", tone: "bg-danger-50 text-danger-600" },
} as const;
const STEP_LABELS = { 1: "Step 1 of 3 — Choose a file", 2: "Step 2 of 3 — Match your columns", 3: "Step 3 of 3 — Import complete" } as const;

const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong. Please try again.");
const formatSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

type Rules = { mapping?: Record<number, string>; defaultType: ApiContactType; sourceId: string; duplicates: "skip" | "update_blank"; assignedTo: string };
const DEFAULT_RULES: Rules = { defaultType: "consumer", sourceId: "", duplicates: "skip", assignedTo: "" };
const toOptions = (rules: Rules): ImportOptions => ({
  mapping: rules.mapping, defaultType: rules.defaultType, defaultSourceId: rules.sourceId ? Number(rules.sourceId) : undefined,
  duplicates: rules.duplicates, assignedTo: rules.assignedTo ? Number(rules.assignedTo) : undefined,
});

/** Import dialog: choose a file, match its columns and review problem rows, then import. Nothing is written until the last import step. */
export default function ContactImportModal({ leadSources, onClose, onImported }: { leadSources: LeadSource[]; onClose: () => void; onImported: () => void }) {
  const { token } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  // Upload progress while the file is sent; null once the server has answered.
  const [upload, setUpload] = useState<UploadProgress | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!token) return;
    listAllEmployees(token).then((list) => setEmployees(list.employees.filter((employee) => employee.is_active))).catch(() => setEmployees([]));
  }, []);

  const latestCheck = useRef(0);
  const checkController = useRef<AbortController | null>(null);
  // Checks the sheet; only the newest answer is kept, so quick changes never show stale results.
  const check = (nextFile: File, nextRules: Rules) => {
    if (!token) { setError("Your session has expired. Please sign in again."); return; }
    checkController.current?.abort();
    const controller = new AbortController();
    checkController.current = controller;
    const id = ++latestCheck.current;
    setIsChecking(true);
    setError("");
    setUpload({ loaded: 0, total: nextFile.size });
    analyzeImport(token, nextFile, toOptions(nextRules), {
      signal: controller.signal,
      onProgress: (progress) => { if (id === latestCheck.current) setUpload(progress); },
    })
      .then((next) => { if (id === latestCheck.current) setReport(next); })
      .catch((caught) => { if (id === latestCheck.current) { setReport(null); setError(messageOf(caught)); } })
      .finally(() => { if (id === latestCheck.current) { setIsChecking(false); setUpload(null); } });
  };
  // Cancel stops the upload or the check and clears the file, as the design's "Cancel upload" does.
  const cancelCheck = () => {
    latestCheck.current++;
    checkController.current?.abort();
    checkController.current = null;
    setIsChecking(false);
    setUpload(null);
    setFile(null);
    setReport(null);
    setError("");
  };
  const changeRules = (patch: Partial<Rules>) => {
    const next = { ...rules, ...patch };
    setRules(next);
    if (file) check(file, next);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !isImporting) onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isImporting, onClose]);

  const mapping = useMemo(() => {
    const out: Record<number, string> = {};
    report?.columns.forEach((column) => { if (column.field) out[column.index] = column.field; });
    return out;
  }, [report]);

  const chooseFile = (next: File | undefined) => {
    if (next) {
      const ext = next.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";
      if (!ACCEPTED_EXTS.includes(ext)) {
        setError(`"${next.name}" is not supported. Please upload a .csv, .xlsx or .xls file.`);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      if (next.size > MAX_FILE_BYTES) {
        setError(`"${next.name}" is ${formatSize(next.size)} — the limit is 10 MB. Please split the file or reduce its size.`);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
    }
    setFile(next ?? null);
    setReport(null);
    setError("");
    setStep(1);
    const fresh = { ...rules, mapping: undefined };
    setRules(fresh);
    if (next) check(next, fresh); else cancelCheck();
  };
  const mapColumn = (index: number, field: string) => {
    const next = { ...mapping };
    // A field can only come from one column, so picking it here frees it elsewhere.
    for (const key of Object.keys(next)) if (field && next[Number(key)] === field) delete next[Number(key)];
    if (field) next[index] = field; else delete next[index];
    changeRules({ mapping: next });
  };

  const total = report?.summary.total ?? 0;
  const importable = report ? report.summary.ready + report.summary.warning + (rules.duplicates === "update_blank" ? report.summary.duplicate : 0) : 0;
  const canContinue = !!report && !isChecking && !isImporting;
  const canImport = canContinue && report.missing_required.length === 0 && importable > 0;

  const runImport = async () => {
    if (!file || !report || !token) return;
    setIsImporting(true);
    setError("");
    try {
      setResult(await commitImport(token, file, { ...toOptions(rules), mapping }));
      setStep(3);
      onImported();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setIsImporting(false);
    }
  };

  const saveProblems = () => {
    if (!report) return;
    const url = URL.createObjectURL(problemRowsCsv(report.rows));
    const link = document.createElement("a");
    link.href = url;
    link.download = "contacts_not_imported.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const getTemplate = async () => {
    if (!token) return;
    try { await downloadImportTemplate(token); } catch (caught) { setError(messageOf(caught)); }
  };

  const notImported = report ? report.rows.filter((row) => row.status !== "warning").length : 0;
  const skipReasons = report ? [
    ...(report.summary.duplicate > 0 && rules.duplicates === "skip" ? [{ reason: "Already in your contacts (duplicate number)", count: report.summary.duplicate }] : []),
    ...(report.summary.error > 0 ? [{ reason: "Row was incomplete or invalid", count: report.summary.error }] : []),
  ] : [];
  const skippedTotal = skipReasons.reduce((sum, item) => sum + item.count, 0);

  const dotClass = (on: boolean) => `h-1 w-[22px] rounded-full ${on ? "bg-brand-gradient" : "bg-navy-100"}`;

  const footer = (
    <div className="flex w-full items-center justify-between gap-3">

          {step === 1 && (
            <Button variant="ghost" size="sm" onClick={() => void getTemplate()}>Download template</Button>
          )}
          {step === 2 && (
            <Button variant="ghost" disabled={isImporting} onClick={() => setStep(1)}>Back</Button>
          )}
          {step === 3 ? <span /> : null}

          <div className="flex gap-2">
            {step === 1 && (
              <>
                <Button onClick={onClose}>Cancel</Button>
                <Button variant="primary" disabled={!canContinue} onClick={() => setStep(2)}>Continue</Button>
              </>
            )}
            {step === 2 && (
              <>
                <Button disabled={isImporting} onClick={onClose}>Cancel</Button>
                <Button variant="primary" loading={isImporting} disabled={!canImport} onClick={() => void runImport()}>{isImporting ? "Importing…" : `Import ${importable} contact${importable === 1 ? "" : "s"}`}</Button>
              </>
            )}
            {step === 3 && (
              <Button variant="primary" onClick={onClose}>Done</Button>
            )}
          </div>
        
    </div>
  );

  return (
    <Modal open onClose={onClose} busy={isImporting} size="lg" title="Import Contacts" description={STEP_LABELS[step]} footer={footer}>
      <div className="mb-4 flex gap-1.5" aria-hidden="true">
        <span className={dotClass(true)} />
        <span className={dotClass(step >= 2)} />
        <span className={dotClass(step === 3)} />
      </div>
      <div>
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <label htmlFor="import-file"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); }}
                className="flex cursor-pointer flex-col items-center gap-2.5 rounded-xl border-[1.5px] border-dashed border-brand-100 bg-brand-50 px-5 py-9 text-center transition-colors hover:border-brand-300 hover:bg-brand-100/50">
                <span className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-brand-50" aria-hidden="true">
                  <svg className="h-[22px] w-[22px] text-brand-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>
                </span>
                <span className="text-sm font-semibold text-navy-900">Drop your file here or <span className="text-brand-700 underline">browse</span></span>
                <span className="text-xs text-navy-400">.xlsx, .xls or .csv — up to 10 MB</span>
                <input ref={inputRef} id="import-file" type="file" accept=".csv,.xlsx,.xls" className="sr-only" aria-label="Choose a file to import" onChange={(event) => chooseFile(event.target.files?.[0])} />
              </label>

              {file && (
                <div className="flex items-center gap-3 rounded-[10px] border border-navy-100 px-3.5 py-3">
                  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-[11px] font-bold ${file.name.toLowerCase().endsWith(".csv") ? "bg-brand-50 text-brand-700" : "bg-success-50 text-success-600"}`}>
                    {file.name.toLowerCase().endsWith(".csv") ? "CSV" : "XLS"}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate text-sm font-semibold text-navy-900">{file.name}</span>
                      <span className="whitespace-nowrap text-xs text-navy-400">
                        {isChecking && upload && upload.loaded < upload.total
                          ? `${formatSize(upload.loaded)} of ${formatSize(upload.total)}`
                          : isChecking ? "Checking the file…" : `${formatSize(file.size)} · ${total} row${total === 1 ? "" : "s"} found`}
                      </span>
                    </span>
                    {isChecking && (
                      <span className="block h-1 overflow-hidden rounded-full bg-navy-50" role="progressbar" aria-label="Uploading file"
                        aria-valuemin={0} aria-valuemax={100} aria-valuenow={upload && upload.loaded < upload.total ? Math.round((upload.loaded / upload.total) * 100) : undefined}>
                        {upload && upload.loaded < upload.total
                          ? <span className="block h-full rounded-full bg-brand-600 transition-[width] duration-200" style={{ width: `${upload.total > 0 ? Math.round((upload.loaded / upload.total) * 100) : 0}%` }} />
                          : <span className="block h-full w-full animate-pulse rounded-full bg-brand-600/60" />}
                      </span>
                    )}
                  </span>
                  <button type="button" onClick={isChecking ? cancelCheck : () => chooseFile(undefined)} aria-label={isChecking ? "Cancel upload" : "Remove file"} disabled={isImporting}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-navy-400 transition-colors hover:bg-navy-100 disabled:opacity-50">
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      {isChecking ? <path d="M18 6 6 18M6 6l12 12" /> : <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6" />}
                    </svg>
                  </button>
                </div>
              )}

              {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{error}</p>}
            </div>
          )}

          {step === 2 && report && (
            <div className="flex flex-col gap-3.5">
              <p className="rounded-control bg-brand-50 px-3 py-2.5 text-[13px] leading-[1.6] text-navy-600">We matched your file&apos;s columns to Ogera CRM fields automatically. Check each one and fix any that look wrong before importing.</p>

              {report.missing_required.length > 0 && (
                <p role="alert" className="rounded-control border border-warning-200 bg-warning-50 px-3 py-2 text-[13px] text-warning-600">Pick which column holds the {report.missing_required.map((field) => report.fields[field]).join(" and ")}.</p>
              )}

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-[1fr_28px_1fr_84px] gap-2.5 px-0.5 text-xs font-semibold uppercase tracking-[0.02em] text-navy-400">
                  <span>Your column</span><span /><span>Ogera CRM field</span><span />
                </div>
                {report.columns.map((column) => {
                  const matched = !!mapping[column.index];
                  return (
                    <div key={column.index} className="grid grid-cols-[1fr_28px_1fr_84px] items-center gap-2.5 rounded-[10px] border border-navy-100 p-2.5">
                      <span className="flex min-w-0 flex-col gap-px">
                        <span className="truncate text-sm font-semibold text-navy-900">{column.header || `Column ${column.index + 1}`}</span>
                        <span className="truncate text-xs text-navy-400">{column.sample[0] ? `e.g. "${column.sample[0]}"` : "No sample value"}</span>
                      </span>
                      <svg className="h-4 w-4 text-navy-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                      <Select aria-label={`${column.header || `Column ${column.index + 1}`} maps to`} value={mapping[column.index] ?? ""} onChange={(event) => mapColumn(column.index, event.target.value)} className={SELECT_CLASS}>
                        <option value="">Don&apos;t import</option>
                        {Object.entries(report.fields).map(([field, label]) => <option key={field} value={field}>{label}</option>)}
                      </Select>
                      <span className={`justify-self-end whitespace-nowrap rounded-full px-2 py-[3px] text-[11px] font-semibold ${matched ? "bg-success-50 text-success-600" : "bg-warning-50 text-warning-600"}`}>
                        {matched ? "Matched" : "Check this"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-3 border-t border-navy-100 pt-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-navy-700">When a row has no type
                  <Select value={rules.defaultType} onChange={(event) => changeRules({ defaultType: event.target.value as ApiContactType })} className={SELECT_CLASS}>
                    <option value="consumer">Consumer</option><option value="partner">Partner</option>
                  </Select>
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-navy-700">When a row has no known lead source
                  <Select value={rules.sourceId} onChange={(event) => changeRules({ sourceId: event.target.value })} className={SELECT_CLASS}>
                    <option value="">Leave blank</option>
                    {leadSources.filter((item) => item.slug !== "offline").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </Select>
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-navy-700">If the phone is already in the CRM
                  <Select value={rules.duplicates} onChange={(event) => changeRules({ duplicates: event.target.value as Rules["duplicates"] })} className={SELECT_CLASS}>
                    <option value="skip">Skip the row</option><option value="update_blank">Fill blank fields of the existing contact</option>
                  </Select>
                  {rules.duplicates === "update_blank" && report.summary.duplicate > 0 && (
                    <span className="mt-0.5 rounded-control bg-info-50 px-2.5 py-2 text-[12px] font-normal leading-relaxed text-info-600">
                      {report.summary.duplicate} duplicate{report.summary.duplicate === 1 ? "" : "s"} found — only <strong>blank fields</strong> on those contacts will be filled in. Anything already saved stays untouched.
                    </span>
                  )}
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-navy-700">Assign new contacts to
                  <Select value={rules.assignedTo} onChange={(event) => changeRules({ assignedTo: event.target.value })} className={SELECT_CLASS}>
                    <option value="">Assign automatically</option>
                    {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                  </Select>
                </label>
              </div>

              {report.rows.length > 0 && (
                <div className="flex flex-col gap-2 border-t border-navy-100 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[13px] font-semibold text-navy-700">Rows that need attention ({report.rows.length})</h3>
                    {notImported > 0 && <button type="button" onClick={saveProblems} className="text-[13px] font-semibold text-brand-700 hover:underline">Download rows not imported</button>}
                  </div>
                  <ul className="max-h-60 divide-y divide-navy-100 overflow-y-auto rounded-[10px] border border-navy-100">
                    {report.rows.slice(0, SHOWN_ROWS).map((row) => (
                      <li key={row.row} className="px-3 py-2.5 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-navy-900">Row {row.row}</span>
                          <span className="truncate text-navy-500">{row.name || row.phone || ""}</span>
                          <span className={`ml-auto rounded-full px-2 py-[3px] text-[11px] font-semibold ${ROW_STATUS[row.status].tone}`}>{ROW_STATUS[row.status].label}</span>
                        </div>
                        <p className="mt-1 text-xs text-navy-500">{row.issues.join(" · ")}</p>
                      </li>
                    ))}
                  </ul>
                  {report.rows.length > SHOWN_ROWS && <p className="text-xs text-navy-400">Showing the first {SHOWN_ROWS}. The download lists all rows not imported.</p>}
                </div>
              )}
            </div>
          )}

          {step === 3 && result && (
            <div className="flex flex-col gap-7 px-1 pb-1 pt-2" role="status">
              <div className="flex flex-col items-center gap-3.5 px-2 pt-4 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-50" aria-hidden="true">
                  <svg className="h-7 w-7 text-success-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-xl font-bold text-navy-900">{result.created} contact{result.created === 1 ? "" : "s"} added</h3>
                  <p className="text-sm text-navy-500">From {file?.name ?? "your file"} — now showing in your Contacts list.</p>
                  {result.updated > 0 && <p className="text-sm text-navy-500">{result.updated} existing contact{result.updated === 1 ? "" : "s"} updated.</p>}
                </div>
              </div>

              {result.skipped > 0 && (
                <div className="flex flex-col gap-2.5 border-t border-navy-100 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.02em] text-navy-400">{result.skipped} row{result.skipped === 1 ? "" : "s"} skipped</p>
                  <div className="flex flex-col gap-1.5">
                    {skipReasons.map((item) => (
                      <div key={item.reason} className="flex items-center justify-between gap-3 rounded-control bg-navy-50 px-3 py-2.5">
                        <span className="flex items-center gap-2 text-[13px] text-navy-600">
                          <svg className="h-3.5 w-3.5 text-navy-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>
                          {item.reason}
                        </span>
                        <span className="whitespace-nowrap text-[13px] font-bold text-navy-900">{item.count}</span>
                      </div>
                    ))}
                    {skippedTotal === 0 && <p className="text-[13px] text-navy-500">{result.skipped} row{result.skipped === 1 ? "" : "s"} skipped.</p>}
                  </div>
                  {notImported > 0 && <button type="button" onClick={saveProblems} className="self-start text-[13px] font-semibold text-navy-900 underline-offset-2 hover:underline">Review skipped rows</button>}
                </div>
              )}
            </div>
          )}

          {error && step !== 1 && <p role="alert" className="mt-4 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{error}</p>}
        
      </div>
    </Modal>
  );
}
