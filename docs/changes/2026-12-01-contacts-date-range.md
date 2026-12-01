# Contacts: created-date range filter

## What changed

- The Contacts list toolbar now has a "Created" From–To date range picker, the same control the Leads page uses (`DateRangePicker`, bare form, "All time" when empty).
- Filter state gained `createdFrom` and `createdTo` (`YYYY-MM-DD`, IST calendar dates) in `src/features/contacts/utils.ts`.
- `useContactsList` sends them as `created_from` / `created_to` to `GET /contacts`, and exposes `setDateRange`, which sets both dates together.
- The contacts export modal receives the same range as its initial filter, and the export filter badge counts it.

Files:
- `src/features/contacts/ContactsView.tsx`
- `src/features/contacts/hooks/useContactsList.ts`
- `src/features/contacts/utils.ts`

## Access / data impact

- Shown to every role. Staff still see only the contacts they own or created, and the date range applies within that scope. No role gate was added or changed.
- No schema or data change. The backend already supports `created_from` / `created_to` on `/contacts` and on the export (`routes/contacts.py`), so this note has no backend counterpart.

## Verification

- `tsc --noEmit`: no errors in `src/` (errors reported only in generated `.next/` types).
- ESLint on `src/features/contacts`: no new findings from this change. Existing findings in `BulkAssignModal.tsx` and `useContactEditor.ts` were not touched.
- Vitest: `lead-settings-tabs.test.tsx` failed in one run and passed in the next; unrelated to contacts.
- Not verified in a browser: the page needs a signed-in session and the backend. Layout on phone and desktop is unchecked.

## Known issues or not done yet

- The Pipeline page already has its own date range picker; it was not changed.
- Date chips are not shown in the active-filter chip row; the picker shows the range itself.
