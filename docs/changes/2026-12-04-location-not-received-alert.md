# Location not received alert (web field map)

Backend note: `ogera_crm_backend-leads/docs/changes/2026-12-04-location-not-received-alert.md`.

## What changed

- `src/features/field-map/MissingLocationAlert.tsx` (new): a red banner naming
  checked-in staff whose location stopped, with the time; a name selects them.
- `StaffLiveMap.tsx`: those staff get a red dot, marker and "Location not received
  since …" line, plus a legend entry.
- `src/lib/api/staff-locations.ts`: optional `onDuty` and `missingSince`, so the
  page still works with an older backend.

## Access / data impact

None beyond the existing field map.

## Verification

- `tests/components/missing-location-alert.test.tsx`: 2 pass.
- ESLint on the changed files and a type check of them: clean.
- Checked once in desktop Chrome with a temporary Playwright test and a mocked
  API (test removed afterwards). Not checked on a mobile width or against the
  real backend. The full web test suite was not run.

## Known issues / not done yet

- The banner refreshes with the existing 20 second poll. No sound or push.
- Deploy the backend change for the alert to appear.
