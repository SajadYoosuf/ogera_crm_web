# Field map and attendance (web, W1–W4)

Date: 2026-12-03
Backend counterpart: `ogera_crm_backend-leads/docs/changes/2026-12-03-staff-location-attendance-backend.md`
Task list: `docs/staff-location-attendance-tasks.md` (workspace root)

## What changed

- **W1 Field map page** (`src/app/dashboard/field-map/page.tsx`, `src/features/field-map/FieldMapView.tsx`). Admin and manager only; other roles are redirected to `/dashboard`. The map loads client-side only, so Leaflet's CSS is fetched only on this page. Accepts `?userId=&date=` to open a staff member's day directly.
- **W2 Movement state** (`src/features/field-map/StaffLiveMap.tsx`). Markers are green for `moving` (pulsing), amber for `idle`, and gray at half opacity for `connection_lost`. A legend sits under the staff list. The list refreshes every 20 s.
- **W3 Attendance page** (`src/app/dashboard/attendance/page.tsx`, `src/features/attendance/AttendanceView.tsx`). Date picker defaulting to today (IST). Columns: name, check-in, check-out, duration, status. Clicking a row opens that person's day on the field map.
- **W4 Day timeline overlay** (`StaffLiveMap.tsx`). Selecting a staff member draws the day's route and places event pins: teal for contacts added, orange for field visits, gray for other activity. Events without a GPS match appear only in the sidebar list.
- **API clients:** `src/lib/api/staff-locations.ts` and `src/lib/api/attendance.ts`.
- **Sidebar:** "Field map" and "Attendance" entries in the admin section, hidden from non-head roles through `HEAD_ONLY_MENU`.

## Access / data impact

- Both pages are head-only in the UI. The server enforces the same rule (`require_roles("admin", "manager")`) on the endpoints they call.
- No data is written by these pages. They are read-only.

## Verification

- `tsc --noEmit` reports no errors under `src/`. Remaining errors come from stale generated `.next` types and are unrelated.
- `eslint` passes on every new file.
- Not done: no browser check. Both pages need a signed-in admin or manager and a running backend with migration 008 applied; neither was available here.

## Known issues or not done yet

- Contact and lead pins link to `/dashboard/contacts` and `/dashboard/leads`. Those pages have no per-record route, so the link lands on the list and does not open the record.
- The field-map page does not show the staff member's address; the backend does not return one.
- The `idle` state for a staff member with a single stored ping is shown as idle, matching the backend.
- Mobile (M0–M4) is not part of this change.
