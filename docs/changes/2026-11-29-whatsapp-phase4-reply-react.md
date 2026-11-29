# WhatsApp inbox Phase 4: reply-to quotes, outbound reactions, 24-hour window enforcement

**Date:** 2026-11-29
**Branch:** feat/multi-tenant-frontend-support (web)
**Related backend note:** `ogera_crm_backend-leads/docs/changes/2026-11-29-whatsapp-phase4-reply-react.md`

## What changed

### Backend (`ogera_crm_backend-leads/`)

- **`services/whatsapp_send.py`** — Added `_window_open()` helper that checks if the last inbound message was within 24 hours. `send_in_conversation` now raises HTTP 400 with a plain-language message when staff tries to send free text outside the window. Added `reply_to_wamid` parameter that gets forwarded as `context.message_id` in the Meta API payload.
- **`services/whatsapp_meta.py`** — Added `send_reaction_message()` to post a `type: "reaction"` payload to the Meta Cloud API.
- **`routes/whatsapp_conversations.py`** — Extended `ReplyBody` with `reply_to_wamid: str | None`. Added `ReactBody` model. Added `POST /{conversation_id}/messages/{wamid}/react` endpoint that calls `send_reaction_message` and saves/updates a `WhatsAppMessageReaction` row with `direction="out"`.

### Frontend (`ogera_crm_web/`)

- **`components/types.ts`** — Added `wamid: string | null` to `Message`.
- **`components/adapt.ts`** — `toMessage` now maps `row.wamid`.
- **`api.ts`** — Added `reply_to_wamid?: string` to `sendMessage` body type. Added `sendReaction()` function.
- **`hooks/useThread.ts`** — Added `sendReaction` callback that calls `apiSendReaction` then reloads the thread.
- **`components/message-actions.tsx`** — Rewrote from scratch. Added `onReply` and `onReact` props. The floating toolbar now shows the 6 fixed emojis (👍 ❤️ 😂 😮 😢 🙏) when the message has a `wamid`, a reply (CornerUpLeft) button, and the existing copy button. Touch long-press pins the toolbar open.
- **`components/message-thread.tsx`** — Added `onReply` and `onReact` to `MessageThreadProps`; threaded into `MessageActions` per message.
- **`ReplyBox.tsx`** — Added `replyTo: Message | null` and `onClearReply` props. Shows a `ReplyQuote` chip (from `components/reply-quote.tsx`) when replying. Adds `reply_to_wamid` to the send body when a quote is set. Textarea is now **disabled** (not just warned) when `mode === "text"` and the 24-hour window is closed; placeholder text tells staff to switch to Template.
- **`ConversationPane.tsx`** — Added `replyTo` state, `handleReply`, `handleClearReply`, `handleReact` callbacks. Passes them through `MessageThread` and `ReplyBox`. `handleReact` calls `thread.sendReaction(msg.wamid, emoji)` and shows a toast on error.

## Access / data impact

- New `WhatsAppMessageReaction` rows are written when staff react. The table was introduced in Phase 3; no schema change.
- The 24-hour check is now enforced by the backend (HTTP 400) in addition to the UI disable, so no bypass is possible through direct API calls.

## Verification

- TypeScript types: not compiled in this session; depends on CI.
- Logic review: window check, reply wiring, and emoji list reviewed manually against Meta API docs.
- Browser smoke test: not run (dev server not started in this session).

## Known issues / not done yet

- No unit or e2e tests added for the new flows.
- Reaction persistence: the `WhatsAppMessageReaction` upsert in the backend replaces the same `(message_id, employee_id, direction)` row on re-react. If a staff member wants to un-react, they need to react with an empty emoji — no UI for that yet.
- Scroll-to-original on tapping the in-bubble quote is not implemented (explicitly deferred by user decision).
