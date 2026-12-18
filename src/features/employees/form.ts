/** Rules for the add and edit employee form: phone numbers, passwords and what to send on save. */

import type { Employee, EmployeeUpdate } from "@/lib/api/employees";

export const INDIAN_MOBILE = /^[6-9]\d{9}$/;

export type FormValues = { name: string; email: string; phone: string; role: string; branch: string; manager: string; is_active: boolean; password: string };

/** Reduces anything typed or pasted (+91…, 91…, 0…, spaces, dashes) to the bare 10-digit number. */
export function toIndianLocal(input: string | null | undefined): string {
  const raw = (input ?? "").trim();
  let digits = raw.replace(/\D/g, "");
  // Strip a country/trunk prefix only when it is unambiguous, so numbers that merely start with 91 or 0 keep typing normally.
  if (raw.startsWith("+91") || (digits.length >= 12 && digits.startsWith("91"))) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/** Cryptographically random password: 12 chars, always has upper, lower and a digit. Skips look-alike characters (0/O, 1/l/I). */
export function generatePassword(length = 12): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789"];
  const all = sets.join("") + "@#$%&*";
  const random = (max: number) => { const buffer = new Uint32Array(1); crypto.getRandomValues(buffer); return buffer[0] % max; };
  const chars = sets.map((set) => set[random(set.length)]);
  while (chars.length < length) chars.push(all[random(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const swap = random(i + 1); [chars[i], chars[swap]] = [chars[swap], chars[i]]; }
  return chars.join("");
}

/**
 * Copies text to the clipboard. `navigator.clipboard` only exists in secure contexts (https or localhost),
 * so a phone opening the app over plain http falls back to execCommand, run inside the click handler.
 */
export async function copyText(text: string): Promise<boolean> {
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

export function initialValues(employee: Employee | undefined, defaultRole: string): FormValues {
  return {
    name: employee?.name ?? "", email: employee?.email ?? "", phone: toIndianLocal(employee?.phone),
    role: employee?.role ?? defaultRole, branch: employee?.branch ?? "",
    manager: employee?.manager_id ? String(employee.manager_id) : "",
    is_active: employee?.is_active ?? true, password: "",
  };
}

/** Only what changed, so untouched legacy values are never rewritten. */
export function changes(employee: Employee, values: FormValues): EmployeeUpdate {
  const patch: EmployeeUpdate = {};
  if (values.name.trim() !== employee.name) patch.name = values.name.trim();
  if (values.email.trim().toLowerCase() !== employee.email) patch.email = values.email.trim();
  if (values.phone !== toIndianLocal(employee.phone)) patch.phone = values.phone ? `+91${values.phone}` : null;
  if (values.role !== employee.role) patch.role = values.role;
  if ((values.branch || null) !== (employee.branch ?? null)) patch.branch = values.branch || null;
  if (values.is_active !== employee.is_active) patch.is_active = values.is_active;
  if (values.password) patch.password = values.password;
  const manager = values.manager ? Number(values.manager) : null;
  if (manager !== (employee.manager_id ?? null)) patch.manager_id = manager;
  return patch;
}

export function validate(values: FormValues, employee: Employee | undefined): Partial<Record<keyof FormValues, string>> {
  const errors: Partial<Record<keyof FormValues, string>> = {};
  if (!values.name.trim()) errors.name = "Enter their full name.";
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) errors.email = "Enter a valid email.";
  // Only an edited or newly entered number must be a valid Indian mobile; untouched legacy values don't block other edits.
  if (values.phone && values.phone !== toIndianLocal(employee?.phone) && !INDIAN_MOBILE.test(values.phone)) errors.phone = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
  if (!employee && !values.password) errors.password = "Set a password.";
  else if (values.password && !(values.password.length >= 8 && /[A-Za-z]/.test(values.password) && /\d/.test(values.password))) errors.password = "At least 8 characters with a letter and a digit.";
  return errors;
}
