# Performance Analytics, Phase 0 + 1

Plan: `docs/plans/2026-12-09-performance-analytics-section.md`.

## What
New sidebar entries, separate from the existing Performance page:
- **Performance Analytics** (admin/manager) `/dashboard/performance-analytics`: 10 KPIs each compared with the previous period, activity trend and mix, top performers, rising and slipping people.
- **Employee scorecard** `/dashboard/performance-analytics/employee/[id]`: one person's KPIs, follow-ups now, outcomes, rank and "versus team average" (heads only).
- **My Performance** (staff) `/dashboard/performance-analytics/me`: own numbers only, no rank, no peers.
- Period (presets + custom range) lives in the URL: `?period=7d` or `?period=custom&from=&to=`.

## Backend (../ogera_crm_backend)
- `routes/performance_analytics.py`, `services/performance_analytics_service.py`, registered in `routes/__init__.py`.
- `GET /performance-analytics/overview` (heads), `/employees/{id}/scorecard` (heads or in data scope, else 404), `/me` (anyone, own).
- Reuses `employee_performance_report` and `dashboard_service._activity`, so numbers match the Performance page and the Employee Performance report. Previous period = same length, ending the day before the range.
- Tests: `tests/test_performance_analytics.py`. No migration.

## Frontend
- `src/features/performance-analytics/` (types, query, api, hooks, kpis, components, two views).
- `DashboardSidebar.tsx`: two menu items; `isActiveItem` now matches on a path boundary, otherwise "Performance" lit up on `/dashboard/performance-analytics`.
- Tests: `tests/performance-analytics/*`, `e2e/performance-analytics.spec.ts` (desktop + mobile, 280px).

## Not yet (later phases)
Leaderboard page, activity and speed metrics, revenue and quotes, targets, pipeline health.
