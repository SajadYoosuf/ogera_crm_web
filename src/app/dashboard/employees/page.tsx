"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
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
import { dmSans } from "@/lib/auth-fonts";
import FilterSelect, { type FilterOption } from "@/components/FilterSelect";

type LoadState =
  | { status: "loading" }
  | { status: "error"; error: ApiError | { kind: "auth"; message: string } }
  | { status: "ready"; employees: Employee[]; syncedAt: Date };

type Viewer = { id: number; role: string };
type FormValues = { name: string; email: string; phone: string; role: string; branch: EmployeeBranch | ""; manager_id: number | ""; is_active: boolean; password: string };
/** The fields the role pickers need from GET /roles. */
type RoleOption = Pick<RoleSummary, "slug" | "name">;

const AVATAR_TONES = ["bg-[#E7F5EE] text-[#0E4D3A]", "bg-[#E0F2FE] text-[#0B6AA8]", "bg-[#DCFCE7] text-[#167A44]", "bg-[#FEF3C7] text-[#9A6200]", "bg-[#FCE7F3] text-[#A8326E]"];
const ROLE_STYLES: Record<string, string> = {
  all: "bg-[#F0F0F3] text-[#3A3E4A]",
  admin: "bg-[#1A1C21] text-white",
  manager: "bg-[#F1EDFF] text-[#5B3FD6]",
  sales_executive: "bg-[#EEF4FF] text-[#1D5BBF]",
};
const DEFAULT_ROLE_STYLE = "bg-[#F0F0F3] text-[#3A3E4A]";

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

const ACCENT_BUTTON = "bg-[#0E4D3A] text-white transition-colors hover:bg-[#0B3E2F]";
/** Visible keyboard focus on every control (the design's focus colour). */
const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]";
// 44px tall on phones (touch target), 40px from sm up.
const primaryButton = `inline-flex h-11 items-center justify-center gap-2 rounded-[8px] px-4 text-sm font-semibold disabled:opacity-60 sm:h-10 ${ACCENT_BUTTON} ${FOCUS_RING}`;
const secondaryButton = `inline-flex h-11 items-center justify-center gap-2 rounded-[8px] border border-[#E1E1E6] bg-white px-4 text-sm font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:opacity-50 sm:h-10 ${FOCUS_RING}`;

/** Form fields: 16px on phones so iOS doesn't zoom on focus; green focus ring to match the theme. */
const FIELD_CLASS = "text-base sm:text-sm focus:border-[#0E4D3A] focus:ring-[#0E4D3A]/15";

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
    <span aria-hidden="true" className={`${dimension} flex shrink-0 items-center justify-center rounded-full font-bold ${AVATAR_TONES[employee.id % AVATAR_TONES.length]} ${employee.is_active ? "" : "opacity-60 grayscale"}`}>
      {initials(employee.name)}
    </span>
  );
}

function RoleBadge({ role }: { role: string }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-[6px] px-2.5 py-[3px] text-xs font-semibold capitalize ${ROLE_STYLES[role] ?? DEFAULT_ROLE_STYLE}`}>{roleLabel(role)}</span>;
}

function StatusPill({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-xs font-semibold ${active ? "bg-[#EAF8EF] text-[#17703F]" : "bg-[#F0F0F3] text-[#5F6473]"}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#2DB565]" : "bg-[#9AA0AC]"}`} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

