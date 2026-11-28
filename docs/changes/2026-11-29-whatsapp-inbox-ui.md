# WhatsApp Inbox UI — Phase 3b

**Date:** 2026-11-29  
**App:** ogera_crm_web  
**Linked backend note:** `ogera_crm_backend-leads/docs/changes/2026-11-29-whatsapp-conversations.md`

---

## What changed

### New packages
Ten packages added to `package.json`:
`@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`,
`date-fns`, `linkify-react`, `linkifyjs`, `sonner`, `tw-animate-css`.

### Third-party notices
`THIRD_PARTY_NOTICES.md` — documents MIT attribution for wacrm (© 2026 Arnas Donauskas)
and shadcn/ui UI primitives used in this feature.

### Theme layer (`src/features/whatsapp/ui/`)
- `wa-theme.css` — introduces a `.wa-theme` CSS wrapper that maps `--wa-*` custom properties
  to Ogera's existing green token values (`--primary`, `--background`, etc.) without overwriting
  them globally. Contains `@theme inline` Tailwind mappings so wacrm's utility classes
  (`bg-primary`, `text-muted-foreground`, etc.) resolve to Ogera's colours inside `.wa-theme`.
- `shadcn-tailwind.css` — shadcn/ui base CSS (MIT, copied from wacrm).
- `font.ts` — exports `waFont = DM_Sans(...)` for portaled popup elements.
- `button.tsx`, `badge.tsx`, `input.tsx`, `scroll-area.tsx`, `dropdown-menu.tsx`,
  `utils.ts` — UI primitives ported from wacrm (MIT, adapted to add `wa-theme` class and
  `waFont.className` to portaled popups).
- `src/app/globals.css` — added `@import "../features/whatsapp/ui/wa-theme.css"` after the
  Tailwind import.

### Colour decisions (from approved `theme-map.md`)
- Primary green: `#0e7a4f`
- Background: `#f3f6f4`
- Link colour: `#1565D8` / `#1D5BBF` (hover) for customer messages
- Read-tick blue: `#1565D8`
- Body-coloured contact names
- DM Sans font for portaled dropdowns
- Doodle SVG recoloured to `#8A8F9C`

### Adapter layer (`src/features/whatsapp-inbox/components/`)
New files bridge Ogera's API shape to wacrm component expectations:
- `types.ts` — `Conversation`, `Message`, `MessageReaction`, `ConversationStatus`, `MessageStatus`
- `adapt.ts` — `utc()`, `toConversation()`, `toMessage()`, `byNewest()`
- `i18n.ts` — `useTranslations(namespace)` stand-in (reads static `strings.json`)
- `strings.json` — wacrm's English copy for all inbox namespaces
- `inbox-filters.ts` — `applyInboxFilter`, `isAwaitingReply`, `isWindowClosing`, `parseInboxFilter`

### Ported UI components (`src/features/whatsapp-inbox/components/`)
All rewritten against Ogera types (not direct copies); MIT attribution in file headers:
- `conversation-list.tsx` — sidebar list; tag/company filters deferred to Phase 8
- `linkify-text.tsx` — linkifies plain text in bubbles
- `message-media.tsx` — `MediaUnavailable` placeholder (file display deferred to Phase 5)
- `reply-quote.tsx` — quoted-message display
- `message-reactions.tsx` — reaction display-only (toggling own reaction deferred to Phase 4)
- `message-bubble.tsx` — individual message bubble (template header/footer/AI badge removed)
- `message-actions.tsx` — "Copy text" only (reply/react deferred to Phase 4)
- `message-thread.tsx` — main thread column, status/assign controls in header

### API layer (`src/features/whatsapp-inbox/api.ts`)
Full rewrite: defines `ApiConversation`, `ApiMessage`, `ApiConversationPage`, `ApiMessagePage`
types and all API functions (`listConversations`, `getConversation`, `listMessages`, `sendMessage`,
`markRead`, `setConversationStatus`, `assignThread`, `getInboxUnreadCount`, `assignConversation`).
`getInboxUnreadCount` now hits `/whatsapp/conversations/unread-count`.

