# WhatsApp inbox Phase 5: media display

**Date:** 2026-11-29
**Branch:** feat/multi-tenant-frontend-support
**Related backend note:** `ogera_crm_backend-leads/docs/changes/2026-11-29-whatsapp-phase5-media.md`

## What changed

### `src/features/whatsapp-inbox/api.ts`
`ApiMessage` now has `media_url: string | null` — the public Hostinger URL once
the backend has cached the file, or `null` while caching is pending.

### `src/features/whatsapp-inbox/components/types.ts`
`Message` now has:
- `media_url: string | null`
- `media_filename: string | null`

### `src/features/whatsapp-inbox/components/adapt.ts`
`toMessage` maps `row.media_url` → `media_url` and `row.media_filename` → `media_filename`.

### `src/features/whatsapp-inbox/components/message-media.tsx`
Added `MediaDisplay` component (keeps the existing `MediaUnavailable` for the null-url state):
- `url=null` → `MediaUnavailable` placeholder (spinner-like loading/error state).
- `contentType="image"` → `<img>` with `max-h-64 object-cover rounded-lg`.
- `contentType="audio"` → `<audio controls>`.
- `contentType="video"` → `<video controls max-h-64 rounded-lg>`.
- `contentType="document"` or unknown → download link with `FileDown` icon and filename.

### `src/features/whatsapp-inbox/components/message-bubble.tsx`
`MessageContent` now uses `MediaDisplay` instead of `MediaUnavailable` for
`image`, `video`, `audio`, and `document` content types.

### `tests/leads/whatsapp-inbox-and-roles.test.tsx`
Added `media_url: null` to the `apiMsg` test fixture to satisfy the updated `ApiMessage` type.

## Access / data impact

No schema or API route changes on the web side. The existing 10-second `useThread` poll
means media appears within ~10 seconds of the backend caching it.

## Verification

- `npx tsc --noEmit` → clean (0 errors).
- Code logic reviewed manually.
- Authenticated end-to-end browser test not run (requires a live backend with WhatsApp
  credentials and Hostinger env vars configured).

## Known issues / not done yet

- When `media_url` is null the bubble shows `MediaUnavailable` (the same `ImageOff` icon
  used before Phase 5). A spinner or "loading" label could be added in a future polish pass.
- Large video files play inline; a poster image or thumbnail would improve the experience.
- Phase 8 (tag filters): still deferred.
