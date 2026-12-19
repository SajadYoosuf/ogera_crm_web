# Field map timeline and attendance redesign

Companion note: [staff day timeline](../../../ogera_crm_backend-leads/docs/changes/2026-12-04-staff-day-timeline.md) in `ogera_crm_backend-leads`.

## What changed

**Field map** (`src/features/field-map/StaffLiveMap.tsx`, `src/lib/api/staff-locations.ts`)
- Date navigator with Day, Week and Month tabs. Day uses the selected date with no picker; Week and Month pick a day.
- Team list has a minimum height of 100px and scrolls on desktop up to 260px, so the legend and the selected staff panel stay visible.
- Each staff card and map popup shows the area name, looked up from the staff member's last GPS position.
- The day list shows every location entry (time, moving or idle, area) merged in time order with contact, lead and activity events. Location entries are sampled to 5 minutes by the server.
- Map shows the day's route, event pins with popups, and a purple `lead_added` event type.
- Removed a `setState` call inside an effect that the lint rule flagged.

**Attendance** (`src/features/attendance/AttendanceView.tsx`)
- Redesigned to the existing design tokens: summary bar (sales executives, on field now, checked out, absent), time-on-field bars scaled to a 9-hour day, status pills, initials avatars.
- Rows are keyboard accessible: focus a row and press Enter to open that day's route on the map.
- Date picker, data loading and role check are unchanged.

## Access / data impact

- No new endpoints. The page uses the existing manager-only staff location and attendance endpoints.
- Privacy: the field map sends each staff member's latitude and longitude to the public OpenStreetMap Nominatim service to get an area name. The service is rate limited to about one request per second, and results are cached in memory for the page session only. Confirm this third-party call is acceptable before rollout.

## Verification

- `npx tsc --noEmit`: no errors in `src/`. Errors in generated `.next/` files were left alone.
- `npx eslint` on the three changed files: clean.
- Backend tests listed in the companion note.
- Not verified: the pages in a browser. Preview was declined during this work, so the layout and day view still need a visual check.

## Known issues or not done yet

- Address lookups fill in one per second, so a long day can take a while before every area name appears.
- The API origin in `src/lib/api/auth.ts` is a local LAN address in the working tree. It is not part of this commit and must not be committed.
- `PageHeader.tsx` and `.vercel/project.json` have uncommitted changes that belong to other work. They are not part of this commit.
