# WhatsApp Phase 7 — Broadcasts (Frontend)

**Date**: 2026-11-29
**Linked backend note**: `ogera_crm_backend-leads/docs/changes/2026-11-29-whatsapp-phase7-broadcasts.md`

## What changed

### New files
- `src/features/broadcasts/api/broadcasts.ts` — TypeScript types (`Broadcast`, `BroadcastRecipient`, `BroadcastListResponse`, `BroadcastRecipientsResponse`, `BroadcastCreateInput`, `BroadcastStatus`, `AudienceType`, `RecipientStatus`) + API functions (`listBroadcasts`, `getBroadcast`, `getBroadcastRecipients`, `createBroadcast`, `resumeBroadcast`, `cancelBroadcast`).
- `src/features/broadcasts/hooks/useBroadcasts.ts` — React hook: loads paginated broadcast list, exposes `items, total, page, setPage, pageSize, isLoading, error, reload`.
- `src/features/broadcasts/components/BroadcastWizard.tsx` — 3-step modal wizard:
  - Step 1: select an APPROVED template (fetched from backend), preview body text.
  - Step 2: pick audience (`all_leads` / `all_contacts`), fill template variable params (extracted from `body_text` via `\{\{(\d+)\}\}`).
  - Step 3: name the broadcast, review summary, submit.
- `src/features/broadcasts/components/BroadcastDetailModal.tsx` — detail modal with live-polling progress (5 s interval while `status === "sending"`): status pill, progress bar, 4 stat tiles (Sent/Delivered/Read/Failed), Pause/Resume buttons, recipient list (up to 50).
- `src/app/dashboard/broadcasts/page.tsx` — list page: table of broadcasts with status badge, mini progress bar, pagination; "+ New Broadcast" button (gated on `whatsapp_settings c` permission); click row opens detail modal.

### Modified files
- `src/components/DashboardSidebar.tsx` — added "Broadcasts" nav item (SVG send icon, `headOnly: true`, after the WhatsApp inbox entry).

## Access / data impact

- "+ New Broadcast" button is only shown to users whose `permissions.whatsapp_settings` includes `"c"`.
- No local state changes persist; all data is fetched from the backend API.

## Verification

- `npx tsc --noEmit` — zero errors after fixing `template.body` → `template.body_text` in `BroadcastWizard.tsx`.
- Visual/interactive testing not performed (dev server not started). The wizard, detail modal and list page were reviewed for correctness by reading the code.
- Responsive layout: table columns hidden at smaller breakpoints (`hidden sm:table-cell`, `hidden md:table-cell`, `hidden lg:table-cell`); modals use `max-h-[90dvh]` with internal scroll.

## Known issues / not done yet

- Tag-based audience (`by_tag`) deferred to Phase 8.
- Broadcast list does not auto-refresh; the user must navigate away and back (or trigger `reload` via wizard/detail actions).
