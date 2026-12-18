import { ApiError, apiCall, request } from "./auth";

/** Mirrors the Settings section of the parent API.md. */
export const ENUM_CATEGORIES = [
  { key: "lead_source", label: "Lead sources", noun: "lead source" },
  { key: "lead_stage", label: "Lead stages", noun: "stage" },
  { key: "activity_type", label: "Activity types", noun: "activity type" },
  { key: "loss_reason", label: "Loss reasons", noun: "loss reason" },
  { key: "district", label: "Districts", noun: "district" },
  { key: "task_status", label: "Task statuses", noun: "task status" },
  { key: "task_priority", label: "Task priorities", noun: "task priority" },
  { key: "whatsapp_language", label: "WhatsApp template languages", noun: "language" },
] as const;
export type EnumCategory = (typeof ENUM_CATEGORIES)[number]["key"];

export type EnumValue = {
  id: number;
  value: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  /** The app relies on this option: it can be renamed but not turned off or removed. */
  locked: boolean;
  /** Records using this option (admin list only). */
  usage_count: number | null;
  /** Lead stages only: the contact type whose pipeline the stage belongs to. */
  group?: string | null;
};

export type Company = {
  company_name: string;
  company_logo_url: string | null;
  company_signature_url: string | null;
  address: string | null;
  pan: string | null;
  phone: string | null;
  email: string | null;
  /** Optional GST (backend migration 011). gst_enabled false = plain bills. */
  gstin: string | null;
  gst_enabled: boolean;
  /** Decimal string such as "18.00". */
  gst_default_rate: string | null;
};

export type RoleSummary = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  is_system: boolean;
  is_active: boolean;
  see_all_records: boolean;
  permissions: Record<string, string>;
  employee_count: number;
};


// ---- Enum values ----

/** GET /settings/enums/{category} — active options in order, for dropdowns (any signed-in user). */
export const listEnum = (token: string, category: EnumCategory) => apiCall<EnumValue[]>(token, "GET", `/settings/enums/${category}`);
/** GET /settings/enums — every category with inactive values and usage counts (admin). */
export const listAllEnums = (token: string) => apiCall<Record<EnumCategory, EnumValue[]>>(token, "GET", "/settings/enums");
/** Lead stages also take `group`: the pipeline (consumer, partner or dealer) the stage joins. */
export const createEnum = (token: string, category: EnumCategory, label: string, group?: string) =>
  apiCall<EnumValue>(token, "POST", `/settings/enums/${category}`, group ? { label, group } : { label });
/** Adds a WhatsApp template language. `code` is the Meta code (e.g. en_US, ml), sent exactly as written. */
export const createLanguage = (token: string, code: string, label: string) =>
  apiCall<EnumValue>(token, "POST", "/settings/enums/whatsapp_language", { label, value: code });
export const updateEnum = (token: string, category: EnumCategory, id: number, patch: { label?: string; is_active?: boolean }) =>
  apiCall<EnumValue>(token, "PATCH", `/settings/enums/${category}/${id}`, patch);
export const deleteEnum = (token: string, category: EnumCategory, id: number) => apiCall<EnumValue>(token, "DELETE", `/settings/enums/${category}/${id}`);
export const reorderEnum = (token: string, category: EnumCategory, orderedIds: number[]) =>
  apiCall<EnumValue[]>(token, "POST", `/settings/enums/${category}/reorder`, { ordered_ids: orderedIds });

// ---- Company ----

export const getCompany = (token: string) => apiCall<Company>(token, "GET", "/settings/company");
export const updateCompany = (
  token: string,
  patch: { company_name?: string; company_logo_url?: string; company_signature_url?: string; address?: string; pan?: string; phone?: string; email?: string; gstin?: string; gst_enabled?: boolean; gst_default_rate?: string },
) => apiCall<Company>(token, "PATCH", "/settings/company", patch);

async function _uploadImage(token: string, endpoint: string, file: File): Promise<Company> {
  const form = new FormData();
  form.append("file", file);
  try {
    return await request<Company>(endpoint, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) throw new ApiError("invalid_credentials", "Your session has expired. Please sign in again.", 401);
      if (error.status === 403) throw new ApiError("forbidden", "You don't have permission to do that.", 403);
    }
    throw error;
  }
}

/** POST /settings/company/logo — multipart; bypasses apiCall so the browser sets the Content-Type boundary. */
export const uploadLogo = (token: string, file: File) => _uploadImage(token, "/settings/company/logo", file);

