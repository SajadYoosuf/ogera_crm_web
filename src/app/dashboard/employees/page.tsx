"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, Modal, Pager, Skeleton, StatusPill as UiStatusPill, Table, TableWrap, Td, Th, THead, Tr, buttonClass } from "@/components/ui";
import NavbarUserSection from "@/components/NavbarUserSection";
import { useAuth } from "@/context/AuthContext";
import { isHiddenFromViewer } from "@/lib/shared/roles";
import { ApiError } from "@/lib/api/auth";
import {
  createEmployee, deleteEmployee, getEmployee,
  listAllEmployees, logEvent, updateEmployee,
  type Employee, type EmployeeBranch, type EmployeeUpdate,
} from "@/lib/api/employees";
import { listRoles, type RoleSummary } from "@/lib/api/settings";
import { listBranches, type BranchOption } from "@/features/contacts/api/contacts";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import FilterSelect, { type FilterOption } from "@/components/FilterSelect";

type LoadState =
  | { status: "loading" }
  | { status: "error"; error: ApiError | { kind: "auth"; message: string } }
  | { status: "ready"; employees: Employee[]; syncedAt: Date };

type Viewer = { id: number; role: string };
type FormValues = { name: string; email: string; phone: string; role: string; branch: EmployeeBranch | ""; manager_id: number | ""; is_active: boolean; password: string };
/** The fields the role pickers need from GET /roles. */
type RoleOption = Pick<RoleSummary, "slug" | "name">;

const AVATAR_TONES = ["bg-brand-50 text-brand-700 ring-brand-100", "bg-info-50 text-info-600 ring-info-50", "bg-success-50 text-success-600 ring-success-50", "bg-warning-50 text-warning-600 ring-warning-50", "bg-navy-100 text-navy-700 ring-navy-200"];
/** Role tones: admin stands out, managers are brand green, executives info blue, anything else neutral. */
const ROLE_TONES: Record<string, "brand" | "info" | "neutral" | "warning"> = {
  admin: "warning",
  manager: "brand",
  sales_executive: "info",
};

const PAGE_SIZE = 10;
/** A timed-out list load is retried automatically this many times, with a growing delay (3s, 6s, 9s). */
const MAX_TIMEOUT_RETRIES = 3;
const TIMEOUT_RETRY_BASE_MS = 3000;
/** Wait after the last keystroke before the list is filtered by search. */
const SEARCH_DEBOUNCE_MS = 250;

/**
 * Copies text to the clipboard. `navigator.clipboard` only exists in secure contexts (https or localhost),
 * so a phone opening the app over plain http (e.g. a LAN IP) has no Clipboard API. Falls back to execCommand.
 * The fallback runs synchronously in the click handler so mobile browsers still treat it as a user gesture.
 */
async function copyText(text: string): Promise<boolean> {
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through to legacy copy */ }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  document.body.removeChild(area);
  return ok;
}

/** Cryptographically random password: 12 chars, always has upper, lower and a digit. Skips look-alike characters (0/O, 1/l/I). */
function generatePassword(length = 12): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789"];
  const all = sets.join("") + "@#$%&*";
  const random = (max: number) => { const buffer = new Uint32Array(1); crypto.getRandomValues(buffer); return buffer[0] % max; };
  const chars = sets.map((set) => set[random(set.length)]);
  while (chars.length < length) chars.push(all[random(all.length)]);
  for (let index = chars.length - 1; index > 0; index--) { const swap = random(index + 1); [chars[index], chars[swap]] = [chars[swap], chars[index]]; }
  return chars.join("");
}

