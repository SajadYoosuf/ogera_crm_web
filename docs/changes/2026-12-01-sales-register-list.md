# Sales register: list screen

Change note: this file. Backend side: [../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sales-register-list.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-01-sales-register-list.md)
Builds on: [2026-12-01-sales-module.md](2026-12-01-sales-module.md) (foundation).

## What changed

- `src/features/sales/SalesView.tsx`: the list page. Filter bar (search, order status, payment status, source, branch for admin/manager only, from/to dates). Table from `md` up; card list below `md`. Sortable Date and Total columns. Pagination with a page-size control (10, 20, 50, 100) and Previous/Next. States: loading skeleton, empty ("No sales yet. Create the first one."), "No results for these filters." with Clear filters, and an error with Try again. Row click opens `/dashboard/sales/{id}`. "New sale" links to `/dashboard/sales/new`.
- `src/features/sales/query.ts` (new): the filter state. Read from and written to URL params (`q`, `order_status`, `payment_status`, `source`, `branch_id`, `from`, `to`, `sort_by`, `sort_dir`, `page`, `limit`). Defaults are left out of the URL. Unknown or malformed values fall back to defaults. Dates are checked by a round trip, so `2026-02-31` is rejected.
- `src/features/sales/hooks/useSalesRegister.ts` (new): loads the list with the token, writes filter changes to the URL, debounces search by 300 ms, and loads branches for admin and manager.
- `src/features/sales/api/sales.ts`: `listSales(token, query)` for `GET /sales`. `getSale` removed (the detail screen is not built).
- `src/features/sales/types.ts`: the response types now match the backend (`SaleListItem`, `SaleListResponse`).
- `src/features/sales/hooks/useSales.ts`: removed (replaced by `useSalesRegister`).
- `src/app/dashboard/sales/page.tsx`: wraps the view in `Suspense` because it reads the URL.
- `tests/sales/query.test.ts` (new): 7 unit tests for the URL state and API query.

## Access / data impact

- The list shows whatever the server returns. The UI does not filter by role; the server applies the scope.
- The branch filter is shown only to admin and manager, and is sent only by them.
- No write calls.

## Verification

- `npx vitest run tests/sales` with `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:9` (no network): 7 passed.
- `eslint` on `src/features/sales`, `src/app/dashboard/sales`, `tests/sales`: clean.
- `tsc --noEmit`: no errors under `src/` or `tests/`. Errors under `.next/types` come from a stale build folder and were already there.
- **Not verified:** the page was not opened in a browser. The backend was not run with a seeded database in this session, so the screen has not been checked against live responses.

## Known issues or not done yet

- Row click and "New sale" point at routes that do not exist yet (`/dashboard/sales/[id]`, `/dashboard/sales/new`). They will 404 until those screens are built.
- Changing a filter keeps the old rows on screen until the new response arrives; there is no dimming on filter change (dimming only shows on Try again or first load).
- The sales list is not covered by e2e tests.
