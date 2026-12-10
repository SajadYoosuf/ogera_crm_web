# Plan: Performance Analytics sidebar section

Status: DRAFT, waiting for scope sign-off. No code written.

## 1. Goal
New sidebar section **Performance Analytics** (own area, not the existing `/dashboard/performance` page).
Per-user and team performance modelled on Zoho / HubSpot / Salesforce:
Target vs Achieved -> Activity -> Pipeline -> Revenue -> Speed -> Quality -> Compare to team.

## 2. Decisions (recommended)

| Topic | Decision | Why |
|---|---|---|
| Route | `/dashboard/performance-analytics/*` | Additive. Old `/dashboard/performance` untouched. |
| Sidebar | New item `performance-analytics`, added to `HEAD_ONLY_MENU` for team pages; staff get one "My Performance" item | Matches RBAC rules in skill section 3. |
| Backend | New router `routes/performance_analytics.py`, new service module. Reuse rules from `services/dashboard_service.py` (`Period`, `_activity_in`, `_on_live_record`) | Numbers must agree with the dashboard and reports. |
| Scope | Server enforces `dataScope` own/team/all, using `employee.manager_id` for team | UI gates only hide. |
| Targets | New tenant table `performance_targets` | Only missing data piece; biggest gap vs competitors. |
| Compare | Every KPI returns `value`, `previous`, `delta_pct` | Standard in all CRMs. |
| Rules | Each metric rule documented in the service docstring, like `employee_performance_report_service.py` | Auditable. |

## 3. Pages (sidebar children)

1. **Overview** `/dashboard/performance-analytics`
   KPI cards with delta vs previous period, target attainment gauges, team trend, top/bottom movers.
2. **Scorecard** `/dashboard/performance-analytics/employee/[id]`
   One user: attainment, KPIs, activity mix, funnel, trend, vs team average. Head drills in from leaderboard. Staff sees own via **My Performance** (`/me`).
3. **Leaderboard** `/dashboard/performance-analytics/leaderboard`
   Rank by metric (revenue, conversions, calls, attainment). Period + branch + role filters.
4. **Activity & Speed**
   Calls/day, talk time, avg call length, connect rate, task on-time %, first-contact time, lead-to-convert days.
5. **Pipeline Health**
   Time in stage, stalled leads (no activity N days), aging buckets, reassignment churn.
6. **Revenue & Quotes**
   Sales value, count, avg deal, discount %, cancelled %; quote sent/accepted/rejected, win rate.
7. **Targets** (head, manage)
   Set target per employee, metric, period. Pacing: on track / behind.
8. Phase 3: Attendance & field, Support SLA, forecast, coaching alerts, export.

## 4. Data map (existing tables, no migration except targets)

| Metric group | Source |
|---|---|
| Activity, tasks, outcomes | `interactions` (kind, activity_type, outcome, due_at, logged_at, done_by) |
| Talk time | `call_recordings.duration_seconds`, `employee_id` |
| Speed, aging | `leads.created_at`, `converted_at`, first `interactions.logged_at` |
| Stage velocity | `record_log` (old_value -> new_value, actor_id, created_at) |
| Reassignment | `contact_assignment` |
| Quotes | `quotations` (sent_at, accepted_at, rejected_at, total_amount, created_by) |
| Revenue | `sales` (+ `sale_item`, `sale_payment`), `created_by`, `sold_at` |
| Attendance / field | `staff_attendance`, `staff_location(_history)` |
| Support | `tickets` + SLA policies |
| Hierarchy | `employees.manager_id` |

New table (Alembic migration, tenant schema):
```
performance_targets(id, employee_id NULL=team default, metric, period_type month|quarter,
                    period_start date, target_value numeric(14,2), created_by, created_at)
unique(employee_id, metric, period_type, period_start)
```
Metrics enum: `revenue, conversions, new_leads_handled, calls, activities, quotes_sent`.

## 5. Backend API (new, additive)

```
GET  /performance-analytics/overview?period&date_from&date_to&branch_id
GET  /performance-analytics/employees/{id}/scorecard?period...
GET  /performance-analytics/leaderboard?metric&period&role&branch_id
GET  /performance-analytics/activity?period&assigned_to
GET  /performance-analytics/pipeline-health?assigned_to
GET  /performance-analytics/revenue?period&assigned_to
GET  /performance-analytics/me?period            (any employee, own data only)
GET/PUT /performance-analytics/targets           (head only; PUT bulk upsert)
```
All: IST date ranges, money as decimal strings, `previous` period computed server side, 403 for out-of-scope ids.
Indexes to check: `interactions(done_by, logged_at)`, `sales(created_by, sold_at)`, `record_log(entity_type, entity_id, created_at)`.

## 6. Frontend structure (repo rules)

```
src/features/performance-analytics/
  types.ts  query.ts            URL state: period, from, to, metric, branch
  api/performanceAnalytics.ts   apiCall only, URLSearchParams
  hooks/useOverview.ts, useScorecard.ts, useLeaderboard.ts, useTargets.ts   (cancel guards, reloadKey)
  components/                   MetricCard(delta), AttainmentGauge, TrendChart, Funnel, ScoreTable, PeriodPicker, TargetEditor
  OverviewView.tsx, ScorecardView.tsx, LeaderboardView.tsx, ...
src/app/dashboard/performance-analytics/**/page.tsx   thin, Suspense, RequireHead where head-only
```
- Reuse `Gauge`, `Panel` pattern from `features/performance` by moving to `src/components/` only if needed; otherwise import api only (rule: no cross-feature component imports).
- Mobile-first: card lists under `md`, 280px safe, 44px targets, tables from `md:`.
- 4 states everywhere: loading, error + retry, empty, data.
- Sidebar: register in `DashboardSidebar.tsx`; check whether it supports nested children, else flat items with prefix route.
- Cache: no new module-level cache, or clear in `clearSession()`.

## 7. Phases and order

| Phase | Deliver | Needs migration |
|---|---|---|
| 0 | Sidebar entry, route shells, period/query util, types | no |
| 1 | Overview + Scorecard + `/me` + delta vs previous | no |
| 2 | Leaderboard, Activity & Speed, Revenue & Quotes | no |
| 3 | Targets table, attainment gauges, pacing | yes |
| 4 | Pipeline Health, team roll-up via manager_id | no |
| 5 | Attendance, Support, alerts, export, forecast | maybe |

Each phase: backend endpoint + pytest, then frontend + vitest + e2e stub + `docs/changes/` note, then gate (tsc, lint, test, e2e, build).

## 8. Open questions (need answer before Phase 1)
1. Your list of sections to implement (message cut off). Which of section 3 are in scope?
2. Targets: per employee, per role, or both? Monthly or quarterly? Which metrics?
3. Should staff see their own scorecard and rank, or only heads?
4. Rank visibility: show all peers to staff, or only own position?
5. Include branch filter? Currency is INR only?

## 9. Risks
- Metric rule drift vs existing dashboard and reports. Mitigate: shared service helpers + cross-check tests.
- Heavy queries on `interactions` / `record_log`. Mitigate: indexes, single grouped query per endpoint, test on big tenant.
- Stage time from `record_log` strings. Mitigate: confirm `action` values for stage moves before building.
