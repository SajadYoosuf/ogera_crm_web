# Pipeline: sale prompt on Won (FE-34 to FE-37)

Change note: docs/changes/2026-12-01-pipeline-sale-prompt.md (web). Backend side: `ogera_crm_backend-leads/docs/changes/2026-12-01-pipeline-sale-prompt.md`.

## What changed

- **FE-34** After a contact moves to `won`, a modal asks "Create sale for {name}?" with "Create sale" and "Later". This applies to a drag on the pipeline board (`features/contacts/PipelineView.tsx`) and to the stage dropdown in the contact modal (`features/contacts/components/ContactPipelineBar.tsx`). Both use the new `features/contacts/components/SalePromptModal.tsx`. Triggered by `sale_prompt` in the move response.
- **FE-35** "Create sale" goes to `/dashboard/sales/new?contactId=…&source=pipeline`. `NewSaleView` then loads `GET /contacts/{id}/sale-prefill` (new helper `getSalePrefill` in `features/sales/api/sales.ts`) and fills the phone, the source, the items (only active products, at the current offer-or-list price) and the sale notes (product notes from the contact's lines).
- **FE-36** The pipeline card shows a "Sale pending" badge when `sale_pending` is true (`features/contacts/components/PipelineCard.tsx`). "Later" just closes the modal.
- **FE-37** The prompt only appears on the move that lands on Won. The backend returns `sale_pending` as false once a sale exists after the Won row, so the badge clears.
- Types: `setContactStage` now returns `ContactStageMoveResult`. `PipelineContact` and `ApiContact` gain `sale_pending`.

## Access / data impact

- No change to who can see or sell what. Prefill uses the same contact visibility as the backend.

## Verification

- `npx tsc --noEmit`: no errors in `src/` or `tests/` (the remaining output is stale `.next/` type noise that was already there).
- `npx vitest run tests/contacts tests/sales`: 37 of 37 pass. The pipeline-view test mock was updated to return the new move result.
- `npx eslint` on the changed files: no findings. The repo has existing findings in other files (`BulkAssignModal.tsx`, `ContactImportModal.tsx`, `useContactEditor.ts`, `ContactsView.tsx`) that are not part of this change.
- Not run: a browser check of the modal and prefilled form. It needs the backend, which points at the live database.

## Known issues or not done yet

- Not committed.
- The prefill applies the current price, not the price at the time the product was attached (the backend keeps a snapshot on the contact's line, but the sale-prefill endpoint returns today's price, as BE-24 asks).
- Prefilled product notes go into the sale's notes field, because a sale line has no notes column.
