# Sale detail page (`/dashboard/sales/[id]`, FE-21 to FE-29)

Change note: this file. Backend side: [../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sale-detail.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sale-detail.md)
Builds on: [2026-12-01-sales-module.md](2026-12-01-sales-module.md), [2026-12-01-sales-register-list.md](2026-12-01-sales-register-list.md), [2026-12-01-sales-new-form.md](2026-12-01-sales-new-form.md).

## What changed

- `src/app/dashboard/sales/[id]/page.tsx` (new): route; reads `params` as a Promise (Next 16) and hands the id to the view.
- `src/features/sales/SaleDetailView.tsx` (new): the page.
  - Header (FE-21): sale number, date/time (IST), source, order status and payment badges, customer name and phone, branch, created by.
  - Items table (FE-22): name, quantity, unit price, discount, line total. Read-only. Shows a note when the sale is delivered or cancelled.
  - Totals and balance card (FE-23): subtotal, discount, total, paid. Balance due is shown large in red; "Paid in full" when settled.
  - Payments list (FE-24): date, amount, method (with the `other` note and reference), recorded by. "Record payment" shows only when the server says `can_record_payment`.
  - Activity (FE-28): the `record_logs` history, newest first, in plain words.
  - 404 and forbidden states (FE-29): "Sale not found" for out-of-scope or missing sales, "Not allowed" for 403, and a generic error otherwise.
- `src/features/sales/components/RecordPaymentModal.tsx` (new, FE-25): amount (defaults to the balance, cannot exceed it), method, note for `other`, reference. On save the page shows the new balance.
- `src/features/sales/components/StatusControl.tsx` (new, FE-26): dropdown lists only the forward moves the server allows; each move asks to confirm first.
- `src/features/sales/components/CancelSaleModal.tsx` (new, FE-27): required reason. The button shows only for manager and admin, and only when no payment exists.
- `src/features/sales/components/Modal.tsx`, `paymentLabels.ts` (new): shared dialog shell and method labels.
- `src/features/sales/detail.ts` (new): payment form check (same rules as the server, checked first), history wording, IST date-time formatting.
- `src/features/sales/types.ts`: detail types appended (`SaleDetail` and parts), mirroring the backend.
- `src/features/sales/api/sales.ts`: `getSale`, `recordSalePayment`, `changeSaleStatus` appended.
- `tests/sales/detail.test.ts` (new): 6 unit tests for the payment form checks, history wording and date formatting.

## Access / data impact

- Read and write through the backend routes in the backend change note. No direct database access from the web app.
- The page shows what the server says the user may do (`actions`). The server still checks every change.

## Verification

- `npx vitest run tests/sales`: 13 passed (the 6 new tests plus the existing 7 query tests).
- `npx eslint` on the sales feature and the new route: clean.
- `npx tsc --noEmit`: no errors in `src/`. The only errors are in the generated `.next/types` folder (stale route types, not from this change).
- **Not verified:** the page in a browser. No dev server was started against a local backend (the backend's `.env` points at the live database, and a local run needs seeded data). Layout, the modal and the confirm step have not been looked at on screen.
- **Not verified:** the backend routes against PostgreSQL.

## Known issues or not done yet

- Customer name is plain text. The link to the customer page (Page 4) is not built, so the link is not there yet.
- No item edit UI. The API supports it; the page does not.
- Cancel is refused once any payment exists (no refunds in this version).
- Branch-level totals on the register are not refreshed from this page; the register reloads its list when you go back.
- The working tree also holds unrelated uncommitted WhatsApp inbox and settings changes in this repo. They were not touched and are not part of this change.
