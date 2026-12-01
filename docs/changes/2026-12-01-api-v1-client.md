# Web app calls the /api/v1 layer

Date: 2026-12-01

## What changed

- `src/lib/api/auth.ts`: `API_BASE_URL` is now `<NEXT_PUBLIC_API_BASE_URL>/api/v1`. Every module already builds URLs as `${API_BASE_URL}${path}`, so all requests move to the versioned API without touching the call sites.
- `e2e/dashboard.spec.ts`, `e2e/responsive.spec.ts`: exact route mocks now match `/api/v1/...`.
- `e2e/forgot-password.spec.ts`, `e2e/notification-lead-link.spec.ts`: the mock origin includes `/api/v1`.
- The integration snippets on the Settings → Integrations tab use the same base, so they now show `/api/v1` URLs.

## Access / data impact

- None. Same routes, same auth. The backend also serves the unversioned paths, so older builds still work.

## Verification

- `npx vitest run tests/api tests/components/employees-page.test.tsx tests/dashboard tests/tasks`: 69 passed.
- `npx eslint src/lib/api/auth.ts`: no errors reported.
- Not run: the Playwright e2e suite, and a browser check against a running backend.

## Known issues or not done yet

- `NEXT_PUBLIC_API_BASE_URL` must stay host-only (for example `https://host`), not `https://host/api/v1`. Otherwise the path doubles.
- Deploy the backend with the v1 layer before or with this web build. Otherwise the web app calls paths that do not exist yet.
- Not committed.
