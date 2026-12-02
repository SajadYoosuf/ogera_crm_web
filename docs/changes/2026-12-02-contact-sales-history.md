# Contact Purchase History — web

Date: 2026-12-02  
Linked backend note: `ogera_crm_backend-leads/docs/changes/2026-12-02-contact-sales-history.md`

## What changed

**New files**
- `src/features/contacts/components/ContactSalesTab.tsx` — lazy-loaded tab component that shows a summary (sale count, lifetime value, outstanding balance) and a list of sale cards with order/payment badges. Fetches once on first tab activation; navigating away and back does not re-fetch.

**Modified files**
- `src/features/contacts/api/contacts.ts` — added `ContactSalesSummary`, `ContactSalesResponse` types and `getContactSales()` API function calling `GET /contacts/{id}/sales`.
- `src/features/contacts/components/ContactDetailModal.tsx` — added `"purchases"` to the `Tab` union, added the tab button (shows `Purchases · N` once count is loaded), and renders `<ContactSalesTab>` in the tab panel.

## Access / data impact

No new access rules. The tab calls `GET /contacts/{id}/sales`; the backend reuses the same contact access guard as all other contact sub-routes. A contact a staff member cannot see returns 404.

## Verification

- TypeScript compiles without errors (`npm run build` or `tsc --noEmit`).
- Visual smoke test against the live backend not yet run (backend endpoint must be deployed first).

## Known issues or not done yet

- FE-5 visual smoke test pending backend deployment.
- "View →" link navigates to `/dashboard/sales/{id}`; that route must exist (it does in the current web app).
