// Origin of the backend (set NEXT_PUBLIC_API_BASE_URL to the host only, without /api/v1).
// A production build without it would call the wrong server, so it stops the build instead.
// Development and tests fall back to the local backend.
const CONFIGURED_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL;
if (!CONFIGURED_ORIGIN && process.env.NODE_ENV === "production") {
  throw new Error("NEXT_PUBLIC_API_BASE_URL is not set. Set it to the backend origin (no /api/v1) before building.");
}
export const API_ORIGIN = (CONFIGURED_ORIGIN ?? "http://localhost:8000").replace(/\/+$/, "");

// Every call goes through the versioned API. All modules build URLs as `${API_BASE_URL}${path}`,
// so changing it here changes every request. Paths stay as they were (e.g. "/employees").
export const API_BASE_URL = `${API_ORIGIN}/api/v1`;

// Where uploaded files (/uploads/...) are read from. Set NEXT_PUBLIC_MEDIA_BASE_URL to the
// production backend to read VPS files while the API points at localhost.
export const MEDIA_ORIGIN = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? API_ORIGIN).replace(/\/+$/, "");

// Where template media files are uploaded. Set NEXT_PUBLIC_UPLOAD_BASE_URL to the production
// backend so the file lands on the VPS (Meta fetches it from there). Falls back to API_BASE_URL.
export const UPLOAD_API_BASE_URL = `${(process.env.NEXT_PUBLIC_UPLOAD_BASE_URL ?? API_ORIGIN).replace(/\/+$/, "")}/api/v1`;

// Shown once in the browser console (development only) so you can see which backend this build is calling.
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  console.info(`[Ogera CRM] API base URL: ${API_BASE_URL}${CONFIGURED_ORIGIN ? "" : " (NEXT_PUBLIC_API_BASE_URL not set, using local backend)"}`);
}

// Drop any stored value that still points at the local dev backend (port 8000), so an old
// session or cached address cannot keep sending requests there. Runs once per page load.
const LOCAL_BACKEND_PATTERN = /(localhost|127\.0\.0\.1):8000/;

function clearLocalBackendStorage(storageType: "localStorage" | "sessionStorage") {
  try {
    // Accessing browser storage itself can throw in Chrome when the page is
    // running in a restricted or opaque document (for example, a restored
    // mobile tab or an embedded browser context). Keep that access inside the
    // guard; passing `localStorage` as an argument would evaluate it first.
    const store = window[storageType];
    for (let i = store.length - 1; i >= 0; i -= 1) {
      const key = store.key(i);
      if (key && LOCAL_BACKEND_PATTERN.test(store.getItem(key) ?? "")) store.removeItem(key);
    }
  } catch {
    // Storage disabled (private window, blocked site data): nothing to clear.
  }
}

if (typeof window !== "undefined") {
  clearLocalBackendStorage("localStorage");
  clearLocalBackendStorage("sessionStorage");
}

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * The company (tenant) the signed-in employee belongs to.
 * Returned by POST /auth/login.
 */
export type Company = {
  id: number;
  /** Display name shown in the app header — this is the "tenant name". */
  name: string;
  logo_url: string | null;
  status: string;
};

/**
 * Employee profile as returned by the employees list / detail endpoints.
 * Uses `role` (a string slug), `branch`, and `is_field_staff`.
 */
export type Employee = {
  id: number;
  name: string;
  email: string;
  role: string;
  is_field_staff: boolean;
  phone: string | null;
  branch: string | null;
  /** The manager this employee reports to, by employee id. */
  manager_id?: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  /** Flat list of "resource:action" strings, e.g. ["leads:read", "leads:create"]. */
  permissions?: string[] | null;
};

/**
 * Employee profile as returned specifically by POST /auth/login.
 * The login response uses `role_slug` / `role_id` instead of `role`,
 * and does not include `branch` or `is_field_staff`.
 */
