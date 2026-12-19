# Settings: editable branches, lead sources, districts and roles

Date: 2026-12-01
Backend side of this change: `ogera_crm_backend-leads/docs/changes/2026-12-01-tenant-seed-and-branch-settings.md`

## What changed

- Settings (`src/components/settings/SettingsView.tsx`) has three new tabs, all for admin and manager:
  - **Lead Sources** (`LeadSourcesTab` in `CatalogTabs.tsx`): add, rename, turn on or off. Field Visit is locked on.
  - **Branches** (`BranchesTab`): add, rename, turn on or off, delete. Delete is refused by the server while an employee or contact uses the branch.
  - **Districts** (`DistrictsTab`): add, rename, turn on or off, delete, through the generic enum API.
- `src/components/settings/CatalogListTab.tsx` is the shared panel for those three tabs. The server enforces the rules; its messages are shown as they are.
- Lead statuses already had an editable tab (`LeadStatusesTab`). No change.
- `src/components/settings/TeamTab.tsx` (Role Permissions): can add a role and turn a role on or off. Delete appears only for a role that is off. Admin and manager show "Built in" and have no toggle or delete.
- `src/lib/api/settings.ts`: API calls for branches (`/branches/all`, create, patch, delete), lead sources (`/lead-sources/all`, create, patch), and role delete.
- Employees page (`src/app/dashboard/employees/page.tsx`) and `src/lib/api/employees.ts`: the branch dropdown, the branch filter and the branch labels come from `GET /branches`. The hardcoded Ventino list is removed.
- District lists are read from Settings (`src/features/contacts/hooks/useDistrictNames.ts`, via `GET /settings/enums/district`):
  - `useContactLookups.ts`: the contacts district filter.
  - `ConvertLeadModal.tsx`: the district dropdown on lead conversion.
  - `utils.ts`: the old `KERALA_DISTRICTS` constant is removed.
  - `useContactEditor.ts`: the new-contact default district was "Malappuram". It is now blank.

## Access / data impact

- No data is changed by the web code. It reads and writes through the existing backend routes, which check admin or manager on writes.
- Districts are stored as text on contacts. Renaming a district in Settings does not update existing contacts.

## Verification

- `npx tsc --noEmit`: no errors in the changed files. One error remains, in generated `.next` types for a `broadcasts` page that is not in this repo. It was there before this change.
- `npx eslint` on the changed files: no errors. Two existing warnings in `useContactEditor.ts`, on lines this change does not touch.
- **Not run:** the screens in a browser. The tabs, the role buttons and the district dropdowns were not clicked through.

## Known issues or not done yet

- `src/lib/panchayaths.ts` still holds a Malappuram-only list. Nothing imports it, so it was left alone.
- If a company has no active district rows, the district dropdowns are empty.
- The role Delete button is stricter than the backend, which does not yet require a role to be off before it is deleted (see the backend note).
- The branch dropdown on the employee form does not show a branch that has been turned off, so an employee with such a branch shows a blank select until it is changed.
