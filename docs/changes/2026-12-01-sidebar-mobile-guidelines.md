# Sidebar mobile fixes and web interface guideline pass (2026-12-01)

## What changed
- `src/components/DashboardSidebar.tsx`
  - Mobile drawer height uses `h-dvh` instead of `h-screen`. On mobile browsers `100vh` ran past the visible area, which hid the footer and Log Out button.
  - Closed drawer on mobile is `invisible` (removed from the tab order). Visibility is included in the transition.
  - Nav links, Log Out, hamburger and close buttons are 44px tall on mobile (40px on desktop for links and Log Out).
  - Visible `focus-visible` outlines on nav links, buttons and the collapse handle.
  - Reduced-motion support (`motion-reduce:transition-none`). `transition-all` on the hamburger and close buttons replaced with the properties they animate.
  - Labels: `aside` "Main navigation", `nav` "Primary", hamburger `aria-expanded` and `aria-controls`.
  - Label changed from "Log out" to "Log Out" (Title Case for buttons, per the guideline summary).
- `src/app/dashboard/layout.tsx`
  - "Skip to content" link as the first focus stop; `<main id="main-content" tabIndex={-1}>`.

## Access / data impact
None. No role, API or data changes.

## Verification
- `npx eslint` on both files: no errors (one existing warning, unused `SessionUser`).
- `npm run build`: passes.
- Not verified in a browser at 375px. The browser pane was signed out, so the dashboard could not be opened. The earlier sign-out fix was confirmed by the user on their own device.

## Known issues or not done yet
- `src/features/whatsapp-inbox/WhatsAppInboxView.tsx` uses `h-screen` with `pt-16` on mobile. It probably scrolls about 64px too far. Not changed (not tested).
- `env(safe-area-inset-*)` padding is inactive because the app does not set `viewport-fit=cover`. Not changed (changes every page).
- The mobile drawer does not trap focus when open.
