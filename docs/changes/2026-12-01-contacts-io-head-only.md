# Contacts: import, export and bulk assign for admin and manager only (web)

## What changed

- `src/features/contacts/ContactsView.tsx`: the Contacts header now shows the Import/Export menu and the Bulk Assign button only to admin and manager (`isLeadHead(user)`). Staff no longer see them.
- This matches the Leads page, which already uses the same rule.

## Access / data impact

- No database or API change. The backend already limits `GET /contacts/export`, `POST /contacts/import/*` and `POST /contacts/bulk-assign` to heads (`require_head`). Before this change, staff saw the buttons and got 403 when they used them.
- Sales Executive and Tele Caller no longer see these actions on the Contacts page. They still have no access on the Leads page.

## Verification

- `npx vitest run tests/contacts`: 4 files, 22 tests pass.
- `npx eslint src/features/contacts/ContactsView.tsx`: no errors. Three warnings were already in the file.
- `tsc --noEmit`: no errors in `src/`. The errors shown come from the stale generated `.next/` folder.
- Not verified in a running browser: the change depends on a logged-in role.

## Known issues or not done yet

- Sales Executive is head-only on both pages. If they should have import, export and bulk assign, that is a backend permission change (`routes/leads.py`, `routes/contacts.py`), not part of this note.
- The per-role feature switches described in `ogera_crm_backend-leads/docs/changes/2026-12-01-feature-switches-and-lead-audit.md` are not in the code.
