import { apiCall, ApiError, type Employee } from "./auth";

export type { Employee };

export type EmployeeList = { items: Employee[]; total: number; skip: number; limit: number };

/** A branch code from GET /branches (Settings → Branches). The list is per company, so it is not hardcoded here. */
export type EmployeeBranch = string;

export type EmployeeCreate = {
  name: string;
  email: string;
  phone?: string;
  /** A role slug from GET /roles; the backend checks it exists. */
  role?: string;
  branch?: EmployeeBranch | null;
  is_field_staff?: boolean;
  /** The manager this employee reports to. Affects "team" data scope visibility. */
  manager_id?: number | null;
  password: string;
};

/** Partial update. `phone: null` clears it; the other fields cannot be null. */
export type EmployeeUpdate = Partial<Omit<EmployeeCreate, "phone">> & {
  phone?: string | null;
  branch?: EmployeeBranch | null;
  is_active?: boolean;
  manager_id?: number | null;
};

const PAGE_SIZE = 100; // API maximum
const MAX_PAGES = 10; // safety cap: 1,000 employees

const LOG_ENABLED = process.env.NODE_ENV !== "production";

/** Prints to the browser console and, via /api/dev-log, to the `next dev` terminal. */
function trace(level: "log" | "error", label: string, data?: unknown) {
  // eslint-disable-next-line no-console -- development only: callers check LOG_ENABLED
  console[level](label, data);
  const payload = data instanceof Error ? { ...data, name: data.name, message: data.message } : data;
  void fetch("/api/dev-log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ label, data: payload }),
    keepalive: true,
  }).catch(() => {});
}

/** Dev-only note about what the UI is doing (e.g. why a load started). */
export function logEvent(label: string, data?: unknown) {
  if (LOG_ENABLED) trace("log", `[employees page] ${label}`, data);
}

/** Dev-only request/response trace. Bearer token and passwords are never logged. */
async function logged<T>(method: string, path: string, body: unknown, call: () => Promise<T>): Promise<T> {
  if (!LOG_ENABLED) return call();
  const label = `[employees api] ${method} ${path}`;
  const started = performance.now();
  const safeBody = body && typeof body === "object" && "password" in body ? { ...body, password: "***" } : body;
  trace("log", `${label} → request`, { headers: { Authorization: "Bearer ***" }, ...(safeBody ? { body: safeBody } : {}) });
  try {
    const response = await call();
    trace("log", `${label} ← response (${Math.round(performance.now() - started)}ms)`, response ?? "(no content)");
    return response;
  } catch (error) {
    trace("error", `${label} ← error (${Math.round(performance.now() - started)}ms)`, error);
    throw error;
  }
}

function call<T>(accessToken: string, method: string, path: string, body?: unknown, timeoutMs?: number): Promise<T> {
  return logged(method, path, body, async () => {
    try {
      return await apiCall<T>(accessToken, method, path, body, timeoutMs);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        throw new ApiError("unknown", "That employee no longer exists.", 404);
      }
      throw error;
    }
  });
}

/** GET /employees — one page. */
/**
 * Adds `role` from the backend's `role_slug`, so every screen gets a string, and turns `is_active`
 * into a boolean: the server sends 1 or 0, which `=== false` and `!==` comparisons get wrong.
 */
function withRole(employee: Employee & { role_slug?: string | null }): Employee {
  return { ...employee, role: employee.role ?? employee.role_slug ?? "", is_active: Boolean(employee.is_active) };
}

export async function listEmployees(accessToken: string, params: { skip?: number; limit?: number; role?: string; is_active?: boolean; search?: string } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ skip: 0, limit: PAGE_SIZE, ...params })) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const list = await call<EmployeeList>(accessToken, "GET", `/employees?${query}`);
  return { ...list, items: list.items.map(withRole) };
}

/** Walks every page of GET /employees. The team is small, so filtering is done client-side. */
export async function listAllEmployees(accessToken: string): Promise<{ employees: Employee[]; total: number }> {
  const employees: Employee[] = [];
  let total = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await listEmployees(accessToken, { skip: page * PAGE_SIZE });
    employees.push(...result.items);
    total = result.total;
    if (employees.length >= total || result.items.length < PAGE_SIZE) break;
  }
  return { employees, total };
}

/** GET /employees/{id} */
export const getEmployee = (accessToken: string, id: number) => call<Employee>(accessToken, "GET", `/employees/${id}`).then(withRole);

/** POST /employees */
export const createEmployee = (accessToken: string, input: EmployeeCreate) => call<Employee>(accessToken, "POST", "/employees", input).then(withRole);

/** PUT /employees/{id} — longer timeout because the backend sends a notification email synchronously. */
export const updateEmployee = (accessToken: string, id: number, input: EmployeeUpdate) => call<Employee>(accessToken, "PUT", `/employees/${id}`, input, 25_000).then(withRole);

/** DELETE /employees/{id} — soft delete, 204. */
export const deleteEmployee = (accessToken: string, id: number) => call<void>(accessToken, "DELETE", `/employees/${id}`);

export type DirectoryEmployee = {
  id: number;
  name: string;
  /** Role slug, e.g. "sales_executive". */
  role: string;
  /** Not sent by GET /employees/directory today; use roleLabel(). */
  role_name?: string;
  phone: string | null;
  /** Not sent by GET /employees/directory today. */
  open_lead_count?: number;
};

/** "sales_executive" → "Sales Executive". */
export const roleLabel = (employee: Pick<DirectoryEmployee, "role" | "role_name">): string =>
  employee.role_name || (employee.role ?? "").split("_").filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/** GET /employees/directory — staff whose role has leads read access, with open lead counts. */
export const getEmployeeDirectory = (accessToken: string) =>
  call<DirectoryEmployee[]>(accessToken, "GET", "/employees/directory");
