# Employee Analytics

A separate sidebar section for the per-employee view of the CRM, built the way Zoho CRM and Salesforce treat a user: target against achieved, activity, pipeline, speed, quality, comparison with the team, and a way to open the records behind every number.

## Screens (`/dashboard/employee-analytics`)
| Route | Who | What |
|---|---|---|
| `/` Team | admin, manager | Roster table: sales, conversions, activity with 14-day trend, overdue, first response, target progress, flags. Sort, search, "Needs attention" filter. Team totals with change. |
| `/employee/[id]` Employee 360 | heads (anyone), staff (self) | Profile, 30-day pulse ribbon, flags. Tabs: Scorecard, Activity (weekday x hour rhythm heatmap, follow-up discipline), Leads and pipeline (funnel, first response, ageing, stalled, sources, contact stages, loss reasons), Sales and quotes (revenue, collection, products, quote funnel), Attendance and field (attendance, expenses, tickets). |
| `/me` My analytics | everyone | The signed-in person's own Employee 360. No rank, no team average. |
| `/compare?ids=` | heads | 2 to 4 people side by side, best per row marked (lower-is-better respected). |
| `/leaderboard?metric=` | heads | Rank on any of 17 metrics, share of team, change. |
| `/targets?month=` | heads | Set monthly targets per person and metric; progress with an "even pace" marker. |

Every number on the scorecard opens a drawer of the actual records (leads, follow-ups, activities, calls, sales, quotes) that make it up.

## Backend (`../ogera_crm_backend`)
- `routes/employee_analytics.py`, package `services/employee_analytics/` (`common`, `core`, `insights`, `detail`, `records`, `targets`, `views`).
- New table `employee_targets` (model + `alembic/versions/0003_create_employee_targets.py`). Run `alembic -x schema=<tenant> upgrade head` per tenant (or `alembic_tools/migrate_all.py upgrade head`). New tenants get it from `create_all`.
- Rules reuse the existing reports so screens agree. Achieved is never stored.
- Flags are rules with named thresholds (`insights.py`), not a hidden score.
- Access: heads see everyone but admin accounts; a manager does not see other managers (same rule as Employees); team-scope users see themselves and direct reports; others see only themselves. Out of scope answers 404. Rank and team averages are heads only.
- Not built because the data does not exist: call duration (the `call_recordings` table is not written by any route).
- Tests: `tests/test_employee_analytics.py` (33).

## Frontend
- `src/features/employee-analytics/`, thin routes under `src/app/dashboard/employee-analytics/`.
- `PeriodBar` moved to `src/components/analytics/PeriodBar.tsx` (shared); Performance Analytics Phase 1 imports it from there.
- Sidebar: "Employee Analytics" (heads) and "My Analytics" (staff) replace the two Phase 1 menu entries. The Phase 1 routes still work by URL.
- Tests: `tests/employee-analytics/kpi.test.ts`, `e2e/employee-analytics.spec.ts` (desktop + mobile, 280px).

## Follow-up
- "Export CSV" on the Team roster (`exportRoster.ts`): exports the rows as filtered and sorted.
- `components/settings/RolesTab.tsx`: type-only fix (`LevelOption.value` excludes "custom"). It was failing `next build`.

## Fix: "Database error" on the team screen (2026-12-10)

- Cause: `employee_targets` did not exist in the `ventino` schema, although `ventino.alembic_version` said `0003`. Tests run on SQLite with `create_all`, so they could not catch it.
- Code: a missing targets table no longer breaks the screens. Targets show as empty, and saving one returns 409 with a plain message.
- Database, still to do: run the SQL in backend `alembic/versions/0003_create_employee_targets.py` on `ventino`. `alembic upgrade head` will not do it, because the version already says `0003`.
- Found while checking: `ajmi_puttopodi` and `nexus_demo` lack `employees.manager_id`, `roles.data_scope`, the permission tables and other tables that the current backend code expects.

## Compare charts (2026-12-10)

- Compare opens on charts: a daily activity line chart (last 14 days) and one bar chart per metric. The table is behind a "Table" toggle (`?view=table`).
- Each person keeps one colour while others are added or removed. Metrics with no figure above zero are listed in one line instead of drawn.
- Files: `compare.ts`, `components/compareCharts.tsx`, `CompareView.tsx`. No new endpoint or library.

## Team screen redesign (2026-12-10)

