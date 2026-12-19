# New sale form

Change note: this file. Backend side: [../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sales-create.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sales-create.md)

Builds on [2026-12-01-sales-module.md](2026-12-01-sales-module.md) and [2026-12-01-sales-register-list.md](2026-12-01-sales-register-list.md).

## What changed

- `src/app/dashboard/sales/new/page.tsx` (new): route wrapper with Suspense, since the form reads `?phone=`.
- `src/features/sales/NewSaleView.tsx` (new): the form. Customer block with the lookup panel (contact card, lead notice, deleted state with restore for managers and admins, new-customer state). Branch (fixed for staff, select for heads), source, sold-on date (heads only), item lines with catalogue search and a custom-item fallback, totals, payment (zero allowed, `other` needs a note), notes, inline validation, save button disabled while saving.
- `src/features/sales/hooks/useCustomerLookup.ts` (new): lookup 300 ms after typing; ignores stale answers.
- `src/features/sales/money.ts` (new): money in whole paise while typing; phone normalising (strips spaces, dashes, dots, brackets).
- `src/features/sales/api/sales.ts`, `types.ts`: `lookupCustomer`, `createSale`, `restoreCustomer` and their types.
- `src/features/sales/SalesView.tsx`: shows "Sale <no> saved" after a save.

## Access / data impact

- The form calls `GET /sales/customer-lookup`, `POST /sales` and `POST /sales/customers/{id}/restore`. All enforcement is on the server. The UI only hides what the server would refuse.
- Staff see the restore message, not the button. Managers and admins get the button.
- The idempotency key is made once per form open, so a double click or retry sends the same key.

## Verification

- `eslint src/features/sales src/app/dashboard/sales`: clean.
- `tsc --noEmit`: no errors in `src/`. The 7 errors reported are in the stale `.next` folder, as in the earlier notes.
- **Not verified:** the page was not opened in a browser. I did not start the backend against a local tenant database, because the only configured database is the live shared one. No unit tests were written for the form.

## Known issues or not done yet

- The spec says a successful save goes to Page 3 (sale detail). That page is not built, so the save returns to the register with a banner.
- The price-change reason is required in the form and sent to the server, which stores it in the sale notes.
- Only one payment row is entered. The API accepts several.
- The lookup card shows branch, owner and open balance to staff across branches (see the backend note).