/** POST /settings/company/signature — multipart upload for the authorized signature image used in PDFs. */
export const uploadSignature = (token: string, file: File) => _uploadImage(token, "/settings/company/signature", file);

// ---- Roles ----

/** Switches one action on or off for a role. Returns the whole matrix so the grid redraws in one step. */
// ---- My account ----

export type MyProfile = { id: number; name: string; email: string; role: string };

/** PATCH /auth/me — a new email needs `current_password`. */
export const updateMe = (token: string, patch: { name?: string; email?: string; current_password?: string }) =>
  apiCall<MyProfile>(token, "PATCH", "/auth/me", patch);
export const changePassword = (token: string, body: { current_password: string; new_password: string }) =>
  apiCall<{ message: string }>(token, "POST", "/auth/change-password", body);
export const listRoles = (token: string) => apiCall<{ items: RoleSummary[]; total: number }>(token, "GET", "/roles");
export const createRole = (token: string, body: { name: string; description?: string }) => apiCall<RoleSummary>(token, "POST", "/roles", body);
export const updateRole = (token: string, id: number, body: { name?: string; description?: string; is_active?: boolean; permissions?: Record<string, string>; see_all_records?: boolean }) => apiCall<RoleSummary>(token, "PUT", `/roles/${id}`, body);

// ---- Branches (admin and manager) ----

export type BranchRow = { id: number; name: string; code: string; is_active: boolean };

/** GET /branches/all — every branch, including turned-off ones. */
export const listAllBranches = (token: string) => apiCall<BranchRow[]>(token, "GET", "/branches/all");
export const createBranch = (token: string, name: string) => apiCall<BranchRow>(token, "POST", "/branches", { name });
export const updateBranch = (token: string, id: number, patch: { name?: string; is_active?: boolean }) =>
  apiCall<BranchRow>(token, "PATCH", `/branches/${id}`, patch);
/** 409 while an employee or contact still uses the branch — the API message says to turn it off instead. */
export const deleteBranch = (token: string, id: number) => apiCall<void>(token, "DELETE", `/branches/${id}`);

// ---- Lead sources (admin and manager) ----

export type LeadSourceRow = { id: number; name: string; slug: string; is_active: boolean; locked: boolean; usage_count: number };

/** GET /lead-sources/all — every source, including turned-off ones. */
export const listAllLeadSources = (token: string) => apiCall<LeadSourceRow[]>(token, "GET", "/lead-sources/all");
export const createLeadSource = (token: string, name: string) => apiCall<LeadSourceRow>(token, "POST", "/lead-sources", { name });
export const updateLeadSource = (token: string, id: number, patch: { name?: string; is_active?: boolean }) =>
  apiCall<LeadSourceRow>(token, "PATCH", `/lead-sources/${id}`, patch);

// ---- Roles (admin and manager) ----

export const deleteRole = (token: string, id: number) => apiCall<void>(token, "DELETE", `/roles/${id}`);

// ---- Role permissions (admin only) ----

export type PermissionModule = {
  resource: string;
  label: string;
  /** "module" for work screens, "settings" for settings pages. */
  group: "module" | "settings";
  actions: string[];
};

export type PermissionCatalog = {
  modules: PermissionModule[];
  data_scopes: string[];
};

export type RolePermissions = {
  role_id: number;
  slug: string;
  name: string;
  /** False for admin — always full access, cannot be edited. */
  editable: boolean;
  data_scope: "own" | "team" | "all";
  permissions: string[];
  permissions_version: string;
};

/** GET /settings/permissions/catalog — every resource and its actions. Admin only. */
export const getPermissionsCatalog = (token: string) =>
  apiCall<PermissionCatalog>(token, "GET", "/settings/permissions/catalog");

/** GET /settings/roles/{id}/permissions — the role's current grants and data scope. Admin only. */
export const getRolePermissions = (token: string, roleId: number) =>
  apiCall<RolePermissions>(token, "GET", `/settings/roles/${roleId}/permissions`);

/** PUT /settings/roles/{id}/permissions — replace the role's grants (full list). Admin only. */
export const setRolePermissions = (
  token: string,
  roleId: number,
  body: { permissions: string[]; data_scope?: string },
) => apiCall<RolePermissions>(token, "PUT", `/settings/roles/${roleId}/permissions`, body);