const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/** Reduces anything typed or pasted (+91…, 91…, 0…, spaces, dashes) to the bare 10-digit number. */
function toIndianLocal(input: string | null | undefined): string {
  const raw = (input ?? "").trim();
  let digits = raw.replace(/\D/g, "");
  // Strip a country/trunk prefix only when it is unambiguous, so numbers that merely start with 91 or 0 keep typing normally.
  if (raw.startsWith("+91") || (digits.length >= 12 && digits.startsWith("91"))) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/** "+919876543210" → "+91 98765 43210"; anything else is shown untouched. */
const formatPhone = (phone: string | null) => {
  const match = phone?.match(/^\+91(\d{5})(\d{5})$/);
  return match ? `+91 ${match[1]} ${match[2]}` : phone;
};

const roleLabel = (role: string | null | undefined) => (role ?? "").replaceAll("_", " ");
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
const formatDate = (value: string | null | undefined) => value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";
/** Table format from the design: "09 Oct 2026, 11:15 am". */
const formatJoined = (value: string | null | undefined) => value
  ? new Date(value).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
  : "—";

/** Visible keyboard focus on every hand-built control, the same ring the shared kit uses. */
const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35";
// Shared Button styles: 44px tall on touch screens, 36px from sm up.
const primaryButton = buttonClass("primary", "md");
const secondaryButton = buttonClass("secondary", "md");

/** Form fields: 16px on phones so iOS doesn't zoom on focus. */
const FIELD_CLASS = "text-base sm:text-sm";
/** A field with buttons inside it (phone prefix, password tools): looks like .crm-input, focus ring on the wrapper. */
const FIELD_GROUP = "flex items-center rounded-control border bg-white shadow-xs transition-[border-color,box-shadow] focus-within:ring-[3px]";

/** Lets a row's buttons act without also opening the row. */
const stop = (event: React.MouseEvent) => event.stopPropagation();

/** CSV cell: quoted, with spreadsheet formulas neutralised. */
const csvCell = (value: string) => `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

function downloadCsv(rows: Employee[]) {
  const header = ["Name", "Email", "Phone", "Role", "Branch", "Status", "Joined"];
  const body = rows.map((employee) => [
    employee.name, employee.email, formatPhone(employee.phone) ?? "", roleLabel(employee.role),
    employee.branch ?? "", employee.is_active ? "Active" : "Inactive", formatJoined(employee.created_at),
  ]);
  const csv = [header, ...body].map((line) => line.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates a SpreadsheetML XML file that Excel opens natively — no library needed.
 * Each cell is typed as String so leading-zero values like phone numbers are preserved.
 */
function downloadXls(rows: Employee[]) {
  const header = ["Name", "Email", "Phone", "Role", "Branch", "Status", "Joined"];
  const body = rows.map((employee) => [
    employee.name, employee.email, formatPhone(employee.phone) ?? "", roleLabel(employee.role),
    employee.branch ?? "", employee.is_active ? "Active" : "Inactive", formatJoined(employee.created_at),
  ]);
  const escape = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const xlsCell = (v: string) => `<Cell><Data ss:Type="String">${escape(v)}</Data></Cell>`;
  const xlsRow = (cells: string[]) => `<Row>${cells.map(xlsCell).join("")}</Row>`;
  const xml = [
    `<?xml version="1.0"?>`,
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">`,
    `<Worksheet ss:Name="Employees"><Table>`,
    xlsRow(header),
    ...body.map(xlsRow),
    `</Table></Worksheet></Workbook>`,
  ].join("");
  const url = URL.createObjectURL(new Blob([xml], { type: "application/vnd.ms-excel" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `employees-${new Date().toISOString().slice(0, 10)}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}

function Icon({ children, className = "w-4 h-4" }: { children: React.ReactNode; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

const icons = {
  users: <><circle cx="9" cy="8" r="3.25" /><path d="M3 19v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1" /><path d="M16 4.6a3.25 3.25 0 0 1 0 6.3" /><path d="M18 14.3a4 4 0 0 1 3 3.7v1" /></>,
  active: <><circle cx="12" cy="12" r="9" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" />,
  mail: <><rect width="20" height="14" x="2" y="5" rx="2" /><path d="m2 7 10 6.5L22 7" /></>,
  search: <><circle cx="10.75" cy="10.75" r="6.25" /><path d="m16 16 4.25 4.25" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14.9-3M4 5v3.5h3.5" /><path d="M4 13a8 8 0 0 0 14.9 3M20 19v-3.5h-3.5" /></>,
  download: <><path d="M12 15V3M7 10l5 5 5-5M4 21h16" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  edit: <><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></>,
  trash: <><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>,
  wifiOff: <><path d="M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10 5.1" /><path d="M5 12.9a10 10 0 0 1 3.2-2M19 12.9a10 10 0 0 0-3.4-2.1" /><path d="M8.5 16.4a5 5 0 0 1 7 0M12 20h.01M3 3l18 18" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v4.5M12 16h.01" /></>,
  lock: <><rect width="16" height="11" x="4" y="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  chevronLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  chevronRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
};

function Avatar({ employee, size = "md" }: { employee: Employee; size?: "sm" | "md" | "lg" }) {
  const dimension = { sm: "h-8 w-8 text-[13px]", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-xl" }[size];
  return (
    <span aria-hidden="true" className={`${dimension} flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ${AVATAR_TONES[employee.id % AVATAR_TONES.length]} ${employee.is_active ? "" : "opacity-60 grayscale"}`}>
      {initials(employee.name)}
    </span>
  );
}

function RoleBadge({ role }: { role: string }) {
  return <UiStatusPill tone={ROLE_TONES[role] ?? "neutral"} dot={false} className="capitalize">{roleLabel(role)}</UiStatusPill>;
}

function StatusPill({ active }: { active: boolean }) {
  return <UiStatusPill tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</UiStatusPill>;
}

/** Full-width state inside the list: errors, empty results. */
function Notice({ tone, icon, title, body, children }: { tone: "rose" | "amber" | "green"; icon: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  const toneClass = { rose: "bg-danger-50 text-danger-600", amber: "bg-warning-50 text-warning-600", green: "border border-navy-100 bg-navy-50 text-navy-500" }[tone];
  return (
    <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
      <span className={`flex size-11 items-center justify-center rounded-xl ${toneClass}`}><Icon className="w-5 h-5">{icon}</Icon></span>
      <h2 className="mt-4 text-[15px] font-medium text-navy-900">{title}</h2>
      <p className="mt-1 max-w-sm text-sm leading-5 text-navy-500">{body}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  );
}

/** Placeholder shaped like the final list (table rows on xl, cards below) so nothing jumps when data arrives. */
function SkeletonRows() {
  return (
    <div aria-busy="true" aria-label="Loading employees">
      <div className="hidden divide-y divide-navy-100 xl:block">
        {Array.from({ length: PAGE_SIZE }, (_, row) => (
          <div key={row} className="flex items-center gap-4 px-5 py-3.5">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="ml-auto h-5 w-20" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:hidden">
        {Array.from({ length: 4 }, (_, card) => (
          <div key={card} className="rounded-card border border-navy-100 p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-44 max-w-full" /></div>
            </div>
            <div className="mt-4 flex gap-1.5"><Skeleton className="h-5 w-20" /><Skeleton className="h-5 w-16" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EmployeeFormDialog({ employee, viewer, roles, branches, allEmployees, onClose, onSaved }: {
  employee?: Employee; viewer: Viewer; roles: RoleSummary[]; branches: BranchOption[]; allEmployees: Employee[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const router = useRouter();
  const { token } = useAuth();
  const isEdit = !!employee;
  const isSelf = employee?.id === viewer.id;
  // Roles come from GET /roles. Managers cannot assign the admin role. Inactive roles are offered
  // only when the employee already holds one, so an old assignment still shows its current value.
  const roleOptions = useMemo<RoleOption[]>(() => {
    const options = roles
      .filter((role) => (role.is_active || role.slug === employee?.role) && !isHiddenFromViewer(viewer.role, role.slug))
      .map(({ slug, name }) => ({ slug, name }));
    const current = employee?.role;
    if (current && !options.some((role) => role.slug === current)) {
      return [{ slug: current, name: current.replaceAll("_", " ") }, ...options];
    }
    return options;
  }, [roles, employee, viewer.role]);
  const [initialValues] = useState<FormValues>(() => ({
    name: employee?.name ?? "", email: employee?.email ?? "", phone: toIndianLocal(employee?.phone),
    role: employee?.role ?? roleOptions.find((role) => role.slug === "sales_executive")?.slug ?? roleOptions[0]?.slug ?? "",
    branch: (employee?.branch as EmployeeBranch) ?? "",
    manager_id: employee?.manager_id ?? "",
    is_active: employee?.is_active ?? true, password: "",
  }));
  const [values, setValues] = useState<FormValues>(initialValues);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const isDirty = JSON.stringify(values) !== JSON.stringify(initialValues);

  // Closing (Cancel, ×, Escape) with unsaved edits asks first. Nothing closes while a save is in flight.
  const requestClose = useCallback(() => {
    if (isSaving) return;
    if (isDirty && !window.confirm("Discard your unsaved changes?")) return;
    onClose();
  }, [isSaving, isDirty, onClose]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") requestClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [requestClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const accessToken = token;
    if (!accessToken) { setError("Sign in again before saving."); return; }
    // Only an edited or newly entered number must be a valid Indian mobile; untouched legacy values don't block other edits.
    if (values.phone && values.phone !== toIndianLocal(employee?.phone) && !INDIAN_MOBILE.test(values.phone)) {
      setPhoneTouched(true); setError("Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9."); return;
    }
    if (values.password && !(values.password.length >= 8 && /[A-Za-z]/.test(values.password) && /\d/.test(values.password))) {
      setError("Password must be at least 8 characters and include a letter and a digit."); return;
    }
    setIsSaving(true); setError("");
    try {
      if (employee) {
        const patch: EmployeeUpdate = {};
        if (values.name.trim() !== employee.name) patch.name = values.name.trim();
        if (values.email.trim().toLowerCase() !== employee.email) patch.email = values.email.trim();
        if (values.phone !== toIndianLocal(employee.phone)) patch.phone = values.phone ? `+91${values.phone}` : null;
        if (values.role !== employee.role) patch.role = values.role;
        const branchVal = values.branch || null;
        if (branchVal !== (employee.branch ?? null)) patch.branch = branchVal;
        if (values.is_active !== employee.is_active) patch.is_active = values.is_active;
        if (values.password) patch.password = values.password;
        const newMgr = values.manager_id === "" ? null : Number(values.manager_id);
        if (newMgr !== (employee.manager_id ?? null)) patch.manager_id = newMgr;
        if (Object.keys(patch).length > 0) await updateEmployee(accessToken, employee.id, patch);
        onSaved(Object.keys(patch).length > 0 ? `${values.name.trim()} was updated.` : "No changes to save.");
      } else {
        await createEmployee(accessToken, {
          name: values.name.trim(), email: values.email.trim(), role: values.role,
          password: values.password,
          ...(values.phone ? { phone: `+91${values.phone}` } : {}),
          ...(values.branch ? { branch: values.branch } : {}),
          ...(values.manager_id !== "" ? { manager_id: Number(values.manager_id) } : {}),
        });
        onSaved(`${values.name.trim()} was added to the team.`);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.kind === "invalid_credentials") { router.push("/"); return; }
      setError(caught instanceof ApiError ? caught.message : "Employee could not be saved. Please try again.");
    } finally { setIsSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-navy-900/45 backdrop-blur-[2px] sm:items-center sm:p-6">
      <section className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-dialog bg-white shadow-lg motion-safe:animate-dialog-in sm:max-w-2xl sm:rounded-dialog" role="dialog" aria-modal="true" aria-labelledby="employee-form-title">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-brand-gradient" />
        <header className="flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-6 sm:px-6">
          <div>
            <h2 id="employee-form-title" className="text-[17px] font-semibold leading-6 tracking-[-0.011em] text-navy-900">{isEdit ? "Edit employee" : "Add employee"}</h2>
            <p className="mt-1 text-sm leading-5 text-navy-500">{isEdit ? "Update details, role or access." : "Create a login for a new team member."}</p>
          </div>
          <button type="button" onClick={requestClose} aria-label="Close" className={`tap-square -mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-control text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-800 sm:size-9 ${FOCUS_RING}`}><Icon className="w-5 h-5">{icons.close}</Icon></button>
        </header>

        <form onSubmit={submit} className="flex flex-1 flex-col min-h-0">
          <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto px-5 pb-5 pt-2 sm:grid-cols-2 sm:px-6">
            <label className="crm-field-label sm:col-span-2">Full name<input required maxLength={120} value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Anu Raj" className={`crm-input ${FIELD_CLASS}`} /></label>
            <label className="crm-field-label">Email<input required type="email" value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="anu@ogera.com" className={`crm-input ${FIELD_CLASS}`} /></label>
            <div className="crm-field-label">
              <label htmlFor="employee-phone">Phone</label>
              <div className={`${FIELD_GROUP} ${phoneTouched && values.phone && !INDIAN_MOBILE.test(values.phone) ? "border-danger-600 focus-within:ring-danger-600/20" : "border-navy-200 hover:border-navy-300 focus-within:border-brand-600 focus-within:ring-brand-600/20"}`}>
                <span className="flex min-h-11 select-none items-center gap-1.5 rounded-l-control border-r border-navy-200 bg-navy-50 px-3 text-sm font-medium text-navy-700 sm:min-h-9">
                  <span aria-hidden="true">🇮🇳</span> +91
                </span>
                <input
                  id="employee-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={values.phone}
                  onChange={(e) => set("phone", toIndianLocal(e.target.value))}
                  onBlur={() => setPhoneTouched(true)}
                  placeholder="98765 43210"
                  aria-invalid={phoneTouched && !!values.phone && !INDIAN_MOBILE.test(values.phone)}
                  className="tap min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base font-medium text-navy-800 outline-none placeholder:font-normal placeholder:text-navy-500 sm:min-h-9 sm:text-sm"
                />
              </div>
              {phoneTouched && values.phone && !INDIAN_MOBILE.test(values.phone) && (
                <span className="text-xs font-medium text-danger-600">Enter a valid Indian mobile number (starts with 6–9).</span>
              )}
            </div>
            <label className="crm-field-label">Role
              <select value={values.role} disabled={isSelf} onChange={(e) => set("role", e.target.value)} className={`crm-select capitalize ${FIELD_CLASS}`}>
                {roleOptions.map((role) => <option key={role.slug} value={role.slug}>{role.name}</option>)}
              </select>
              {isSelf && <span className="text-xs font-normal text-navy-500">You can&apos;t change your own role.</span>}
            </label>
            <label className="crm-field-label">Branch
              <select value={values.branch} onChange={(e) => set("branch", e.target.value as EmployeeBranch | "")} className={`crm-select capitalize ${FIELD_CLASS}`}>
                <option value="">— Select branch —</option>
                {branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
              </select>
            </label>
            <label className="crm-field-label">Reports to
              <select
                value={values.manager_id}
                onChange={(e) => set("manager_id", e.target.value === "" ? "" : Number(e.target.value))}
                className={`crm-select ${FIELD_CLASS}`}
              >
                <option value="">— No manager —</option>
                {allEmployees
                  .filter((emp) => emp.is_active && emp.id !== employee?.id)
                  .map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({roleLabel(emp.role)})
                    </option>
                  ))}
              </select>
            </label>
            <div className="crm-field-label">
              <label htmlFor="employee-password">{isEdit ? "New password" : "Password"}</label>
              <div className={`${FIELD_GROUP} border-navy-200 hover:border-navy-300 focus-within:border-brand-600 focus-within:ring-brand-600/20`}>
                <input
                  id="employee-password"
                  required={!isEdit}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={values.password}
                  onChange={(e) => { set("password", e.target.value); setCopied(false); }}
                  placeholder={isEdit ? "Leave blank to keep current" : "8+ chars, letter and digit"}
                  className="tap min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base font-medium text-navy-800 outline-none placeholder:font-normal placeholder:text-navy-500 sm:min-h-9 sm:text-sm"
                />
                {values.password && (
                  <button type="button" onClick={() => { void copyText(values.password).then((ok) => { if (ok) setCopied(true); else setError("Couldn't copy automatically. Select the password and copy it manually."); }); }} aria-label="Copy password" title={copied ? "Copied" : "Copy password"} className={`tap-square flex size-11 shrink-0 items-center justify-center rounded-control transition-colors sm:size-9 ${FOCUS_RING} ${copied ? "text-success-600" : "text-navy-400 hover:bg-navy-100 hover:text-navy-700"}`}>
                    <Icon>{copied ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <><rect width="12" height="12" x="9" y="9" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></>}</Icon>
                  </button>
                )}
                <button type="button" onClick={() => setShowPassword((previous) => !previous)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} title={showPassword ? "Hide password" : "Show password"} className={`tap-square flex size-11 shrink-0 items-center justify-center rounded-control text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-700 sm:size-9 ${FOCUS_RING}`}>
                  <Icon>{showPassword
                    ? <><path d="M3 3l18 18" /><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.5 9.5 6a14.6 14.6 0 0 1-3.2 3.6M6.5 7.6A14.4 14.4 0 0 0 2.5 12c1 1.5 4.5 6 9.5 6a9.6 9.6 0 0 0 4-.9" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>
                    : <><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="3" /></>}</Icon>
                </button>
                <button type="button" onClick={() => { set("password", generatePassword()); setShowPassword(true); setCopied(false); }} aria-label="Generate a strong password" title="Generate a strong password" className={`m-1 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[8px] bg-brand-50 px-2.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100 sm:min-h-7 ${FOCUS_RING}`}>
                  <Icon className="w-3.5 h-3.5"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" /></Icon>
                  Generate
                </button>
              </div>
            </div>

            {isEdit && (
              <label className="flex min-h-11 items-center justify-between gap-4 rounded-control border border-navy-200 bg-navy-50/50 px-4 py-3 text-sm sm:col-span-2">
                <span><span className="block font-medium text-navy-900">Account active</span><span className="block text-xs text-navy-500">{isSelf ? "You can't deactivate your own account." : "Inactive employees can't sign in."}</span></span>
                <input type="checkbox" checked={values.is_active} disabled={isSelf} onChange={(e) => set("is_active", e.target.checked)} className="size-5 accent-brand-600" />
              </label>
            )}

            {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700 sm:col-span-2">{error}</p>}
          </div>

          <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-navy-100 bg-navy-50/70 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:px-6">
            <button type="button" disabled={isSaving} onClick={requestClose} className={secondaryButton}>Cancel</button>
            <button type="submit" disabled={isSaving} className={primaryButton}>{isSaving ? "Saving…" : isEdit ? "Save changes" : "Add employee"}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default function EmployeesPage() {
  // The list reads ?q, ?role, ?branch and ?page, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <EmployeesContent />
    </Suspense>
  );
}

function EmployeesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOnline = useOnlineStatus();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  // Filters and page start from the URL, so a refresh or a shared link keeps the same view.
  // searchInput follows every keystroke; search (used for filtering and the URL) follows it after a short pause.
  const [searchInput, setSearchInput] = useState(() => searchParams.get("q") ?? "");
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [timeoutRetries, setTimeoutRetries] = useState(0);
  // "" means no filter chosen; the dropdowns then show only their label.
  const [roleFilter, setRoleFilter] = useState(() => searchParams.get("role") ?? "");
  const [branchFilter, setBranchFilter] = useState(() => searchParams.get("branch") ?? "");
  const [page, setPage] = useState(() => Math.max(1, Number(searchParams.get("page")) || 1));
  const [selected, setSelected] = useState<Employee | null>(null);
  const [editor, setEditor] = useState<{ employee?: Employee } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  /** Branch names come from the company's own branch list (Settings → Branches). employee.branch is the code. */
  const branchName = (code: string) => branches.find((b) => b.code === code)?.name ?? code;
  const exportRef = useRef<HTMLDivElement>(null);

  const { token, user } = useAuth();
  const viewer = useMemo<Viewer | null>(() => {
    if (!user) return null;
    return { id: user.id, role: user.role };
  }, [user]);

  const load = useCallback(async (reason: string, options: { background?: boolean } = {}) => {
    logEvent(`load triggered: ${reason}`, { path: window.location.pathname, online: navigator.onLine });
    const accessToken = token;
    if (!accessToken) { setState({ status: "error", error: { kind: "auth", message: "Sign in to view your team." } }); return; }
    // A background refresh keeps the current list on screen instead of showing the skeleton again.
    if (options.background) setIsRefreshing(true); else setState({ status: "loading" });
    try {
      // Employees are required. Roles and branches only feed the filters and forms, so one failing does not hide the list.
      const [employeesOutcome, rolesOutcome, branchesOutcome] = await Promise.allSettled([
        listAllEmployees(accessToken), listRoles(accessToken), listBranches(accessToken),
      ]);
      if (rolesOutcome.status === "fulfilled") setRoles(rolesOutcome.value.items);
      if (branchesOutcome.status === "fulfilled") setBranches(branchesOutcome.value);
      setLookupError(rolesOutcome.status === "rejected" || branchesOutcome.status === "rejected"
        ? "Some filters couldn't be loaded. Refresh the page to try again." : "");
      if (employeesOutcome.status === "rejected") throw employeesOutcome.reason;
      setState({ status: "ready", employees: employeesOutcome.value.employees, syncedAt: new Date() });
      setRefreshError("");
      setTimeoutRetries(0);
    } catch (error) {
      const apiError = error instanceof ApiError ? error : new ApiError("unknown", "Something went wrong. Please try again.");
      if (options.background) {
        // Keep the rows already on screen and say the refresh failed.
        setState((previous) => (previous.status === "ready" ? previous : { status: "error", error: apiError }));
        setRefreshError(apiError.message);
      } else {
        setState({ status: "error", error: apiError });
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load("page opened"); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Recover automatically when the connection returns after an offline/network failure.
  const failedOffline = state.status === "error" && (state.error.kind === "offline" || state.error.kind === "network");
  useEffect(() => {
    if (!isOnline || !failedOffline) return;
    const timer = window.setTimeout(() => { void load("connection restored"); }, 0);
    return () => window.clearTimeout(timer);
  }, [isOnline, failedOffline, load]);

  // A timed-out load is retried a few times with a growing delay. A manual "Try again" still works after that.
  const timedOut = state.status === "error" && state.error.kind === "timeout";
  useEffect(() => {
    if (!timedOut || timeoutRetries >= MAX_TIMEOUT_RETRIES) return;
    const timer = window.setTimeout(() => {
      setTimeoutRetries((count) => count + 1);
      void load("timeout retry");
    }, TIMEOUT_RETRY_BASE_MS * (timeoutRetries + 1));
    return () => window.clearTimeout(timer);
  }, [timedOut, timeoutRetries, load]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Close the export dropdown when the user clicks anywhere outside it.
  useEffect(() => {
    if (!exportOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) setExportOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [exportOpen]);

  // Filtering waits briefly after the last keystroke, so typing a word doesn't re-filter on every letter.
  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(() => { setSearch(searchInput); setPage(1); }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  // Keep the filters and page in the URL. replaceState (not router.push) so typing never adds history entries.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const term = search.trim();
    const entries: [string, string, string][] = [["q", term, ""], ["role", roleFilter, ""], ["branch", branchFilter, ""], ["page", String(page), "1"]];
    for (const [key, value, fallback] of entries) {
      if (value && value !== fallback) params.set(key, value); else params.delete(key);
    }
    const query = params.toString();
    const next = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", next);
  }, [search, roleFilter, branchFilter, page]);

  // Escape closes the details or delete dialog. While the add/edit form is open, the form handles Escape itself.
  useEffect(() => {
    if (!selected && !deleteTarget) return;
    if (editor) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (deleteTarget) { if (!isDeleting) setDeleteTarget(null); } else setSelected(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selected, deleteTarget, editor, isDeleting]);

  // Refresh the opened employee from GET /employees/{id} so the dialog is never stale.
  const selectedId = selected?.id;
  useEffect(() => {
    if (selectedId === undefined || !token) return;
    let cancelled = false;
    getEmployee(token, selectedId)
      .then((fresh) => { if (!cancelled) setSelected(fresh); })
      .catch(() => { /* keep the list data; the list view surfaces errors */ });
    return () => { cancelled = true; };
  }, [selectedId, token]);

  // Admin-role accounts are never shown to any viewer (hidden server-side; filtered here for defense-in-depth).
  // Managers additionally cannot see manager-role employees.
  const employees = useMemo(() => {
    const all = state.status === "ready" ? state.employees : [];
    return all.filter((e) => !isHiddenFromViewer(viewer?.role, e.role));
  }, [state, viewer]);
  // Managers cannot filter by admin or manager role either. "All roles" (value "") is the default and is listed first,
  // matching "All Branches", so the dropdown always shows which filter is active.
  const roleOptions = useMemo<FilterOption[]>(() => {
    return [
      { value: "", label: "All roles" },
      ...roles
        .filter((role) => !isHiddenFromViewer(viewer?.role, role.slug))
        .map((role) => ({ value: role.slug, label: role.name })),
    ];
  }, [roles, viewer]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return employees.filter((employee) =>
      (!roleFilter || employee.role === roleFilter) &&
      (!branchFilter || employee.branch === branchFilter) &&
      (!term || [employee.name, employee.email, employee.phone ?? "", roleLabel(employee.role), employee.branch ?? ""].some((field) => field.toLowerCase().includes(term))));
  }, [employees, search, roleFilter, branchFilter]);

  const isReady = state.status === "ready";
  const isSearching = searchInput.trim() !== search.trim();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function handleSaved(message: string) {
    setEditor(null); setSelected(null); setToast(message); void load("employee saved", { background: true });
  }

  function clearFilters() {
    setSearchInput(""); setSearch(""); setRoleFilter(""); setBranchFilter(""); setPage(1);
  }

  async function confirmDelete() {
    if (!deleteTarget || !token) { setDeleteError("Sign in again before deleting."); return; }
    setIsDeleting(true); setDeleteError("");
    try {
      await deleteEmployee(token, deleteTarget.id);
      setToast(`${deleteTarget.name} was removed.`);
      setDeleteTarget(null); setSelected(null); void load("employee deleted", { background: true });
    } catch (error) {
      if (error instanceof ApiError && error.kind === "invalid_credentials") { router.push("/"); return; }
      setDeleteError(error instanceof ApiError ? error.message : "Employee could not be deleted. Please try again.");
    } finally { setIsDeleting(false); }
  }

  const isSearchFiltered = filtered.length !== employees.length;
  const exportMenuItem = `flex min-h-11 w-full items-center gap-2.5 rounded-control px-3 text-sm text-navy-700 transition-colors hover:bg-navy-50 sm:min-h-9 ${FOCUS_RING}`;

  return (
    <div className="flex min-h-full flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Employees</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        {/* Page actions live here, not in the top bar: the top bar is for search, alerts and the account on every page. */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-navy-500">
            {!isReady
              ? "Loading the team…"
              : <><span className="font-medium text-navy-800">{filtered.length.toLocaleString()}</span> {isSearchFiltered ? `of ${employees.length} employees match` : filtered.length === 1 ? "employee" : "employees"}</>}
          </p>
          <div className="flex items-center gap-2">
            <div ref={exportRef} className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((open) => !open)}
                disabled={!isReady || filtered.length === 0}
                aria-haspopup="true"
                aria-expanded={exportOpen}
                aria-label="Export"
                title="Export"
                className={secondaryButton}
              >
                <Icon className="h-4 w-4 shrink-0">{icons.download}</Icon>
                <span className="hidden sm:inline">Export</span>
                <Icon className="hidden h-3.5 w-3.5 opacity-60 sm:block">{icons.chevronDown}</Icon>
              </button>
              {exportOpen && (
                <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-44 rounded-card border border-navy-200 bg-white p-1.5 shadow-lg">
                  <button role="menuitem" type="button" onClick={() => { downloadCsv(filtered); setExportOpen(false); }} className={exportMenuItem}>
                    <Icon className="h-4 w-4 shrink-0 text-navy-400">{icons.download}</Icon>
                    CSV
                  </button>
                  <button role="menuitem" type="button" onClick={() => { downloadXls(filtered); setExportOpen(false); }} className={exportMenuItem}>
                    <Icon className="h-4 w-4 shrink-0 text-navy-400">{icons.download}</Icon>
                    Excel (.xls)
                  </button>
                </div>
              )}
            </div>
            <Button variant="primary" onClick={() => setEditor({})} leadingIcon={<Icon className="h-4 w-4 shrink-0">{icons.plus}</Icon>}>Add employee</Button>
          </div>
        </div>

        {toast && <p role="status" className="flex items-center gap-2 rounded-control border border-success-200 bg-success-50 px-4 py-3 text-sm font-medium text-success-600"><Icon>{icons.active}</Icon> {toast}</p>}

        {!isOnline && isReady && (
          <p role="status" className="flex items-center gap-2 rounded-control border border-warning-200 bg-warning-50 px-4 py-2.5 text-sm text-warning-600">
            <Icon>{icons.wifiOff}</Icon> You&apos;re offline — showing the last synced data.
          </p>
        )}

        {isRefreshing && (
          <p role="status" className="text-xs font-medium text-navy-500">Updating the list…</p>
        )}
        {refreshError && (
          <p role="alert" className="flex items-center gap-2 rounded-control border border-danger-200 bg-danger-50 px-4 py-2.5 text-sm text-danger-700">
            <Icon>{icons.alert}</Icon> Couldn&apos;t refresh the list. Showing the last loaded data. {refreshError}
          </p>
        )}
        {lookupError && (
          <p role="status" className="flex items-center gap-2 rounded-control border border-warning-200 bg-warning-50 px-4 py-2.5 text-sm text-warning-600">
            <Icon>{icons.alert}</Icon> {lookupError}
          </p>
        )}

        <Card padded={false} accent aria-label="Employee list" className="flex min-w-0 flex-col">
          {/* Toolbar: search and the two filters */}
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex w-full flex-col gap-1 lg:w-72">
              <div className="relative flex w-full items-center">
                <label className="sr-only" htmlFor="employee-search">Search employees</label>
                <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400">{icons.search}</Icon>
                <input
                  id="employee-search"
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Name, email or phone"
                  className={`crm-input pl-9 ${FIELD_CLASS} ${searchInput ? "pr-11 sm:pr-9" : "pr-3"}`}
                />
                {searchInput && (
                  <button type="button" onClick={() => { setSearchInput(""); setSearch(""); setPage(1); }} aria-label="Clear search" className={`absolute right-0.5 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-control text-navy-400 hover:text-navy-800 sm:right-1 sm:size-7 ${FOCUS_RING}`}>
                    <Icon className="h-3.5 w-3.5">{icons.close}</Icon>
                  </button>
                )}
              </div>
              {/* Own line between the search box and the filters. Space is reserved so the layout doesn't jump. */}
              <span role="status" className={`px-1 text-xs text-navy-500 ${isSearching ? "" : "sr-only"}`}>{isSearching ? "Searching…" : ""}</span>
            </div>

            <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
              <FilterSelect fit className="w-full sm:w-auto [&>button]:w-full" label="Role" value={roleFilter} onChange={(value) => { setRoleFilter(value); setPage(1); }} options={roleOptions} />
              <FilterSelect fit className="w-full sm:w-auto [&>button]:w-full" label="Branch" value={branchFilter} onChange={(value) => { setBranchFilter(value); setPage(1); }} options={[
                { value: "", label: "All branches" },
                ...branches.map((b) => ({ value: b.code, label: b.name })),
              ]} />
            </div>
          </div>

          {/* Body */}
          {state.status === "loading" ? (
            <SkeletonRows />
          ) : state.status === "error" ? (
            state.error.kind === "auth" || state.error.kind === "invalid_credentials" ? (
              <Notice tone="amber" icon={icons.lock} title="Session expired" body={state.error.message}>
                <button type="button" onClick={() => router.push("/")} className={primaryButton}>Sign in again</button>
              </Notice>
            ) : state.error.kind === "forbidden" ? (
              <Notice tone="amber" icon={icons.lock} title="Access denied" body="Your account isn't allowed to view employees. Ask an admin to update your role." />
            ) : state.error.kind === "offline" || state.error.kind === "network" ? (
              <Notice tone="amber" icon={icons.wifiOff} title={state.error.kind === "offline" ? "You're offline" : "Can't reach the server"} body={`${state.error.message} We'll reload automatically when you're back online.`}>
                <button type="button" onClick={() => void load("Try again button")} className={secondaryButton}>Try again</button>
              </Notice>
            ) : (
              <Notice
                tone="rose"
                icon={icons.alert}
                title="Couldn't load employees"
                body={`${state.error.message}${state.error instanceof ApiError && state.error.status ? `  ·  HTTP ${state.error.status}` : ""}`}
              >
                <button type="button" onClick={() => void load("Try again button")} className={secondaryButton}>Try again</button>
              </Notice>
            )
          ) : filtered.length === 0 ? (
            <Notice tone="green" icon={icons.users} title={employees.length === 0 ? "No employees yet" : "No matches found"} body={employees.length === 0 ? "Add your first team member to get started." : "Try a different search term or adjust your filters."}>
              {employees.length === 0
                ? <button type="button" onClick={() => setEditor({})} className={primaryButton}><Icon className="h-4 w-4">{icons.plus}</Icon> Add employee</button>
                : <button type="button" onClick={clearFilters} className={secondaryButton}>Clear filters</button>}
            </Notice>
          ) : (
            <>
              {/* Wide screens: the employee table. Smaller screens use the cards below. */}
              <TableWrap className="hidden xl:block">
                <Table className="min-w-[900px]">
                  <THead>
                    <tr>
                      <Th>Name</Th>
                      <Th>Email</Th>
                      <Th>Role</Th>
                      <Th>Branch</Th>
                      <Th>Status</Th>
                      <Th>Phone</Th>
                      <Th align="right">Actions</Th>
                    </tr>
                  </THead>
                  <tbody>
                    {pageRows.map((employee) => {
                      const isSelf = employee.id === viewer?.id;
                      const canEdit = true;
                      const canDelete = !isSelf;
                      return (
                        <Tr key={employee.id} interactive onClick={() => setSelected(employee)}>
                          <Td>
                            <div className="flex items-center gap-2.5">
                              <Avatar employee={employee} size="sm" />
                              <button type="button" onClick={() => setSelected(employee)} className={`whitespace-nowrap rounded-sm text-left font-medium text-navy-900 transition-colors hover:text-brand-700 ${FOCUS_RING}`}>{employee.name}</button>
                              {isSelf && <UiStatusPill tone="brand" dot={false} size="sm">You</UiStatusPill>}
                            </div>
                          </Td>
                          <Td className="whitespace-nowrap" onClick={stop}>
                            <a href={`mailto:${employee.email}`} className={`rounded-sm text-navy-700 underline decoration-navy-200 underline-offset-2 transition-colors hover:text-brand-700 hover:decoration-brand-600 ${FOCUS_RING}`}>{employee.email}</a>
                          </Td>
                          <Td><RoleBadge role={employee.role} /></Td>
                          <Td className="whitespace-nowrap capitalize">{employee.branch ? branchName(employee.branch) : <span className="text-navy-400">—</span>}</Td>
                          <Td><StatusPill active={employee.is_active} /></Td>
                          <Td className="whitespace-nowrap tabular-nums">{formatPhone(employee.phone) ?? <span className="text-navy-400">Not added</span>}</Td>
                          <Td align="right" className="whitespace-nowrap" onClick={stop}>
                            <span className="inline-flex items-center gap-1">
                              {canEdit && (
                                <button type="button" onClick={() => setEditor({ employee })} aria-label={`Edit ${employee.name}`} title="Edit" className={buttonClass("ghost", "sm", "px-2.5 2xl:px-3")}>
                                  <Icon className="h-3.5 w-3.5">{icons.edit}</Icon><span className="hidden 2xl:inline">Edit</span>
                                </button>
                              )}
                              {canDelete && (
                                <button type="button" onClick={() => { setDeleteError(""); setDeleteTarget(employee); }} aria-label={`Delete ${employee.name}`} title="Delete" className={buttonClass("ghost", "sm", "px-2.5 text-danger-600 hover:bg-danger-50 2xl:px-3")}>
                                  <Icon className="h-3.5 w-3.5">{icons.trash}</Icon><span className="hidden 2xl:inline">Delete</span>
                                </button>
                              )}
                            </span>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>

              {/* Phones and tablets: one card per employee, two columns from sm */}
              <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:hidden">
                {pageRows.map((employee) => {
                  const canEdit = true;
                  const canDelete = employee.id !== viewer?.id;
                  return (
                    <article key={employee.id} className="flex flex-col overflow-hidden rounded-card border border-navy-200/80 bg-white shadow-xs transition-colors hover:border-brand-300">
                      <button type="button" onClick={() => setSelected(employee)} className={`block w-full p-4 text-left ${FOCUS_RING} focus-visible:ring-inset`}>
                        <div className="flex items-center gap-3">
                          <Avatar employee={employee} />
                          <div className="min-w-0 flex-1">
                            <h3 className="flex items-center gap-2 text-[15px] font-medium leading-snug text-navy-900">
                              <span className="truncate">{employee.name}</span>
                              {employee.id === viewer?.id && <UiStatusPill tone="brand" dot={false} size="sm" className="shrink-0">You</UiStatusPill>}
                            </h3>
                            <p className="mt-0.5 truncate text-[13px] text-navy-500">{employee.email}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <RoleBadge role={employee.role} />
                          <StatusPill active={employee.is_active} />
                          {employee.branch && <UiStatusPill dot={false} className="capitalize">{branchName(employee.branch)}</UiStatusPill>}
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 text-[13px] text-navy-600">
                          <Icon className="h-3.5 w-3.5 shrink-0 text-navy-400">{icons.phone}</Icon>
                          <span className="truncate tabular-nums">{formatPhone(employee.phone) ?? "No phone added"}</span>
                        </div>
                        <div className="mt-3 border-t border-navy-100 pt-2.5 text-xs text-navy-500">Joined {formatJoined(employee.created_at)}</div>
                      </button>
                      {canEdit && (
                        <div className="grid grid-cols-2 gap-1 border-t border-navy-100 bg-navy-50/60 p-1.5">
                          <button type="button" onClick={() => setEditor({ employee })} aria-label={`Edit ${employee.name}`} className={buttonClass("ghost", "md", "w-full")}>
                            <Icon className="h-3.5 w-3.5">{icons.edit}</Icon> Edit
                          </button>
                          {canDelete && (
                            <button type="button" onClick={() => { setDeleteError(""); setDeleteTarget(employee); }} aria-label={`Delete ${employee.name}`} className={buttonClass("ghost", "md", "w-full text-danger-600 hover:bg-danger-50")}>
                              <Icon className="h-3.5 w-3.5">{icons.trash}</Icon> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <Pager page={currentPage} pageSize={PAGE_SIZE} total={filtered.length} noun="employees" onPage={setPage} label="Employees pagination" />
            </>
          )}
        </Card>
      </div>

      {/* Detail dialog. Hidden (not closed) while the edit form or the delete question is open, so Cancel brings it back. */}
      {viewer && (
        <Modal
          open={!!selected && !editor && !deleteTarget}
          onClose={() => setSelected(null)}
          title={selected?.name ?? ""}
          description={selected ? (
            <span className="flex flex-wrap items-center gap-2"><RoleBadge role={selected.role} /><StatusPill active={selected.is_active} /></span>
          ) : undefined}
          footer={selected ? <>
            {selected.id !== viewer.id && (
              <Button variant="danger" onClick={() => { setDeleteError(""); setDeleteTarget(selected); }} leadingIcon={<Icon>{icons.trash}</Icon>}>Delete</Button>
            )}
            <Button variant="primary" onClick={() => setEditor({ employee: selected })} leadingIcon={<Icon>{icons.edit}</Icon>}>Edit</Button>
          </> : undefined}
        >
          {selected && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3"><Avatar employee={selected} size="lg" /><p className="min-w-0 truncate text-sm text-navy-500">{selected.email}</p></div>
              <dl className="divide-y divide-navy-100 rounded-control border border-navy-200 text-sm">
                {[
                  { label: "Email", value: selected.email },
                  { label: "Phone", value: formatPhone(selected.phone) ?? "Not added" },
                  { label: "Branch", value: selected.branch ? branchName(selected.branch) : "Not assigned" },
                  { label: "Member since", value: formatDate(selected.created_at) },
                  { label: "Last updated", value: formatDate(selected.updated_at) },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-3">
                    <dt className="shrink-0 text-navy-500">{row.label}</dt>
                    <dd className="min-w-0 truncate font-medium text-navy-900">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </Modal>
      )}

      {editor && viewer && <EmployeeFormDialog employee={editor.employee} viewer={viewer} roles={roles} branches={branches} allEmployees={state.status === "ready" ? state.employees : []} onClose={() => setEditor(null)} onSaved={handleSaved} />}

      {deleteTarget && (
        // Phones: bottom sheet. From sm up: centred dialog. An alertdialog, so it stays hand-built rather than the shared Modal.
        <div className="fixed inset-0 z-[1110] flex items-end overflow-y-auto overscroll-contain bg-navy-900/45 backdrop-blur-[2px] sm:grid sm:place-items-center sm:p-6">
          <section className="relative w-full overflow-hidden rounded-t-dialog bg-white shadow-lg motion-safe:animate-dialog-in sm:max-w-md sm:rounded-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-employee-title">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-danger-600" />
            <div className="px-5 pt-6 sm:px-6">
              <h2 id="delete-employee-title" className="text-[17px] font-semibold leading-6 text-navy-900">Delete employee?</h2>
              <p className="mt-2 text-sm leading-relaxed text-navy-600"><strong className="font-medium text-navy-900">{deleteTarget.name}</strong> will no longer be able to sign in. Their email stays reserved and their records are kept.</p>
              {deleteError && <p role="alert" className="mt-4 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700">{deleteError}</p>}
            </div>
            <footer className="mt-6 grid grid-cols-2 gap-2 border-t border-navy-100 bg-navy-50/70 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:px-6">
              <button type="button" disabled={isDeleting} onClick={() => setDeleteTarget(null)} className={secondaryButton}>Cancel</button>
              <button type="button" disabled={isDeleting} onClick={() => void confirmDelete()} className={buttonClass("destructive", "md")}>{isDeleting ? "Deleting…" : <>Delete<span className="hidden sm:inline"> employee</span></>}</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
