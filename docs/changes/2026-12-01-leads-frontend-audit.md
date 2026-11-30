# Leads frontend audit: responsive layout, dialogs, tenant hardcoding

Scope: `ogera_crm_web/src/features/leads/` and its tests. Backend (`ogera_crm_backend-leads/`) is not changed; its findings are listed under "Known issues".

## What changed

**Layout by screen size**
- `components/LeadCard.tsx` (new): one lead as a card for phones (below `md`). Shows name, phone, source, branch, date, WhatsApp state, tags, status, assignee, score and the same action menu as the table.
- `LeadsView.tsx`: phones get the card list; `md` and up get the table. On tablets (`md` to `xl`) the Tags, Created by and Score columns are hidden. The header's Bulk Assign and Add Lead labels and the Import / Export label show from `lg` up, so the page title is not cut off on tablets.
- Empty and error states now render once, outside the table, so they are the same on every screen size.

**Keyboard and dialogs**
- `hooks/useDialog.ts` (new): Escape closes a dialog (not while it is busy), focus moves into the dialog on open and returns to the opener on close.
- Applied to: lead create/edit (`LeadModal`), lead detail (`LeadDetailModal`), Convert (`ConvertLeadModal`), Log Activity, Follow-up, Bulk Assign, and the bulk delete confirmation in `LeadsView`.
- The lead name in each table row is now a real button, so a lead can be opened from the keyboard. The row click still works.
- The bulk delete confirmation closes when the dark backdrop is clicked (unless a delete is running).

**Bugs fixed**
- Clearing an assignee sent `assigned_to: undefined`, which is dropped from the request, so the lead was never unassigned. It now sends `null` (the backend accepts it). `LeadUpdate.assigned_to` is typed `number | null`.
- Staff lists were fetched with `limit: 100` and no paging, so a team larger than 100 lost assignees in the filter and dropdowns. The list now uses `listAllEmployees`, which walks every page, and keeps only active employees.
- The `?lead=` deep link opened the detail by calling state updates during render. It now runs in an effect, and the link is still cleared afterwards.

**Hardcoding and tenant conflicts**
- Deleted two unused components that hardcoded tenant source names and colours: `LeadSourceBadge.tsx` and `LeadAgeIndicator.tsx`.
- Dates use the browser locale (`undefined`) instead of `en-IN`. Previously `formatCreatedAt`, the row tooltip and the follow-up card used `en-IN`.
- The "not convertible" rule (`lost_lead`) was repeated in three files. It now lives in one place: `NOT_CONVERTIBLE_STATUSES` and `canConvertLead()` in `api/leads.ts`. The Convert action in the row menu, the card and the modals all use it.
- Aging thresholds (24 h warning, 48 h critical) and the date helpers moved to `leadDisplay.ts`. The warning colour is darker for contrast.
- Address placeholder "e.g. Calicut, Kerala" is now "e.g. Street, area, city". The Convert phone placeholder "+91XXXXXXXXXX" is now "Include the country code".

**Accessibility and touch**
- Search input and the Convert phone input use 16 px text on phones (no iOS zoom). Touch targets are 44 px on phones for the header buttons, the card name, pagination, and the empty and error buttons.
- Icon-only Bulk Assign button and the Delete lead icon have accessible names.
- Hover states on Add Lead and the pagination buttons, and visible focus rings on the controls in the list.
- The loading overlay is announced as a status.

## Access / data impact

- No API shape change. The only request change is that unassigning now sends `assigned_to: null` instead of omitting the field. The backend already accepts `null` (`schemas/lead.py`).
- No role change. Staff still do not see assignee filters, Bulk Assign, import/export or delete.
- No migration, no backend change, no live data written by these tests.

## Verification

