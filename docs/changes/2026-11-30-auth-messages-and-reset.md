# Auth messages and reset behaviour (web)

Date: 2026-11-30
Cross-app note: `ogera_crm_backend-leads/docs/changes/2026-11-30-auth-messages-and-reset.md`

## What changed

- `src/components/AuthGate.tsx`: removed the `console.log` calls that printed the access token on every render.
- `src/lib/api/auth.ts`: default message for a deactivated account is now "Your account has been deactivated. Please contact your administrator.", matching the backend.
- Login no longer shows the password-length message, because the backend stopped enforcing the policy on login (see backend note).
- Forgot-password flow: no code change. An unknown email now gets the same response as a real one, so the user reaches the code step either way.

## Access / data impact

- None on the web side beyond the messages above.

## Verification

- `tests/api/auth-client.test.ts` and `tests/api/auth-storage.test.ts`: 9 passed (Vitest).
- ESLint on the two changed files: clean.
- Not run: Playwright `login.spec.ts` and `forgot-password.spec.ts`. The dev server on port 3000 was calling a LAN backend (`192.168.0.105:8000`) that the e2e mocks do not intercept, so those runs were stopped. See Known issues.

## Known issues or not done yet

- The e2e specs must be re-run on a fresh dev server with `NEXT_PUBLIC_API_BASE_URL` set to the mocked origin, after the existing server on port 3000 is stopped.
- Frontends still need the `/api/v1` prefix decided together with the backend routing change.
- Password policy: the employee form asks 8+ characters, the backend allows 6–15.
- `web_not_allowed` panel on the login page is dead code while the backend does not send that error.