export type LoginEmployee = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role_id: number;
  role_slug: string;
  permissions?: string[] | null;
  branch_id?: number | null;
  /** Branch code, e.g. "malappuram" (EmployeeResponse.branch). */
  branch?: string | null;
  is_active: 0 | 1;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type LoginResponse = {
  access_token: string;
  token_type: string;
  company: Company;
  employee: LoginEmployee;
};

export type ApiErrorKind =
  | "offline" // browser reports no connection
  | "network" // request never reached the server (down, CORS, DNS)
  | "timeout"
  | "cancelled" // the user cancelled an upload
  | "invalid_credentials" // 401
  | "inactive_account" // 403 on login — account deactivated
  | "web_not_allowed" // 403 on login — role may only use the mobile app
  | "forbidden" // 403 on a protected route (role not allowed)
  | "validation" // 422
  | "server" // 5xx
  | "unknown";

export class ApiError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message: string,
    public status?: number,
    public missingFields?: string[],
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Worth offering a "try again" for the same input. */
  get retryable() {
    return this.kind === "offline" || this.kind === "network" || this.kind === "timeout" || this.kind === "server";
  }
}

/** FastAPI errors are `{ detail: string }` or, for 422, `{ detail: [{ msg, loc }] }`. */
function extractDetail(body: unknown): string | null {
  if (!body || typeof body !== "object" || !("detail" in body)) return null;
  const detail = (body as { detail: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((item) => (item && typeof item === "object" && "msg" in item ? String((item as { msg: unknown }).msg) : null))
      .filter(Boolean);
    return msgs.length ? msgs.join(". ") : null;
  }
  if (detail && typeof detail === "object" && typeof (detail as { message?: unknown }).message === "string") {
    return (detail as { message: string }).message;
  }
  return null;
}

/** A 409 can carry `detail: { message, missing_fields }` (a lead moved on before its details were complete). */
function extractMissing(body: unknown): { message: string; missing: string[] } | null {
  const detail = body && typeof body === "object" && "detail" in body ? (body as { detail: unknown }).detail : null;
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
  const { message, missing_fields: missing } = detail as { message?: unknown; missing_fields?: unknown };
  return typeof message === "string" && Array.isArray(missing) ? { message, missing: missing.map(String) } : null;
}

export function errorFromResponse(status: number, body: unknown): ApiError {
  const incomplete = status === 409 ? extractMissing(body) : null;
  if (incomplete) return new ApiError("unknown", incomplete.message, status, incomplete.missing);
  const detail = extractDetail(body);
  if (status === 401) return new ApiError("invalid_credentials", detail ?? "Your session has expired. Please sign in again.", status);
  // 403 on login: the account is inactive, or a non-admin/manager tried the website (the server says which).
  if (status === 403) {
    if (detail && detail.toLowerCase().includes("mobile app")) {
      return new ApiError("web_not_allowed", detail, status);
    }
    return new ApiError("inactive_account", detail ?? "Your account has been deactivated. Please contact your administrator.", status);
  }
  if (status === 422) return new ApiError("validation", detail ?? "Please check the email and password you entered.", status);
  // 503 is used for "the server cannot do this right now" (for example, email is not configured), so its message is shown.
  // 502 is used when WhatsApp refused a message; its reason (for example an expired access token) is shown too.
  if ((status === 503 || status === 502) && detail) return new ApiError("server", detail, status);
  if (status >= 500) return new ApiError("server", "The server ran into a problem. Please try again in a moment.", status);
  return new ApiError("unknown", detail ?? "Something went wrong. Please try again.", status);
}

/*
 * Lookup lists that change rarely (sources, branches, statuses, dropdown options, field definitions, the team)
 * are asked for by almost every page. Each GET of one is reused for a few minutes, so moving between pages
 * does not wait on the same small lists again. Any change made through the app (POST, PUT, PATCH, DELETE)
 * empties the cache, so an edit in Settings shows at once. Keyed by the signed-in token, so users never share.
 */
const LOOKUPS: { pattern: RegExp; maxAgeMs: number }[] = [
  { pattern: /^\/(lead-sources|branches|contacts\/partner-types|leads\/statuses|product-field-definitions)$/, maxAgeMs: 5 * 60_000 },
  { pattern: /^\/(contact-field-definitions|product-field-definitions|settings\/enums)\/[a-z_]+$/, maxAgeMs: 5 * 60_000 },
  { pattern: /^\/employees\?/, maxAgeMs: 60_000 },
];
const lookupCache = new Map<string, { at: number; value: Promise<unknown> }>();

/** Forget every cached lookup list (also done automatically after any change and on sign-out). */
export function clearLookupCache(): void {
  lookupCache.clear();
}

export async function request<T>(path: string, init: RequestInit = {}, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    lookupCache.clear();
    return send<T>(path, init, timeoutMs);
  }
  const rule = LOOKUPS.find((entry) => entry.pattern.test(path));
  if (!rule) return send<T>(path, init, timeoutMs);
  const auth = new Headers(init.headers).get("Authorization") ?? "";
  const key = `${auth}|${path}`;
  const hit = lookupCache.get(key);
  if (!hit || Date.now() - hit.at > rule.maxAgeMs) {
    const value = send<T>(path, init, timeoutMs);
    lookupCache.set(key, { at: Date.now(), value });
    // A failed request is not kept, so the next caller tries again.
    value.catch(() => { if (lookupCache.get(key)?.value === value) lookupCache.delete(key); });
  }
  // Each caller gets its own copy, so one screen sorting or editing the list cannot change it for another.
  return lookupCache.get(key)!.value.then((data) => structuredClone(data) as T);
}

