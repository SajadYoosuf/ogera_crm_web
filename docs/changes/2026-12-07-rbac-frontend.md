# RBAC Frontend — permissions, roles screen, reports-to, canDo gates

**Date:** 2026-12-07  
**Branch:** refactor/backend

---

## What changed

### Foundation

- **`src/lib/api/auth.ts`** — `Employee.permissions` and `LoginEmployee.permissions` corrected from `Record<…>` to `string[] | null`; `manager_id` added to `Employee`.
- **`src/lib/api/employees.ts`** — `EmployeeCreate` and `EmployeeUpdate` gain `manager_id?: number | null`.
- **`src/lib/api/settings.ts`** — Added `PermissionModule`, `PermissionCatalog`, `RolePermissions` types and three API functions: `getPermissionsCatalog`, `getRolePermissions`, `setRolePermissions`.

### Auth context

- **`src/context/AuthContext.tsx`** — `SessionUser` gains `permissions: string[] | null`, `permissionsVersion`, `dataScope`.  
  - `canDo(resource, action)` added to context value: admin always true, others checked against flat permission list.  
  - On mount: fetches permissions if the stored session lacks them.  
  - Polling (60 s): `GET /auth/permissions-version`; if the hash changes, refreshes grants via `GET /auth/me`.

### Hooks

- **`src/hooks/usePermission.ts`** (new) — `useCan(resource, action)` and `useCanDo()` for per-component permission checks.

### Settings > Roles & Access tab

- **`src/components/settings/RolesTab.tsx`** (new) — Full roles screen:
  - Left panel: role list with employee count badge and "System" label.
  - Right panel: record visibility (data scope) radio buttons; permission matrix with level pills (None / View / Edit / Full) per module and settings resource; Advanced toggle reveals individual action checkboxes.
  - Locked banner for the admin role.
  - Sticky save bar when dirty (Discard / Save changes).
  - Create new role inline form.
- **`src/components/settings/SettingsView.tsx`** — Added `"roles"` tab key; inserted Roles & Access tab (admin-only) in the section list; imported `RolesTab`.

### Employee form — Reports to

- **`src/app/dashboard/employees/page.tsx`** — `FormValues` gains `manager_id`; new "Reports to" dropdown renders between Branch and Password; submit creates/patches `manager_id`; `EmployeeFormDialog` accepts `allEmployees` to populate the picker.

### Fine-grained permission gates

- **`src/features/leads/LeadsView.tsx`** — Import, Export, Bulk Assign, and Add Lead buttons now require the matching `leads:import`, `leads:export`, `leads:assign`, `leads:create` permissions in addition to the existing `isLeadHead` gate.
- **`src/features/leads/components/LeadsMoreMenu.tsx`** — `onImport` made optional (hidden when absent).
- **`src/features/contacts/ContactsView.tsx`** — Import, Export, Bulk Assign, Add Contact gates added (`contacts:import`, `contacts:export`, `contacts:assign`, `contacts:create`).
- **`src/features/contacts/components/ContactsMoreMenu.tsx`** — Both handlers made optional.
- **`src/features/products/ProductsView.tsx`** — `canManage` now requires `products:create` in addition to `isHeadRole`.

---

## Access / data impact

- Settings > Roles & Access tab is admin-only. No other role can open it.
- `canDo` defaults to `true` for admin; other roles require the backend to send a non-null `permissions` array. During a transition period (sessions without permissions stored), the polling or on-mount fetch fills them in.
- No schema migrations. `manager_id` is an existing column.

---

## Verification

- Types checked via `tsc` (run `npm run lint` or `tsc --noEmit` to confirm no type errors).
- UI not runtime-tested in this commit — the backend `GET /settings/permissions/catalog` and `GET /settings/roles/{id}/permissions` endpoints must exist for the Roles tab to load. These are already implemented in `ogera_crm_backend-leads/routes/roles.py`.
- Polling endpoint `GET /auth/permissions-version` must exist in the backend.

---

## Known issues / not done yet

- Vitest unit tests for `useCan`, `canDo`, and the `RolesTab` reducer not written yet.
- Phone-width viewport tests not done.
- Sidebar items (expenses, attendance, field-map) rely on `HEAD_ONLY_MENU`; granular per-permission sidebar hiding deferred.
- Sales, support, quotations, expenses, attendance, field-map `canDo` gates deferred to next sprint (requires enabling the relevant backend permissions for those routes first).
