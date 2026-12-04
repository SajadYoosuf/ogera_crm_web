# Expense Module — Web (admin/manager side)

## What changed

**New files:**
- `src/features/expenses/api/expenses.ts` — API client for expense claims (list, approve, reject). Moved from `src/lib/api/expenses.ts` (which existed in commit `b596c3e` but was not in the current branch) to the feature-folder pattern.
- `src/app/dashboard/expenses/page.tsx` — Manager/admin expense review page: status tabs (All / Pending / Approved / Rejected), employee dropdown, date range filter, paginated table, one-click approve, reject modal with required note.
- `tests/components/expenses-page.test.tsx` — 7 component tests covering row rendering, filter API calls, approve flow, blank-note rejection guard, and empty state.

**Modified files:**
- `src/components/DashboardSidebar.tsx` — Added `expenses` to `HEAD_ONLY_MENU` (admin/manager only); added "Expenses" sidebar link under ADMIN section; added "My Expenses" link (MAIN category) hidden from head roles via new `STAFF_ONLY_MENU` set.

## Access / data impact

- `/dashboard/expenses` is guarded: staff employees who navigate there directly are redirected to `/dashboard` via `useEffect` + `router.replace`.
- Sidebar shows "Expenses" (review page) to admin/manager, and "My Expenses" to staff. Neither link appears for the other role group.

## Verification

- `npx vitest run tests/components/expenses-page.test.tsx` — 7/7 passed.
- TypeScript errors are all pre-existing (stale `.next` cache, `sw.ts` service worker types) — no new errors from these files.
- Dev server not started; UI not tested in a browser this session.

## Known issues / not done yet

- **Tasks 6 & 7 (employee side) are blocked on backend changes:**
  - `GET /expenses` is currently gated to manager/admin only. The backend needs a scoped query so an employee can see only their own claims.
  - `POST /expenses` (create a new claim) does not exist on the backend yet.
  - `src/app/dashboard/my-expenses/page.tsx` and `src/features/expenses/components/NewExpenseModal.tsx` are not built; the "My Expenses" sidebar link will 404 until they are.
- Bill photo upload deferred until an upload endpoint exists on the backend.