async function send<T>(path: string, init: RequestInit, timeoutMs: number): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new ApiError("offline", "You're offline. Check your internet connection and try again.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("timeout", "The server took too long to respond. Please try again.");
    }
    throw new ApiError("network", "Can't reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON or empty body; handled below by status.
  }

  if (!response.ok) console.warn(`[Ogera CRM] ${init.method ?? "GET"} ${API_BASE_URL}${path} -> ${response.status}`);
  if (!response.ok) throw errorFromResponse(response.status, body);
  if (response.status === 204) return undefined as T;
  if (body === null) throw new ApiError("unknown", "Received an unexpected response from the server.", response.status);
  return body as T;
}

/**
 * Authenticated API call with standard 401/403 remapping.
 * Use this in every API module instead of duplicating the auth-header boilerplate.
 */
export async function apiCall<T>(
  token: string,
  method: string,
  path: string,
  body?: unknown,
  timeoutMs?: number,
): Promise<T> {
  try {
    return await request<T>(
      path,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      },
      timeoutMs,
    );
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) throw new ApiError("invalid_credentials", "Your session has expired. Please sign in again.", 401);
      if (error.status === 403) throw new ApiError("forbidden", "You don't have permission to do that.", 403);
    }
    throw error;
  }
}

/** POST /auth/login */
export async function login(email: string, password: string): Promise<LoginResponse> {
  try {
    return await request<LoginResponse>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch (error) {
    if (error instanceof ApiError && error.kind === "invalid_credentials") {
      throw new ApiError("invalid_credentials", "Incorrect email or password.", 401);
    }
    throw error;
  }
}

/** GET /auth/me — 401 here means the token is missing, invalid, or expired. */
export async function getMe(accessToken: string): Promise<Employee> {
  try {
    return await request<Employee>("/auth/me", { headers: { Authorization: `Bearer ${accessToken}` } });
  } catch (error) {
    if (error instanceof ApiError && error.kind === "invalid_credentials") {
      throw new ApiError("invalid_credentials", "Your session has expired. Please sign in again.", 401);
    }
    throw error;
  }
}
