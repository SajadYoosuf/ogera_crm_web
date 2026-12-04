# Performance Dashboard — Frontend (Phase 1)

**Date:** 2026-12-04  
**Branch:** refactor/backend  
**Counterpart backend note:** `ogera_crm_backend-leads/docs/changes/YYYY-MM-DD-performance-analytics.md` (to be written when B1–B9 land)

## What changed

### New route
- `src/app/dashboard/performance/page.tsx` — `/dashboard/performance`, wrapped in `Suspense` for `useSearchParams`.

### New feature module: `src/features/performance/`
- **`api/types.ts`** — `PerformancePeriodKey`, `EmployeeRow`, `PerformanceData` types.
- **`api/performance.ts`** — `getPerformanceData()`: Phase 1 wrapper around `GET /dashboard/summary` that reshapes to `PerformanceData`. Swap the fetch here when `GET /analytics/performance` (B2) is live.
- **`hooks/usePerformance.ts`** — `usePerformance(period, employeeId)`: AbortController-based hook; changing period cancels the in-flight request.
- **`components/KpiStrip.tsx`** — 4-cell KPI strip with `animate-pulse` loading skeleton and direction-aware delta indicators.
- **`components/Leaderboard.tsx`** — Sortable team table (Conversions / Calls / Activities); sort pills carry `aria-pressed`; row click sets drill-down employee; keyboard focusable.
- **`components/ActivityBreakdown.tsx`** — Horizontal bar list for activity types + SVG semicircle arc meter for connect rate + 2×2 mini stats grid.
- **`components/BusinessCharts.tsx`** — CSS funnel bars, dual-layer source bars (volume + converted), `ColumnChart`-based activity trend, stacked pipeline bars with per-type color palettes and legends.
- **`PerformanceView.tsx`** — Tab shell; active tab persisted in URL (`?tab=employee|business`); role gate redirects non-head users to `/dashboard`; period selector in top bar.

### Shared component
- `src/components/PeriodSelector.tsx` — Generic segment-button period picker; `aria-pressed` on each option; usable by Dashboard too when it switches away from the `<select>`.

### Sidebar
- `src/components/DashboardSidebar.tsx` — Added "Performance" entry in the ADMIN category; added `"performance"` to `HEAD_ONLY_MENU` so it only renders for admin and manager.

### Design tokens
- `tokens.json` — Added `series-1-green` through `series-5-teal` chart series colors.

## Access / data impact

- `/dashboard/performance` redirects any non-admin/non-manager user to `/dashboard` (client-side) and the backend enforces the same via `/dashboard/summary` role scope.
- **Phase 1 uses `/dashboard/summary`** — the same endpoint the main dashboard calls. No new backend dependency; the performance page is live the moment this is merged.
- No schema changes, no data writes, no migrations.

## Verification

- `npx tsc --noEmit` — no errors in source files (one error in `.next/dev/types/validator.ts` is a pre-existing Next.js dev-mode generated file issue, not from this change).
- `npx eslint src/features/performance src/app/dashboard/performance src/components/PeriodSelector.tsx` — no errors.
- `npm run build` — ✓ passes clean (pre-existing corrupted `.next/dev/types/validator.ts` cleared; rebuild succeeded with no type errors or warnings).
- UI not verified in browser — dev server not started in this session.

## Known issues / not done yet

- **Quarter and Year period presets not added** — waiting for B1 (`this_quarter`, `this_year` backend keys). The `PerformancePeriodKey` type currently covers `today | 7d | 30d`. When B1 lands, add the new keys to the type, the period options array in `PerformanceView.tsx`, and update `performance.ts` to call `/analytics/performance` instead of `/dashboard/summary`.
- **Chart.js not used** — F12 called for `Chart.js` via `next/dynamic`. It is not in `package.json`; the existing `ColumnChart` SVG component (already in the codebase) was used instead to avoid a new dependency. Add Chart.js if a richer interactive chart is later required.
- **Vitest component tests (F14) and Playwright e2e (F15)** — not written in this pass. Add before the feature is considered production-ready.
- **Employee drill-down (F9)** — the leaderboard row click sets `employeeId` on the hook, which re-fetches filtered data, but the resulting filtered view only shows the employee's own numbers (since Phase 1 uses `/dashboard/summary?assigned_to=`). Full per-employee analytics requires B2.
- **Responsive breakpoints** — layout uses `lg:grid-cols-2` and `lg:grid-cols-[2fr_3fr]` as specified. Manual testing at 375 / 768 / 1280 px not done.
- **Reduced-motion** — `Leaderboard` uses `transition-[width] duration-500` on the progress bar; should respect `prefers-reduced-motion`. Add `motion-reduce:transition-none` before the next review pass.
