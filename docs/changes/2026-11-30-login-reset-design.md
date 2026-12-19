# Login and reset password: design guidelines pass (web)

Date: 2026-11-30
Cross-app note: none. The backend is not changed.

## What changed

Applied the web interface design guidelines (`.claude/skills/design-guidelines-skill`) to the login page and the forgot/reset password flow.

- `src/app/page.tsx` (login)
  - Heading "Welcome Back!" (Title Case).
  - Offline: the submit button stays enabled. Pressing it, or Enter, focuses the offline warning and sends no request. The warning is now `role="alert"` with `tabIndex={-1}`.
  - Empty email or password: focus moves to the first empty field.
  - Busy submit button shows a small spinner beside its label.
- `src/app/forgot-password/page.tsx` (reset flow)
  - Headings and buttons in Title Case: "Reset Your Password", "Send Code", "Try Again", "Check Your Email", "Resend Code", "Start Again", "Create a New Password", "Password Updated".
  - Ellipsis character in loading labels ("Sending…", "Verifying…", "Resetting…") and the email placeholder.
  - Email step: submit stays enabled. An empty email shows an inline error and focuses the field, instead of silently disabling the button.
  - Reset step: when validation fails, focus moves to the first invalid password field.
  - Busy buttons show the spinner.
- `src/app/globals.css`
  - `.login-spinner` (reduced-motion safe).
  - Focus-visible rings on the OTP boxes, the text buttons and the back links.
  - Stronger hover and active states on submit, text buttons and the eye toggle.
  - 44px minimum tap height on text buttons and back links.
- `e2e/forgot-password.spec.ts`: selectors updated to the new labels. API message strings are unchanged.

Only this change's hunks are in this commit. `src/app/page.tsx` and `src/app/globals.css` also hold uncommitted work from other sessions (the removed "web access not permitted" panel and its styles, the eye-button `onMouseDown` change, and `.login-eye` positioning). Those were left out and are still unstaged in the working tree.

## Access / data impact

- None. No API, auth or role changes. The sign-in request is still sent only when online.

## Verification

- ESLint: clean on `src/app/page.tsx` (checked against the staged blob) and `src/app/forgot-password/page.tsx`.
- `tests/components/otp-input.test.tsx`: 4 passed (Vitest).
- `tsc --noEmit`: no errors in `src/`. One error in a generated `.next/` file that refers to a missing `broadcasts` page, present before this change.
- Browser pane on the dev server at `localhost:3000`: `/forgot-password` renders with the new labels and returns 200. Submitting an empty email shows the inline error and focuses the field. `/` returns 200.
- Not run: the Playwright specs (`e2e/forgot-password.spec.ts` and the rest). Playwright's web server could not start because another dev server already owned port 3000. The updated selectors are unverified until the specs run.
- Not run: the offline path in a real browser. It is covered only by reading the code.

## Known issues or not done yet

- Run `npx playwright test e2e/forgot-password.spec.ts` on a clean server to confirm the updated selectors.
- Offline behaviour (button focuses the warning, no request sent) needs a manual check with the network disabled.
- The uncommitted hunks in `src/app/page.tsx` and `src/app/globals.css` belong to other work and need their own commit.
- Reset page title is the layout's "Ogera CRM"; page-specific titles would need a server layout or metadata export, since these pages are client components.
- No skip-to-content link on the auth pages.
