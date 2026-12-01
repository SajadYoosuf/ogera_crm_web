# Contact follow-ups on the Tasks page

Backend counterpart: [ogera_crm_backend-leads/docs/changes/2026-12-01-contact-followups-on-tasks.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-01-contact-followups-on-tasks.md)

## What changed

- **Tasks page shows contact follow-ups.** The Tasks page now lists follow-ups scheduled on contacts, not only on leads. Each contact row has a "Contact" badge.
- **Row click on a contact follow-up** loads the contact (from the contacts list, so it has the full shape the modal needs) and opens the contact modal on its **Follow-ups** tab (`TasksView.tsx`, `openContactTask`).
- **Contact modal Follow-ups tab is read-only** (`ContactDetailModal.tsx`). It now matches the lead modal's Follow-ups tab: rows are plain cards with no Start, Complete, Reschedule, Reassign or Delete buttons. Changes are made on the Tasks page. This also applies on the Contacts page, since it is the same modal.
- `ContactDetailModal` takes an optional `initialTab` prop. The `employees` prop was removed because the read-only tab no longer needs it.
- Lead rows on the Tasks page open the task card as before.

Files: `src/features/tasks/components/TasksView.tsx`, `src/features/contacts/components/ContactDetailModal.tsx`.

## Access / data impact

- Staff see a contact follow-up on the Tasks page under the same rule as the contacts list: the contact is assigned to them or created by them, or they hold an open task on it. Admins and managers see all. Lead follow-up visibility is unchanged.
- No schema change and no new tables.

## Verification

- Ran: `tsc --noEmit` on `src/` (no errors). Vitest on `tests/contacts`, `tests/tasks`, `tests/leads`: 94 passed.
- Not run: the page was not checked in the browser against a running backend, and no test covers contact rows on the Tasks page.

## Known issues or not done yet

- Opening a contact from the Tasks page searches the contacts list by phone with `limit=100` and picks the matching id. If the contact is not in those results, an error message is shown. A dedicated single-contact lookup would be cleaner.
- Edit and Delete from the contact modal are not available from the Tasks page; the modal just closes.
- Step 4.5 (the index from step 2.17) has not been checked.
