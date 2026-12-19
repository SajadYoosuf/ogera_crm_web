/**
 * Role helpers. Admin and manager ("heads") may do the head-only actions; everyone else is staff.
 * The server enforces every rule; these only decide what the UI shows.
 */


export const HEAD_ROLES = ["admin", "manager"] as const;

export function isHeadRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "manager";
}

/**
 * Admin or manager for lead follow-ups: may see everyone's tasks, reassign, delete, and edit
 * follow-up settings. Uses the role slug, not the permission string: several staff roles hold
 * leads "crud" but still only work their own follow-ups on the backend (services/lead_access.py).
 */
export function isLeadHead(user: { role?: string } | null | undefined): boolean {
  return isHeadRole(user?.role);
}

export function isAdminRole(role: string | null | undefined): boolean {
  return role === "admin";
}

/**
 * Whether a person with role `targetRole` is hidden from a viewer with role `viewerRole`.
 * Mirrors routes/employees.py `_hidden_role_ids`: admin accounts are hidden from everyone,
 * manager accounts are hidden from managers. The server applies the same rule; this only
 * keeps the UI from offering options the server would hide.
 */
export function isHiddenFromViewer(
  viewerRole: string | null | undefined,
  targetRole: string | null | undefined,
): boolean {
  if (targetRole === "admin") return true;
  if (targetRole === "manager" && viewerRole === "manager") return true;
  return false;
}
