# Phase 9 verification (web)

Cross-app note: the backend side is in `ogera_crm_backend-leads/docs/changes/2026-12-01-phase-9-verification.md`.

## What changed

No code changed in this step. This note records the verification run for the uncommitted Phase 6 to 9 web work (contacts header and filters, contact detail modal, contact products modal, products and field settings, feature access tab, mobile page header and lead modals).

## Access / data impact

None.

## Verification

**Unit and component tests** (`npm test`, run with `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:9` so unmocked calls cannot reach the production API):

- 28 test files: 27 passed. 225 tests: 224 passed, 1 failed.
- The failing test is `tests/components/lead-settings-tabs.test.tsx` ("Settings tab visibility"). It expects the settings tab list to contain `contact_fields`, but the code now returns `products_fields`. Either the test or the settings tab list is out of date; this has not been decided.

**Not run in this step:**

- 9.1 (mobile filter, Yes/No field, header buttons, contact modal tabs at phone and desktop widths): needs the dev server running against a backend with seeded data. Not done.
- 9.2 (products page for staff read-only and for admin add/edit): not done, for the same reason.

## Known issues or not done yet

- One unit test fails (see above). The web suite is not fully green.
- Browser checks 9.1 and 9.2 are not done.
- The commit (task 9.8) is not done. The worktree mixes several phases' changes, so the split was left for the user to decide.
