# WhatsApp screens: mobile and web design guidelines

Date: 2026-12-01
Scope: web only. The backend is unchanged.

## What changed

**WhatsApp inbox (`/dashboard/whatsapp-inbox`)**

- `src/features/whatsapp-inbox/WhatsAppInboxView.tsx`
  - Layout uses `h-dvh` on phones, so the mobile browser toolbar does not cut off the bottom.
  - New "Lead details" button (below xl). It opens the lead panel as a full-screen sheet with a Close button. Before this, phones and tablets could not reach lead details or the assignee control.
  - Back and Lead details buttons are 44px tall on phones.
- `src/features/whatsapp-inbox/MessageThread.tsx`
  - Inputs use 16px text on phones, so iOS does not zoom on focus.
  - Send button is 44px on phones and shows a spinner while sending.
  - Ctrl/Cmd+Enter sends from the message box.
  - Composer clears the iPhone home indicator (safe-area inset).
  - Mode tabs are 44px on phones. Empty thread explains how to start.
  - Send button and avatars use `#0E7A4B` instead of `#25D366` (white text on the old green failed contrast).
- `src/features/whatsapp-inbox/ConversationList.tsx`
  - Search box is 44px and 16px text on phones. Empty list has a next step and a "Clear search" action.
  - Rows have a minimum height and visible focus rings.
- `src/features/whatsapp-inbox/LeadInfoPanel.tsx`: phone link, assignee select and "Open lead" link are 44px on phones.
- `src/app/dashboard/whatsapp-inbox/page.tsx`: page title "WhatsApp".

**WhatsApp Settings (Settings > WhatsApp, Settings > WhatsApp Templates)**

- `src/components/settings/waControls.ts` (new): WhatsApp-only control styles. Kept separate from `ui.tsx`, which other settings tabs share.
- `WhatsAppTab.tsx`, `TemplatesTab.tsx`, `TemplateEditor.tsx`: 44px tap targets on phones, 16px input text on phones, visible focus rings, and secondary text `#6B7080` (was `#8A8F9C`, which is below AA contrast on white).

## Access / data impact

None. No API, role or data change. The Lead details sheet shows the same panel the xl layout already showed, to the same roles.

## Verification

- `tsc --noEmit`: no errors in `src/`. (Errors in generated `.next/` files are stale build output and are not from this change.)
- `eslint` on the changed files: clean.
- `vitest run tests/whatsapp-inbox`: 6/6 pass.
- Full `vitest run tests`: 233/234 pass. The failure is `tests/components/lead-settings-tabs.test.tsx` (tab visibility by role). These changes do not touch `SettingsView` or tab visibility.
- Not run: visual check in the browser. The inbox and Settings need a signed-in session against the live backend, and the dev server on port 3000 was already in use.

## Known issues or not done yet

- Draft message text is lost when switching conversations. Not addressed.
- The Send button is disabled while the message is empty, as before. The guideline says to keep submit enabled. Left as is.
- The shared `ui.tsx` button and input styles still have the old tap sizes. Other settings tabs are not changed.
