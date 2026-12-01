# Pipeline: cards open the contact modal, shared contact actions, board scroll fix

Phase 1 of the pipeline modal work. Frontend only; no backend change, no endpoints, no migrations.
Backend counterpart: none for this phase.

## What changed

- **Cards open the detail modal** (`src/features/contacts/PipelineView.tsx`). Clicking a card on the Pipeline board
  opens the existing `ContactDetailModal` unchanged. The card's contact is converted with `fromApi`, since the
  board's list rows are the raw `ApiContact` records.
- **Shared contact actions** (new `src/features/contacts/hooks/useContactActions.ts`). Wraps `useContactEditor` and adds
  the detail-modal state (`openDetail`, `closeDetail`, `editFromDetail`, `deleteFromDetail`). Edit, delete and the
  row-menu delete all come from this one hook on both the Contacts page and the Pipeline page.
- **Shared dialogs** (new `src/features/contacts/components/ContactDialogs.tsx`). Holds the detail modal, the add / edit
  form and the delete confirmation, moved out of `ContactsView.tsx` without changing their markup. Both pages render
  `<ContactDialogs actions={...} lookups={...} />`.
- **Helpers moved to `src/features/contacts/utils.ts`**: `typeTone` (type badge colours), now shared by the table and
  the dialogs. `INPUT_CLS` now lives in `ContactDialogs.tsx`, as it is used only there.
- **Board layout** (`PipelineView.tsx`, `components/PipelineBoard.tsx`, `components/PipelineColumn.tsx`): the board area
  is `flex min-h-0 flex-1 flex-col`; the board row is `h-full min-h-0`; each column is `h-full overflow-y-auto`.
  The inner card list no longer has its own scroll.
- **Board refresh after the modal**: closing the detail modal reloads the board quietly (`load(tab, { silent: true })`),
  so no spinner flashes. This covers every change made inside the modal: stage moves, activities, follow-ups, edits
  and deletes. Closing with no change also reloads; this is simpler than tracking whether anything changed.
- **ContactsView** (`src/features/contacts/ContactsView.tsx`): row click and row-menu edit use the shared actions. Its
  list refresh on close also runs when the detail modal closes, through the same hook.

## Access / data impact

- None. The modal and its actions use the same endpoints and role rules as the Contacts page.

## Verification

- `npx tsc --noEmit`: no errors in `src/`, `tests/` or `e2e/`. The only output is stale generated files under `.next/`.
- `npx eslint src/features/contacts`: no new findings. Pre-existing ones remain (`BulkAssignModal.tsx` set-state-in-effect
  error; unused `useEffect`, `useRef`, `hasFilters` in `ContactsView.tsx`; hook-deps warnings in `ContactImportModal.tsx`
  and `useContactEditor.ts`).
- `npx vitest run tests/contacts/pipeline-view.test.tsx`: 3 of 3 pass. The test now mocks `next/navigation` and the full
  `useContactLookups` shape, because the board now mounts the shared editor.
- Not run: a browser check of the board and modal (needs a signed-in session against the backend), the full `npm test`
  (memory note: unmocked calls reach the live API), and the Playwright suite.

## Known issues or not done yet

- The column header scrolls away with its cards, since the column itself is the scroll container. Making the header
  sticky needs a separate wrapper; not done.
- Not committed. Commit with the existing uncommitted contacts and pipeline work after review.
