# WhatsApp Embedded Signup v4 — frontend

**Date:** 2026-11-29
**Branch:** feat/multi-tenant-frontend-support
**Related backend note:** `ogera_crm_backend-leads/docs/changes/2026-11-29-whatsapp-embedded-signup-v4.md`

## What changed

### `src/features/whatsapp/api/config.ts`
Added `embeddedSignupConnect(token, code)` — `POST /whatsapp/config/embedded-signup`.

### `src/components/settings/WhatsAppTab.tsx`
- Added `useRef` import.
- Added `embeddedSignupConnect` import.
- Added `META_APP_ID` and `META_ES_CONFIG_ID` constants (read from `NEXT_PUBLIC_META_APP_ID` / `NEXT_PUBLIC_META_ES_CONFIG_ID`).
- Added `Window.FB` type declaration for the Facebook JS SDK.
- Added `busy === "es"` state to the existing busy union.
- Added `fbSdkLoaded` ref to track whether the FB SDK has been injected.
- Added `loadFbSdk(onReady)` helper: injects `connect.facebook.net/en_US/sdk.js` once and calls `FB.init()` when ready.
- Added `connectViaFacebook()`: calls `FB.login()` with the ES config id and `response_type: "code"`, then sends the code to `POST /whatsapp/config/embedded-signup` and updates the config state.
- Added `esAvailable` flag (true when both env vars are present).
- Added a "Connect with Facebook" button (Meta blue) to the Connection panel; visible when `canEdit && esAvailable`.
- When `esAvailable`, the Credentials panel is wrapped in a `<details>` block and collapsed by default (the user can expand it with an "Advanced: enter credentials manually" link above). When ES is not available, the panel is always open as before.

## Access / data impact

No schema change. The button is only visible to roles with `whatsapp_settings u` permission.

## Verification

- `npx tsc --noEmit` — passed clean after all changes.
- Code logic reviewed manually.
- Not run end-to-end in a browser (requires a live Meta App with Embedded Signup and env vars set).

## Known issues / not done yet

- The Meta FB SDK dialog is a popup; some browsers block popups from non-click events. The button click directly opens the popup so this should be fine in practice.
- ES flow requires the app to be in production mode or the user to have a developer/tester role on the Meta app before App Review.