- `npx tsc --noEmit`: passes.
- ESLint on the leads module: no findings in the files changed here. Six findings remain in `features/leads/recordTarget.ts`, which this change does not touch.
- New unit tests `tests/leads/lead-dialog-and-card.test.tsx`: 11 passed (canConvertLead, leadDisplay helpers, useDialog Escape and focus, LeadCard name button and manager-only assignee).
- New Playwright spec `e2e/leads-responsive.spec.ts`: 12 passed across the desktop and mobile projects. Covers phone cards and no table, opening a lead from its card, Escape closing it, the empty and error states, tablet table with hidden columns, desktop full columns, and Escape closing Bulk Assign. API calls are mocked.
- Screenshots checked by eye at 390 px, 834 px and 1440 px (phone cards, tablet table with the header fixed, desktop table).
- Full `vitest run`: 214 passed, 4 failed. The 4 failures are in `tests/leads/convert-lead-modal.test.tsx` (the component calls `useDistrictNames`, which needs `AuthProvider`; that call predates this change) and `tests/components/lead-settings-tabs.test.tsx` (settings tab visibility). I did not run those two files against a clean checkout, so I have not proven they fail the same way before this change.

**Not verified**
- Against the live backend or real data. The e2e run used mocks, and the dev server it reused had `NEXT_PUBLIC_API_BASE_URL` pointing at a LAN host.
- Real keyboard-only walkthrough of every dropdown (status select, assignee select, filter sheet). Escape and focus were tested; Tab cycling inside a dialog is not trapped.
- Other browsers and real devices.

## Known issues or not done yet

Frontend, needs a decision or a backend change:
- Aging thresholds (24 h and 48 h) are product defaults in `leadDisplay.ts`. They should become a lead setting per tenant.
- `NOT_CONVERTIBLE_STATUSES` (`lost_lead`) should become a backend flag on the status row (e.g. `is_terminal`).
- `LeadDetailModal.tsx` builds `wa.me` links by adding `91` to 10-digit numbers. This assumes India. It should use a tenant default country, or the stored number should always include the country code.
- `LeadStatusPill.tsx` maps status slugs to colours (`new`, `contacted`, `lost_lead`, ...). Custom statuses fall back to a neutral colour; a colour field on `lead_statuses` would remove the map.
- `components/PhoneField.tsx` (shared with Contacts) defaults to country `IN`.
- Tablet table still scrolls sideways to reach the Assigned and Action columns.
- Filter sheet on phones closes with Done only (no X in the header).

Backend (`ogera_crm_backend-leads/`), not changed here:
- `services/dashboard_service.py` hardcodes status slugs in `CLOSED_STATUSES`, and `services/lead_service.py` hardcodes `"converted"` and `"lost"`. These break for a tenant that renames or removes those statuses.
- `services/tenant_provisioning.py` seeds default status slugs including `lost_lead`, `junk_lead`, `not_qualified`.
- `GET /employees` caps `limit` at 100 (`routes/employees.py`); the frontend now pages through it.

Pre-existing, not touched:
- `features/leads/recordTarget.ts` has six react-hooks lint errors.
- Two unit test files listed under Verification.

Other uncommitted changes in this worktree (`src/app/page.tsx`, `src/lib/api/auth.ts`, `e2e/dashboard.spec.ts`, and others) are not part of this change and were left alone.

## Addendum: new lead branch default

- A new lead starts on the signed-in employee's own branch. The session now carries the branch code (`branch`, from login), which is matched to the branch list (`ownBranchId()` in `useLeadEditor.ts`). Login previously stored `branch_id`, which the backend never sends, so the default was always empty.
- If the employee has no branch of their own, the Branch field is labelled "Branch *" with "Select a branch", and Save is blocked with "Choose a branch for this lead." until one is picked. Edit mode is unchanged (branch may stay unassigned).
- Files: `hooks/useLeadEditor.ts`, `components/LeadModal.tsx`, `components/LeadForm.tsx`, `src/features/auth/hooks/useLogin.ts`, `src/context/AuthContext.tsx`, `src/lib/api/auth.ts` (one line: `branch` on the login employee type), `tests/leads/lead-branch-default.test.ts`, and two new cases in `e2e/leads-responsive.spec.ts`.
- Staff already signed in keep their old session, which has no branch code. They must sign out and sign in again before the default appears.
