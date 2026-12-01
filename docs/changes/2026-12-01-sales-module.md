# Sales module: web foundation

Change note: this file. Backend side: [../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sales-module.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sales-module.md)

Update: the list screen is built. See [2026-12-01-sales-register-list.md](2026-12-01-sales-register-list.md). The placeholder and "not used yet" notes below describe the foundation only.

## What changed

Foundation only. The sales screens are a placeholder until the sales routes exist.

- `src/features/sales/types.ts` (new): status, source and payment-method types and lists (`placed` / `confirmed` / `delivered` / `cancelled`; `unpaid` / `partial` / `paid`; `pipeline` / `direct`), plus the planned list response shape. Money is a string, as the API sends it.
- `src/features/sales/api/sales.ts` (new): `listSales` and `getSale` against `GET /sales` and `GET /sales/{id}`. **These routes do not exist yet**, so nothing calls these functions.
- `src/features/sales/hooks/useSales.ts` (new): `useSales(params)` loads one page with the signed-in token and exposes `reload()`. Not used by any screen yet.
- `src/features/sales/components/SaleBadges.tsx` (new): `OrderStatusBadge`, `PaymentStatusBadge`, `SaleSourceBadge`, with their label and colour maps exported.
- `src/features/sales/SalesView.tsx` and `src/app/dashboard/sales/page.tsx` (new): placeholder page with the standard top bar.
- `src/components/DashboardSidebar.tsx`: "Sales" item (`/dashboard/sales`) in the main group, so all three roles (admin, manager, staff) see it.

## Access / data impact

- The sidebar item is shown to every signed-in role. The page is a placeholder and shows no data.
- No API call is made by this change. Access rules are enforced by the backend (see the backend note).

## Verification

- `eslint` on `src/features/sales`, `src/app/dashboard/sales`: clean.
- `tsc --noEmit`: no errors under `src/`. Errors reported under `.next/types` are from a stale build folder and were already there.
- **Not verified:** the page was not opened in a browser, and web unit tests were not run in this change. See the final message for the test run.

## Known issues or not done yet

- `api/sales.ts` and `hooks/useSales.ts` are unused until the backend routes land. Check the response field names (including `payment_status` and `paid_amount`) against the routes.
- The list, detail and create/payment screens are not built.
- `DashboardSidebar.tsx` already had an unused `SessionUser` interface warning before this change; left alone.
