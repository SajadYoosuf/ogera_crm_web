# Contact modal: fewer requests and lighter refresh after a stage move

**Date:** 2026-12-03
**Backend note:** the slow-load causes on the server side (missing `contact_field_definitions` table in the `ventino` schema, and the `/notifications/stream` timeouts) are not fixed here. See the backend change notes when they are written.

## What changed

- `src/features/contacts/api/contacts.ts`: `listPipelineStages` now caches the stage list per token and contact type. A failed request is not cached. New export `clearPipelineStageCache()`.
- `src/features/settings/api/pipelineSettings.ts`: create, update, delete and reorder of pipeline stages clear the cache, so the pipeline picks up Settings changes.
- `src/features/contacts/components/ContactPipelineBar.tsx`:
  - The stage list is no longer refetched after every move. Only the contact's own stage is fetched on open.
  - After a successful move the bar shows the chosen stage directly, without a `GET /contacts/{id}/stage`.
- `src/features/contacts/components/ContactDetailModal.tsx`:
  - Activity and follow-ups come from one `GET /contacts/{id}/interactions` call, split by `kind`. This replaces two calls (`?kind=log` and `?kind=task`).
  - A stage move reloads only the timeline (`timelineKey`). Activity saves, follow-up changes, product changes and deletes still reload the lists, products and timeline, as before.
- `tests/contacts/pipeline-stage-cache.test.ts` (new): cache hit, per-token and per-type keys, cache clear, and no caching of failures.

## Access / data impact

None. No endpoint, permission or data shape changed. The backend is unchanged.

## Verification

- Ran: `npx vitest run tests/contacts` (7 files, 53 tests) and the new cache test (3 tests), all passing.
- Ran: `npx eslint` on the four changed source files, clean.
- Ran: `npx tsc --noEmit`. The errors shown are pre-existing: generated `.next/types` route errors, and a `ContactStageMoveResult` fixture in `tests/contacts/pipeline-view.test.tsx` that lacks `quotation_prompt`. None come from these edits.
- Not run: the app in the browser against the live backend. The request counts per modal open are inferred from the server log and the code, not measured in the browser.

## Known issues or not done yet

- The modal's "Stage" row in the Details tab still reads `contact.stage` from the list the modal was opened from, so it can show the old stage until the list reloads. This was already true before this change.
- The stage cache is per browser session (in memory). A change made in another browser shows up after a page reload.
- Not committed. The web repo has uncommitted changes in unrelated files (`PageHeader.tsx`, `Card.tsx`, `auth.ts`, `.vercel/project.json`), which were left alone.
