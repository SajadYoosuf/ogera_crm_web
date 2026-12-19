# Signed-out redirect when the stored session has no name

## What changed
- `src/context/AuthContext.tsx`: a stored session whose user has no name (missing or blank) is now treated as signed out, the same way an old session without a company already is.
- `src/components/AuthGate.tsx` (new): client component that renders nothing while the session loads, and sends users with no token to `/` (the login page).
- `src/app/dashboard/layout.tsx`: wraps the sidebar and main content in `AuthGate`, so every dashboard page is covered.

Before this, a session without a name rendered the dashboard with the navbar showing a placeholder ("Ogera user" / "Staff") instead of the signed-in person.

## Access / data impact
None to roles or data. Only the browser's stored session is affected: a session without a name must sign in again.

## Verification
- `vitest run tests/dashboard tests/components/employees-page.test.tsx`: 32 of 32 passed, run against a dead local API address.
- `tsc --noEmit` and ESLint on the changed files: no new issues (existing errors in untouched code only).
- Not run in the browser: the redirect was not exercised against a live dev server with a nameless session.

## Known issues or not done yet
- The navbar fallback text ("Ogera user" / "Staff") is still in `src/components/NavbarUserSection.tsx`; it is now only reachable mid-session.
- Login page behaviour for a nameless stored session was not checked in a browser.