- Totals in one band with sales leading. New "Where to look" panel (shared problems; picking one filters the list, `?flag=`) and "Who sold" bars.
- The list has fewer columns, shows a change only when there is one, and wraps warnings instead of cutting them. Cards below 1024px.
- Files: `team.ts`, `components/team.tsx`, `TeamView.tsx`. No endpoint change; CSV export is unchanged.

## Leaderboard redesign (2026-12-10)

- Podium for the first three places, a list after them, and a "Not ranked" group for people with no figure.
- Equal figures share a place. Where more is better, zero earns no place; where less is better, zero ranks first. This is worked out in the screen (`leaderboard.ts`); the endpoint is unchanged and its `rank` field is no longer shown.

## Targets redesign (2026-12-10)

- One target type at a time, 10 people per page, search, "No target yet" and "Behind" filters, fill the same value for everyone shown, and a Save bar fixed to the bottom. Unsaved values survive paging and switching type.
- `?metric=`, `?show=` and `?page=` are kept in the URL. `useUrlState` gained `setMany`.
- Paging is done in the browser; the endpoint is unchanged and still returns everyone.
- Files: `targetList.ts`, `components/targets.tsx`, `TargetsView.tsx`.

## Saving targets (2026-12-10)

- Saving reads existing targets in one query instead of one per row, and the screen uses the save reply instead of fetching again.
- `employee_targets` was created in `nexus_demo` and `ventino` on 2026-12-10 (both now at 0003). Saving, changing and removing were tested there and rolled back. `ajmi_puttopodi` still lacks it.
- Read times from a laptop to the remote database, 54 people: team 2.4s (35 queries), leaderboard 2.1s (31), targets 0.2s with no targets set.

## Switcher restyle (2026-12-10)

- One shared style, `.crm-segment` / `.crm-segment-item` in `src/app/globals.css`, matching the follow-up chips on Tasks. The selected item is styled from `aria-selected`, `aria-pressed` or `aria-current`.
- Used by: section tabs, period bar (also on Performance Analytics), employee page tabs, Charts/Table toggle, and the Performance tabs and period buttons. Tasks itself is unchanged.
- Under 640px the switchers wrap onto more rows instead of scrolling.
- Employee page header: long names now wrap instead of collapsing on narrow phones.

## Performance: picking a person in the leaderboard (2026-12-10)

- Bug: `GET /analytics/performance?assigned_to=` returned `team: null`, so the leaderboard was replaced by "Team data is not available for your role" and the click seemed to do nothing.
- Backend (`services/dashboard_service.py`): the whole ranking is always returned; the other figures are still for the picked person.
- Web: the leaderboard now says whose figures the page shows, with a link to their Employee 360 page. The Conversions card no longer names a team "Top" while one person is picked.

## Performance: summary of the picked person (2026-12-10)

- New `src/features/performance/components/PersonFocus.tsx`, shown at the top of the Employees tab: name and role, what needs attention, six figures against the same-role average (team average when nobody shares the role), "See full profile" (opens Employee 360 on the same dates) and "Show whole team".
- The page scrolls to it on pick, and shows skeletons until that person's figures arrive. `usePerformance` now returns `loadedFor`.
- Replaces the small "Showing X only" line. `EmployeeRow` now types `open_leads` and `followups_completed`, which the API already sent.

## One conversions figure, and a printable review (2026-12-10)

- "Conversions" now means the same on Performance and Employee Analytics: leads the person converted in the period, however old the lead (from the `converted` record log). This also drives the drill-down list, leaderboard and conversion targets. `conversion_rate` is still based on leads assigned in the period and is now labelled "New-lead conversion rate".
- Converted leads with no `converted` log entry (seeded or imported data) are not counted in "Conversions".
- Employee 360 has "Download PDF": `components/ReviewReport.tsx` builds an A4 sheet under `<body>` only while printing, and the browser's "Save as PDF" produces the file. No new library or endpoint. Print rules in `globals.css` apply only under `body.crm-printing`.

## Same conversions figure in Performance Analytics and the report (2026-12-10)

- `services/employee_performance_report_service.py` now counts `converted_leads` like the Performance page (shared `conversion_logs`). This changes both Performance Analytics and Reports, Employee Performance (screen and PDF).
- `conversion_rate` is still based on newly assigned leads and is labelled "New-lead conversion rate" everywhere.
- Review sheet restyled (coloured header, headline figures, highlight cards, grouped scorecard, target bars). Page margin is 0 so browser date and URL are not printed.
- Team list: the whole row (and the phone card) opens the person, not only the name.
