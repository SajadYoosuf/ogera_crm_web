# Phase 8 — Tags (Frontend)

**Date**: 2026-11-29
**Linked backend note**: `ogera_crm_backend-leads/docs/changes/2026-11-29-whatsapp-phase8-tags.md`

## What changed

### New files
- `src/features/tags/api/tags.ts` — TypeScript types (`Tag`, `TagsResponse`, `TagCreateInput`, `TagUpdateInput`) + API functions using `apiCall`.
- `src/features/tags/hooks/useTags.ts` — hook with `create`, `update`, `remove` mutations that update local state optimistically.
- `src/features/tags/components/TagManager.tsx` — settings panel: colour-coded chip list, inline create form with 8 preset colour swatches, live preview chip, delete confirmation modal.
- `src/features/tags/components/TagPicker.tsx` — inline tag picker for lead/contact detail: shows current tags, dropdown to toggle any tenant tag, closes on outside click.

### Modified files
- `src/components/settings/SettingsView.tsx` — added "Tags" tab (module: `team`, tag icon); renders `TagManager`.
- `src/features/broadcasts/api/broadcasts.ts` — `AudienceType` gains `"by_tag"`; `BroadcastCreateInput` gains `tag_id?`.
- `src/features/broadcasts/components/BroadcastWizard.tsx` — Step 2 shows all three audience options; `by_tag` renders a tag select dropdown; Step 3 summary shows the tag name; "Next" is disabled when `by_tag` is chosen without a tag.
- `src/features/leads/components/LeadDetailModal.tsx` — added a Tags section at the bottom of the Details panel; uses `TagPicker` (readOnly while editing the lead form).
- `src/features/contacts/components/ContactDetailModal.tsx` — added a Tags section below the contact details; uses `TagPicker`.

## Verification

- `npx tsc --noEmit` — zero errors.
- Visual testing not performed (dev server not started).

## Known issues / not done yet

- No unit tests for tag hooks or components.
