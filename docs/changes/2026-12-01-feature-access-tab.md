# Settings → Feature Access tab (web)

Companion note: `ogera_crm_backend-leads/docs/changes/2026-12-01-feature-switches-and-lead-audit.md`.

## What changed

- New tab **Feature Access** in Settings (`src/components/settings/SettingsView.tsx`), visible to admin and manager.
- `src/features/settings/components/FeatureAccessTab.tsx`: roles run across the top as column headings; features run down the left, grouped by module. Features grow vertically; only the table scrolls sideways when there are many roles. Admin is not shown. Ticks the viewer cannot change are disabled. Changes apply at once and roll back if the server refuses them. Sticky feature column and row-group headers keep labels visible while scrolling.
- `src/components/settings/TeamTab.tsx`: the Roles & Permissions table no longer lists the admin role (admin has every permission). Admin stays in the role list used by the employee form.
- `src/features/settings/api/rolePermissions.ts`: `GET` and `PUT /settings/role-features`.
- `src/lib/shared/roles.ts`: `canDo()` returns true for role `admin`. Admin's stored permissions are now empty, so the frontend must not depend on them.
- Tests: `tests/components/whatsapp-tab.test.tsx` and `whatsapp-templates-tab.test.tsx` used role `admin` with restricted permissions to test read-only mode. Those fixtures now use `manager`, because admin now passes every `canDo` check.

## Access / data impact

None on the database. The tab only calls the endpoints described in the backend note.

## Verification

- `npx tsc --noEmit`: clean.
- `npx eslint` on the changed files: clean.
- `npx vitest run`: 226 of 229 pass. The 3 failures:
  - `whatsapp-tab` and `whatsapp-templates-tab`: fixed by the role change above (28 of 28 pass).
  - `lead-settings-tabs.test.tsx`: fails on the manager expectation. Manager already sees the head-only tabs in the code, and the test expects only five tabs. Not changed here; the expectation is stale and needs a decision.
- Not verified in a running browser.

## Known issues or not done yet

1. The staff UI still shows Bulk Assign, Export and Send WhatsApp. Hiding them needs the switch values in the login response.
2. `lead-settings-tabs.test.tsx` expectation needs updating (see above).
3. The `Permission` type in `roles.ts` is `Record<string, string>`, but `permissions` may now hold a `features` object. Nothing reads it yet; the type should be widened when the login response includes switches.

## Role Permissions matrix (same session)

- `src/components/settings/TeamTab.tsx` rebuilt as a matrix: modules run down the left, roles run across the top. Each module cell has four ticks (C R U D). A "See all records" row sits above the modules. Role actions (Turn On/Off, Delete) sit in a final row. The per-role modal is removed.
- Admin is not listed. Manager's column is read-only unless the viewer is admin.
- Each tick applies at once and saves the role's full crud map through `PUT /roles/{id}`. If the server refuses, the tick rolls back and the notice says the change was not saved.
- `tests/components/team-tab.test.tsx` rewritten for the matrix: 6 tests pass (visibility, disabled ticks, admin vs manager column, save payload, rollback).