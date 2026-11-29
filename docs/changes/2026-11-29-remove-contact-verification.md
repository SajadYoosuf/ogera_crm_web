# Remove contact verified / unverified rule

Lead-to-contact conversion now covers the lead flow, so contacts no longer carry a verified or unverified status. This removes that rule from the web app. Backend counterpart: [ogera_crm_backend-leads/docs/changes/2026-11-29-remove-contact-verification.md](../../../ogera_crm_backend-leads/docs/changes/2026-11-29-remove-contact-verification.md).

## What changed

- Deleted `src/features/contacts/components/VerifiedBadge.tsx`.
- `ContactsView.tsx`: removed the "Status" filter group, the "Status" table column, the Verified badge in the table and mobile cards, and the `verified` filter value passed to list and export.
- `ContactDetailModal.tsx`: removed the badge and the "Verified" / "Missing" detail rows.
- `api/contacts.ts`: removed `is_verified` / `missing_fields` from the API type and the `verified` list parameter.
- `api/contactsIo.ts`, `components/ContactExportModal.tsx`, `hooks/useContactsList.ts`: removed the `verified` filter.
- `utils.ts`: removed `isVerified` / `missingFields` from `Contact`, the `verified` filter key, and `FIELD_LABELS` (used only by the badge).
- Tests and e2e fixtures: removed the verification fields from mock contacts (`tests/contacts/*`, `e2e/*`).

The web app has no other verification UI. The "Verified name" row in WhatsApp settings is a WhatsApp account field and is unchanged.

## Access / data impact

None on access. The contacts list no longer has a Status filter or column; the export no longer has a Verified filter. No stored data changes.

## Verification

- `npx tsc --noEmit`: passes.
- `npx vitest run tests/contacts`: 3 files, 18 tests pass.
- Not run: `npm run lint`, the Playwright e2e specs, and a browser check of the contacts page.

## Known issues or not done yet

- Nothing committed yet.
- `docs/CONTACTS.md` still describes the badge and verified filter; updated in the same change.