/** Full-width state inside the list: errors, empty results. */
function Notice({ tone, icon, title, body, children }: { tone: "rose" | "amber" | "green"; icon: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  const toneClass = { rose: "bg-rose-50 text-rose-500", amber: "bg-amber-50 text-amber-600", green: "bg-[#E7F5EE] text-[#0E4D3A]" }[tone];
  return (
    <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
      <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${toneClass}`}><Icon className="w-6 h-6">{icon}</Icon></span>
      <h2 className="mt-4 text-[15px] font-bold tracking-tight text-[#1A1C21]">{title}</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#6B7080]">{body}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  );
}

/** Placeholder shaped like the final list (table rows on xl, cards below) so nothing jumps when data arrives. */
function SkeletonRows() {
  return (
    <div aria-busy="true" aria-label="Loading employees" className="animate-pulse">
      <div className="hidden divide-y divide-[#EFEFF2] xl:block">
        {Array.from({ length: PAGE_SIZE }, (_, row) => (
          <div key={row} className="flex items-center gap-4 px-4 py-4">
            <span className="h-8 w-8 shrink-0 rounded-full bg-[#ECECF0]" />
            <span className="h-3.5 w-32 rounded bg-[#ECECF0]" />
            <span className="h-3.5 w-40 rounded bg-[#F3F3F5]" />
            <span className="h-3.5 w-20 rounded bg-[#F3F3F5]" />
            <span className="ml-auto h-5 w-20 rounded-full bg-[#F3F3F5]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:hidden">
        {Array.from({ length: 4 }, (_, card) => (
          <div key={card} className="h-[150px] rounded-xl border border-[#EFEFF2] bg-[#FAFAFB] p-4">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 shrink-0 rounded-full bg-[#ECECF0]" />
              <div className="flex-1 space-y-2">
                <span className="block h-3.5 w-32 rounded bg-[#ECECF0]" />
                <span className="block h-3 w-44 max-w-full rounded bg-[#F3F3F5]" />
              </div>
            </div>
            <div className="mt-4 flex gap-1.5"><span className="h-5 w-20 rounded bg-[#ECECF0]" /><span className="h-5 w-16 rounded-full bg-[#F3F3F5]" /></div>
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
    <div className="fixed inset-0 z-[1100] bg-white overflow-y-auto sm:grid sm:place-items-center sm:p-4 sm:bg-[rgba(17,18,20,0.45)] sm:backdrop-blur-[5px]">
      <section className="flex h-dvh w-full flex-col bg-gray-50 sm:h-auto sm:min-h-0 sm:max-h-[90vh] sm:max-w-2xl sm:overflow-hidden sm:rounded-2xl sm:shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="employee-form-title">
        <header className="flex items-start justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5 border-b border-gray-100 bg-white shrink-0">
          <div>
            <h2 id="employee-form-title" className="text-lg font-extrabold text-[#0a192f] tracking-tight">{isEdit ? "Edit employee" : "Add employee"}</h2>
            <p className="text-sm text-gray-500 mt-0.5">{isEdit ? "Update details, role or access." : "Create a login for a new team member."}</p>
          </div>
          <button type="button" onClick={requestClose} aria-label="Close" className={`flex h-11 w-11 items-center justify-center rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors sm:h-9 sm:w-9 ${FOCUS_RING}`}><Icon className="w-5 h-5">{icons.close}</Icon></button>
        </header>

        <form onSubmit={submit} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="crm-field-label sm:col-span-2">Full name<input required maxLength={120} value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Anu Raj" className={`crm-input ${FIELD_CLASS}`} /></label>
            <label className="crm-field-label">Email<input required type="email" value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="anu@ogera.com" className={`crm-input ${FIELD_CLASS}`} /></label>
            <div className="crm-field-label">
              <label htmlFor="employee-phone">Phone</label>
              <div className={`flex items-center rounded-lg border bg-white shadow-xs transition-colors focus-within:ring-2 ${phoneTouched && values.phone && !INDIAN_MOBILE.test(values.phone) ? "border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/15" : "border-gray-200 hover:border-gray-300 focus-within:border-[#0E4D3A] focus-within:ring-[#0E4D3A]/15"}`}>
                <span className="flex min-h-11 select-none items-center gap-1.5 rounded-l-lg border-r border-gray-200 bg-gray-50 px-3 text-sm font-bold text-gray-700">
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
                  className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base sm:text-sm font-medium text-gray-900 outline-none placeholder:font-normal placeholder:text-gray-400"
                />
              </div>
              {phoneTouched && values.phone && !INDIAN_MOBILE.test(values.phone) && (
                <span className="text-[11px] font-medium text-rose-600">Enter a valid Indian mobile number (starts with 6–9).</span>
              )}
            </div>
            <label className="crm-field-label">Role
              <select value={values.role} disabled={isSelf} onChange={(e) => set("role", e.target.value)} className={`crm-select capitalize ${FIELD_CLASS}`}>
                {roleOptions.map((role) => <option key={role.slug} value={role.slug}>{role.name}</option>)}
              </select>
              {isSelf && <span className="text-[11px] font-normal text-gray-400">You can&apos;t change your own role.</span>}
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
              <div className="flex items-center rounded-lg border border-gray-200 bg-white shadow-xs transition-colors hover:border-gray-300 focus-within:border-[#0E4D3A] focus-within:ring-2 focus-within:ring-[#0E4D3A]/15">
                <input
                  id="employee-password"
                  required={!isEdit}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={values.password}
                  onChange={(e) => { set("password", e.target.value); setCopied(false); }}
                  placeholder={isEdit ? "Leave blank to keep current" : "8+ chars, letter and digit"}
                  className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base sm:text-sm font-medium text-gray-900 outline-none placeholder:font-normal placeholder:text-gray-400"
                />
                {values.password && (
                  <button type="button" onClick={() => { void copyText(values.password).then((ok) => { if (ok) setCopied(true); else setError("Couldn't copy automatically. Select the password and copy it manually."); }); }} aria-label="Copy password" title={copied ? "Copied" : "Copy password"} className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors sm:h-auto sm:w-auto sm:p-2 ${FOCUS_RING} ${copied ? "text-emerald-600" : "text-gray-400 hover:bg-gray-100 hover:text-gray-700"}`}>
                    <Icon>{copied ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <><rect width="12" height="12" x="9" y="9" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></>}</Icon>
                  </button>
                )}
                <button type="button" onClick={() => setShowPassword((previous) => !previous)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} title={showPassword ? "Hide password" : "Show password"} className={`flex h-11 w-11 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 sm:h-auto sm:w-auto sm:p-2 ${FOCUS_RING}`}>
                  <Icon>{showPassword
                    ? <><path d="M3 3l18 18" /><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.5 9.5 6a14.6 14.6 0 0 1-3.2 3.6M6.5 7.6A14.4 14.4 0 0 0 2.5 12c1 1.5 4.5 6 9.5 6a9.6 9.6 0 0 0 4-.9" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>
                    : <><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="3" /></>}</Icon>
                </button>
                <button type="button" onClick={() => { set("password", generatePassword()); setShowPassword(true); setCopied(false); }} aria-label="Generate a strong password" title="Generate a strong password" className={`m-1 inline-flex min-h-11 items-center gap-1.5 rounded-md bg-[#E7F5EE] px-2.5 text-xs font-bold text-[#0E4D3A] transition-colors hover:bg-[#D3EEDF] sm:min-h-0 sm:py-2 ${FOCUS_RING}`}>
                  <Icon className="w-3.5 h-3.5"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" /></Icon>
                  Generate
                </button>
              </div>
            </div>

            {isEdit && (
              <label className="sm:col-span-2 flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
                <span><span className="block font-semibold text-gray-800">Account active</span><span className="block text-xs text-gray-500">{isSelf ? "You can't deactivate your own account." : "Inactive employees can't sign in."}</span></span>
                <input type="checkbox" checked={values.is_active} disabled={isSelf} onChange={(e) => set("is_active", e.target.checked)} className="w-5 h-5 accent-[#0E4D3A]" />
              </label>
            )}

            {error && <p role="alert" className="sm:col-span-2 px-3 py-2.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-700">{error}</p>}
          </div>

          <footer className="grid grid-cols-2 gap-3 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-gray-100 bg-white shrink-0 sm:flex sm:justify-end sm:px-6 sm:pb-4">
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
  const rangeStart = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filtered.length);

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

  return (
    <div className={`${dmSans.className} flex min-h-full flex-col bg-[#F4FBF7]`}>
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="min-w-0 truncate text-[20px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Employees</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <div ref={exportRef} className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((open) => !open)}
              disabled={!isReady || filtered.length === 0}
              aria-haspopup="true"
              aria-expanded={exportOpen}
              aria-label="Export"
              title="Export"
              className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-[8px] border border-[#DEE1E5] bg-white px-2.5 text-sm font-medium text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:opacity-50 md:h-10 md:px-3.5 ${FOCUS_RING}`}
            >
              <Icon className="h-4 w-4 shrink-0">{icons.download}</Icon>
              <span className="hidden md:inline">Export</span>
              <Icon className="hidden h-3.5 w-3.5 opacity-60 md:block">{icons.chevronDown}</Icon>
            </button>
            {exportOpen && (
              <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-[160px] rounded-xl border border-[#E7E7EA] bg-white py-1.5 shadow-lg">
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => { downloadCsv(filtered); setExportOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-3 text-sm text-[#3A3E4A] hover:bg-[#F3F3F5] sm:py-2"
                >
                  <Icon className="h-4 w-4 shrink-0">{icons.download}</Icon>
                  CSV
                </button>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => { downloadXls(filtered); setExportOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-3 text-sm text-[#3A3E4A] hover:bg-[#F3F3F5] sm:py-2"
                >
                  <Icon className="h-4 w-4 shrink-0">{icons.download}</Icon>
                  Excel (.xls)
                </button>
              </div>
            )}
          </div>
          <button type="button" onClick={() => setEditor({})} className={`inline-flex h-11 items-center justify-center gap-2 rounded-[8px] px-2.5 text-sm font-semibold sm:h-10 sm:px-4 ${ACCENT_BUTTON} ${FOCUS_RING}`} title="Add Employee" aria-label="Add Employee">
            <Icon className="h-4 w-4 shrink-0">{icons.plus}</Icon>
            <span className="hidden sm:inline">Add Employee</span>
          </button>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        {toast && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"><Icon>{icons.active}</Icon> {toast}</p>}

        {!isOnline && isReady && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            <Icon>{icons.wifiOff}</Icon> You&apos;re offline — showing the last synced data.
          </p>
        )}

        {isRefreshing && (
          <p role="status" className="text-xs font-medium text-[#6B7080]">Updating the list…</p>
        )}
        {refreshError && (
          <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            <Icon>{icons.alert}</Icon> Couldn&apos;t refresh the list. Showing the last loaded data. {refreshError}
          </p>
        )}
        {lookupError && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            <Icon>{icons.alert}</Icon> {lookupError}
          </p>
        )}

        <section aria-label="Employee list" className="flex flex-col overflow-hidden rounded-[14px] border border-[#E7E7EA] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05),0_1px_3px_rgba(16,24,40,0.08)]">
          {/* Toolbar: search and the two filters */}
          <div className="flex flex-col gap-3 border-b border-[#EFEFF2] p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex w-full flex-col gap-1 lg:w-auto">
            <div className="relative flex w-full items-center">
              <label className="sr-only" htmlFor="employee-search">Search employees</label>
              <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8F9C]">{icons.search}</Icon>
              <input
                id="employee-search"
                type="text"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by name or email…"
                className={`h-11 w-full rounded-[8px] border border-[#E1E1E6] bg-white pl-9 text-base text-[#1A1C21] outline-none focus:outline-2 focus:outline-[#7EE2A8] sm:h-[38px] sm:text-sm lg:w-[260px] ${searchInput ? "pr-11 sm:pr-9" : "pr-3"}`}
              />
              {searchInput && (
                <button type="button" onClick={() => { setSearchInput(""); setSearch(""); setPage(1); }} aria-label="Clear search" className={`absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#8A8F9C] hover:text-[#1A1C21] sm:right-2 sm:h-auto sm:w-auto sm:p-1 ${FOCUS_RING}`}>
                  <Icon className="h-3.5 w-3.5">{icons.close}</Icon>
                </button>
              )}
            </div>
              {/* Own line between the search box and the filters. Space is reserved so the layout doesn't jump. */}
              <span role="status" className={`px-1 text-xs text-[#6B7080] ${isSearching ? "" : "invisible"}`}>Searching…</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <FilterSelect fit className="w-auto" label="Role" value={roleFilter} onChange={(value) => { setRoleFilter(value); setPage(1); }} options={roleOptions} />
              <FilterSelect fit className="w-auto" label="Branch" value={branchFilter} onChange={(value) => { setBranchFilter(value); setPage(1); }} options={[
                { value: "", label: "All Branches" },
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
                <button type="button" onClick={() => void load("Try again button")} className={primaryButton}>Try again</button>
              </Notice>
            ) : (
              <Notice
                tone="rose"
                icon={icons.alert}
                title="Couldn't load employees"
                body={`${state.error.message}${state.error instanceof ApiError && state.error.status ? `  ·  HTTP ${state.error.status}` : ""}`}
              >
                <button type="button" onClick={() => void load("Try again button")} className={primaryButton}>Try again</button>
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
              <div className="hidden overflow-x-auto xl:block">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <thead className="bg-[#F7F7F9] text-left text-[13px] font-medium text-[#4B5060]">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">Full name</th>
                      <th scope="col" className="px-3 py-3 font-medium">Email</th>
                      <th scope="col" className="px-3 py-3 font-medium">Role</th>
                      <th scope="col" className="px-3 py-3 font-medium">Branch</th>
                      <th scope="col" className="px-3 py-3 font-medium">Status</th>
                      <th scope="col" className="px-3 py-3 font-medium">Phone number</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((employee) => {
                      const isSelf = employee.id === viewer?.id;
                      const canEdit = true;
                      const canDelete = !isSelf;
                      return (
                        <tr key={employee.id} onClick={() => setSelected(employee)} className="cursor-pointer border-t border-[#EFEFF2] transition-colors hover:bg-[#FAFAFB]">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <Avatar employee={employee} size="sm" />
                              <button type="button" onClick={() => setSelected(employee)} className={`whitespace-nowrap rounded-sm text-left font-semibold text-[#1A1C21] hover:underline ${FOCUS_RING}`}>{employee.name}</button>
                              {isSelf && <span className="rounded-full bg-[#E7F5EE] px-2 py-0.5 text-[11px] font-bold text-[#0E4D3A]">You</span>}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3" onClick={stop}>
                            <a href={`mailto:${employee.email}`} className="font-medium text-[#1565D8] hover:underline">{employee.email}</a>
                          </td>
                          <td className="px-3"><RoleBadge role={employee.role} /></td>
                          <td className="whitespace-nowrap px-3 text-sm text-[#3A3E4A] capitalize">{employee.branch ? branchName(employee.branch) : <span className="text-[#B4B8C2]">—</span>}</td>
                          <td className="px-3"><StatusPill active={employee.is_active} /></td>
                          <td className="whitespace-nowrap px-3 tabular-nums text-[#1A1C21]">{formatPhone(employee.phone) ?? <span className="text-[#B4B8C2]">Not added</span>}</td>
                          <td className="whitespace-nowrap px-4 text-right" onClick={stop}>
                            {canEdit && (
                              <button type="button" onClick={() => setEditor({ employee })} aria-label={`Edit ${employee.name}`} className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[13px] font-semibold text-[#4B5060] transition-colors hover:bg-[#E7F5EE] hover:text-[#0E4D3A] ${FOCUS_RING}`}>
                                <Icon className="h-3.5 w-3.5">{icons.edit}</Icon> Edit
                              </button>
                            )}
                            {canDelete && (
                              <button type="button" onClick={() => { setDeleteError(""); setDeleteTarget(employee); }} aria-label={`Delete ${employee.name}`} className={`ml-1 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[13px] font-semibold text-[#B42323] transition-colors hover:bg-rose-50 ${FOCUS_RING}`}>
                                <Icon className="h-3.5 w-3.5">{icons.trash}</Icon> Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:hidden">
                {pageRows.map((employee) => {
                  const canEdit = true;
                  const canDelete = employee.id !== viewer?.id;
                  return (
                    <article key={employee.id} className="flex flex-col overflow-hidden rounded-xl border border-[#E7E7EA] bg-white transition-colors hover:border-[#7EE2A8]">
                      <button type="button" onClick={() => setSelected(employee)} className={`block w-full p-4 text-left ${FOCUS_RING}`}>
                        <div className="flex items-center gap-3">
                          <Avatar employee={employee} />
                          <div className="min-w-0 flex-1">
                            <h3 className="flex items-center gap-2 text-[14px] font-semibold leading-snug text-[#1A1C21]">
                              <span className="truncate">{employee.name}</span>
                              {employee.id === viewer?.id && <span className="shrink-0 rounded-full bg-[#E7F5EE] px-1.5 py-0.5 text-[10px] font-bold text-[#0E4D3A]">You</span>}
                            </h3>
                            <p className="mt-0.5 truncate text-[12px] text-[#6B7080]">{employee.email}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <RoleBadge role={employee.role} />
                          <StatusPill active={employee.is_active} />
                          {employee.branch && (
                            <span className="inline-flex items-center whitespace-nowrap rounded-[6px] bg-[#F0F7FF] px-2.5 py-[3px] text-xs font-semibold capitalize text-[#1D5BBF]">{branchName(employee.branch)}</span>
                          )}
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 text-[12px] text-[#6B7080]">
                          <Icon className="h-3.5 w-3.5 shrink-0 text-[#8A8F9C]">{icons.phone}</Icon>
                          <span className="truncate">{formatPhone(employee.phone) ?? "No phone added"}</span>
                        </div>
                        <div className="mt-3 border-t border-[#EFEFF2] pt-2.5 text-[11px] font-medium text-[#8A8F9C]">Joined {formatJoined(employee.created_at)}</div>
                      </button>
                      {canEdit && (
                        <div className="flex gap-2 border-t border-[#EFEFF2] bg-[#FAFAFB] px-3 py-2">
                          <button type="button" onClick={() => setEditor({ employee })} aria-label={`Edit ${employee.name}`} className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#E7F5EE] hover:text-[#0E4D3A] ${FOCUS_RING}`}>
                            <Icon className="h-3.5 w-3.5">{icons.edit}</Icon> Edit
                          </button>
                          {canDelete && (
                            <button type="button" onClick={() => { setDeleteError(""); setDeleteTarget(employee); }} aria-label={`Delete ${employee.name}`} className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold text-[#B42323] transition-colors hover:bg-rose-50 ${FOCUS_RING}`}>
                              <Icon className="h-3.5 w-3.5">{icons.trash}</Icon> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEFF2] px-3 py-3 sm:px-4 sm:py-3.5" aria-label="Employees pagination">
                <p role="status" aria-live="polite" className="text-sm text-[#3A3E4A]">Showing {rangeStart} to {rangeEnd} of {filtered.length.toLocaleString()} employees{filtered.length !== employees.length ? ` (filtered from ${employees.length})` : ""}</p>
                <div className="flex w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
                  <button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1} className={`inline-flex h-11 items-center gap-1.5 rounded-[8px] border border-[#E1E1E6] bg-white px-3.5 text-[13px] font-medium text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:px-3 ${FOCUS_RING}`}>
                    <Icon className="h-3.5 w-3.5" >{icons.chevronLeft}</Icon>
                    Previous
                  </button>
                  {/* Phones: "Page x of y". Wider screens: one button per page. */}
                  <span className="px-1 text-[13px] font-medium text-[#3A3E4A] sm:hidden">Page {currentPage} of {totalPages}</span>
                  <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        onClick={() => setPage(pageNumber)}
                        aria-label={`Page ${pageNumber}`}
                        aria-current={pageNumber === currentPage ? "page" : undefined}
                        className={`h-9 min-w-9 rounded-[8px] px-2.5 text-[13px] font-semibold transition-colors ${FOCUS_RING} ${pageNumber === currentPage ? ACCENT_BUTTON : "border border-[#E1E1E6] bg-white text-[#3A3E4A] hover:bg-[#F3F3F5]"}`}
                      >
                        {pageNumber}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages} className={`inline-flex h-11 items-center gap-1.5 rounded-[8px] bg-[#0E4D3A] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B3E2F] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:px-3.5 ${FOCUS_RING}`}>
                    Next
                    <Icon className="h-3.5 w-3.5">{icons.chevronRight}</Icon>
                  </button>
                </div>
              </nav>
            </>
          )}
        </section>
      </div>

      {/* Detail dialog */}
      {selected && viewer && (
        <div className="fixed inset-0 z-[1100] bg-white overflow-y-auto sm:grid sm:place-items-center sm:p-4 sm:bg-[rgba(17,18,20,0.45)] sm:backdrop-blur-[5px]" onClick={() => setSelected(null)}>
          <section onClick={(event) => event.stopPropagation()} className="flex min-h-dvh w-full flex-col bg-gray-50 sm:min-h-0 sm:max-h-[90vh] sm:max-w-lg sm:overflow-hidden sm:rounded-2xl sm:shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="employee-title">
            <header className="relative overflow-hidden bg-gradient-to-br from-[#0a2e23] via-[#0E4D3A] to-[#167A44] px-5 pt-5 pb-6 text-white shrink-0">
              <div className="pointer-events-none absolute -bottom-20 -right-10 w-56 h-56 rounded-full bg-[#2DB565]/25 blur-3xl" />
              <button type="button" onClick={() => setSelected(null)} aria-label="Close" className={`absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white sm:top-4 sm:right-4 ${FOCUS_RING}`}><Icon className="w-5 h-5">{icons.close}</Icon></button>
              <div className="relative flex items-center gap-4 pr-10">
                <Avatar employee={selected} size="lg" />
                <div className="min-w-0">
                  <h2 id="employee-title" className="text-xl font-extrabold tracking-tight truncate">{selected.name}</h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex px-2 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-extrabold uppercase tracking-wider">{roleLabel(selected.role)}</span>
                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${selected.is_active ? "text-emerald-300" : "text-rose-300"}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${selected.is_active ? "bg-emerald-400" : "bg-rose-400"}`} />{selected.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-5">
              <dl className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 text-sm">
                {[
                  { label: "Email", value: selected.email },
                  { label: "Phone", value: formatPhone(selected.phone) ?? "Not added" },
                  { label: "Branch", value: selected.branch ? branchName(selected.branch) : "Not assigned" },
                  { label: "Member since", value: formatDate(selected.created_at) },
                  { label: "Last updated", value: formatDate(selected.updated_at) },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-3">
                    <dt className="text-gray-500">{row.label}</dt>
                    <dd className="font-semibold text-gray-900 truncate">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <footer className="grid grid-cols-2 gap-3 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-gray-100 bg-white shrink-0 sm:flex sm:justify-end sm:pb-4">
              {selected.id !== viewer.id && (
                <button type="button" onClick={() => { setDeleteError(""); setDeleteTarget(selected); }} className="min-h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-rose-200 bg-white text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"><Icon>{icons.trash}</Icon> Delete</button>
              )}
              <button type="button" onClick={() => setEditor({ employee: selected })} className={primaryButton}><Icon>{icons.edit}</Icon> Edit</button>
            </footer>
          </section>
        </div>
      )}

      {editor && viewer && <EmployeeFormDialog employee={editor.employee} viewer={viewer} roles={roles} branches={branches} allEmployees={state.status === "ready" ? state.employees : []} onClose={() => setEditor(null)} onSaved={handleSaved} />}

      {deleteTarget && (
        // Phones: bottom sheet. From sm up: centred dialog.
        <div className="fixed inset-0 z-[1110] flex items-end overflow-y-auto overscroll-contain bg-[rgba(17,18,20,0.45)] backdrop-blur-[5px] sm:grid sm:place-items-center sm:p-4">
          <section className="w-full max-w-md rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" role="alertdialog" aria-modal="true" aria-labelledby="delete-employee-title">
            <div className="px-6 pt-6">
              <h2 id="delete-employee-title" className="text-lg font-extrabold text-[#0a192f]">Delete employee?</h2>
              <p className="mt-2 text-sm text-gray-500 leading-relaxed"><strong className="text-gray-900">{deleteTarget.name}</strong> will no longer be able to sign in. Their email stays reserved and their records are kept.</p>
              {deleteError && <p role="alert" className="mt-4 px-3 py-2.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-700">{deleteError}</p>}
            </div>
            <footer className="grid grid-cols-2 gap-2.5 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] mt-6 border-t border-gray-100 bg-gray-50 sm:flex sm:justify-end sm:px-6 sm:pb-4 sm:rounded-b-2xl">
              <button type="button" disabled={isDeleting} onClick={() => setDeleteTarget(null)} className={secondaryButton}>Cancel</button>
              <button type="button" disabled={isDeleting} onClick={() => void confirmDelete()} className={`inline-flex h-11 items-center justify-center whitespace-nowrap rounded-[8px] bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60 ${FOCUS_RING}`}>{isDeleting ? "Deleting…" : <>Delete<span className="hidden sm:inline"> employee</span></>}</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