### New top-level feature files (`src/features/whatsapp-inbox/`)
- `ReplyBox.tsx` — text/template composer; template tab requires explicit user navigation to send
  a template (never sends or creates a template without deliberate action; template name and params
  are free-text fields the agent fills manually)
- `ContactInfoPanel.tsx` — right panel for contact-only conversations
- `ConversationPane.tsx` — wires `MessageThread` to `useThread`; handles mark-read-on-view,
  status change, assign; uses ticking `useState(() => Date.now())` + `setInterval` for the
  24-hour window calculation (not `Date.now()` during render, per ESLint rule)
- `WhatsAppInboxView.tsx` — full page layout; `?conversation=`, `?lead=`, `?contact=` deep links

### Hooks (`src/features/whatsapp-inbox/hooks/`)
- `useConversations.ts` — polling list; delta poll via `updated_since`, full reload every 12th tick
- `useThread.ts` — polling thread; `loadOlder` pagination via `before_id`

### Asset
- `public/inbox-doodle.svg` — empty-state doodle recoloured from wacrm's `#64748b` to `#8A8F9C`

### Notification bell
`src/features/notifications/NotificationBell.tsx` — added handling for `whatsapp_inbound`
notifications where `entity_type === "contact"`, routing to
`/dashboard/whatsapp-inbox?contact=${n.entity_id}`.

### Deleted (superseded)
Old top-level `ConversationList.tsx` and `MessageThread.tsx` in `src/features/whatsapp-inbox/`
removed; replaced by `components/conversation-list.tsx` and `components/message-thread.tsx`.

### Tests
- `tests/whatsapp-inbox/conversation-list.test.tsx` — rewritten for new `ConversationList` props
- `tests/leads/whatsapp-inbox-and-roles.test.tsx` — rewritten; added `adapt` and `ReplyBox` suites

---

## Access / data impact

No schema changes. This feature calls the Phase 3a backend endpoints:
`GET /whatsapp/conversations`, `GET /whatsapp/conversations/{id}/messages`,
`POST /whatsapp/conversations/{id}/send`, `POST /whatsapp/conversations/{id}/read`,
`PATCH /whatsapp/conversations/{id}`, `GET /whatsapp/conversations/unread-count`.

Role visibility follows the backend rules: admin/manager see all conversations;
other roles see only conversations linked to leads or contacts they own.

**Standing constraint honoured:** The `ReplyBox` template tab lets an agent manually type a
template name and comma-separated params. No template is created, sent or submitted without the
agent deliberately completing that form and clicking Send. No template state is auto-populated,
auto-sent or persisted anywhere by this UI.

---

## Verification

- `npx tsc --noEmit` → clean (0 errors)
- `npx eslint` on all new/changed files → clean (0 warnings, 0 errors; fixed one
  `react-hooks/purity` violation in `ConversationPane.tsx`)
- `npx vitest run` (full suite) → **25 test files, 212 tests, all passed**
- `npm run build` → clean; `/dashboard/whatsapp-inbox` appears as a valid static route
- Browser: app loads and login guard redirects correctly; authenticated end-to-end flow not
  verified in this session (requires a live backend with WhatsApp credentials)

---

## Known issues / not done yet

- **Phase 4 (reply/react actions):** Reply-to-message and add-reaction are UI stubs only.
- **Phase 5 (media display):** Image/document/audio bubbles show `MediaUnavailable` placeholder.
- **Phase 8 (tag filters):** Tag and company filters in the conversation list are removed pending
  the tags feature.
- **Responsive check:** Layout uses wacrm's existing `hidden lg:flex` / `flex` responsive
  patterns. Detailed phone/tablet testing not done in this session.
- **Authenticated browser verification:** End-to-end UI test requires a live backend with
  WhatsApp credentials configured; not run in this session.
