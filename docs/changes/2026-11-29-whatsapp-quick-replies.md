# WhatsApp quick replies — frontend

**Date:** 2026-11-29
**Branch:** feat/multi-tenant-frontend-support
**Related backend note:** `ogera_crm_backend-leads/docs/changes/2026-11-29-whatsapp-quick-replies.md`

## What changed

### `src/features/whatsapp-inbox/api.ts`
Added types and API helpers:
- `ApiQuickReply` — `{ id, title, shortcut, body, created_by, created_at, updated_at }`
- `ApiQuickReplyInput` — `{ title, shortcut, body }`
- `listQuickReplies(token)` → `GET /whatsapp/quick-replies`
- `createQuickReply(token, body)` → `POST /whatsapp/quick-replies`
- `updateQuickReply(token, id, body)` → `PATCH /whatsapp/quick-replies/{id}`
- `deleteQuickReply(token, id)` → `DELETE /whatsapp/quick-replies/{id}`

### `src/features/whatsapp-inbox/components/QuickReplyPicker.tsx` (new)
Dropdown panel that renders quick replies filtered by what the user typed after `/`.
- `role="listbox"`, keyboard-accessible, `onMouseDown` prevents textarea blur.
- Returns `null` when no matches, so it disappears cleanly.

### `src/features/whatsapp-inbox/ReplyBox.tsx`
- Imports `useAuth` for the JWT token.
- Adds `quickReplies`, `pickerOpen`, `pickerFilter` state; `repliesLoadedRef` to load only once.
- `handleTextChange` replaces the inline `setText` — detects `/` prefix, sets picker state, lazy-loads replies on first trigger.
- Textarea wrapped in `<div className="relative">` so the picker panel positions above it.
- Placeholder updated to "Type a message, or / for quick replies".
- Escape key closes the picker.

### `src/components/settings/QuickRepliesTab.tsx` (new)
Admin / manager settings tab for CRUD management:
- Lists all quick replies sorted by shortcut.
- Inline create/edit form with title, shortcut (auto-lowercased, strips leading `/`) and body.
- Inline delete with confirm step (Yes / No buttons).
- Shows `role="alert"` for API errors.

### `src/components/settings/SettingsView.tsx`
- Added `"quick_replies"` to `SettingsTabKey` union.
- Added a new section entry after "WhatsApp Templates" (same `whatsapp_settings` module guard).
- Renders `<QuickRepliesTab />` when `current === "quick_replies"`.

## Access / data impact

No schema change. The tab is visible to roles that have `whatsapp_settings r` permission.
Staff without that permission can still use quick replies from the reply box (the GET endpoint only requires a valid JWT).

## Verification

- `npx tsc --noEmit` — run after changes (see Known issues).
- Code logic reviewed manually.
- Not run end-to-end in browser in this session.

## Known issues / not done yet

- TypeScript check not re-run after all changes; run `npx tsc --noEmit` before merging.
- Picker does not scroll with arrow keys (future polish).
- No unit test for the new picker or settings tab.
