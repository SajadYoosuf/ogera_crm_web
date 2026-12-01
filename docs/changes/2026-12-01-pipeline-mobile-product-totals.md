# Pipeline: mobile layout and product amounts

Backend counterpart: [ogera_crm_backend-leads/docs/changes/2026-12-01-contact-list-product-totals.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-01-contact-list-product-totals.md)

## What changed
- **Mobile layout** (`src/features/contacts/PipelineView.tsx`, `components/PipelineTabBar.tsx`, `components/PipelineFilterBar.tsx`, `components/PipelineBoard.tsx`, `components/PipelineColumn.tsx`, `components/PipelineCard.tsx`):
  - The header starts below the fixed menu button (`pt-16` under `lg`), so the "Pipeline" title is no longer covered.
  - Tabs take the full width and have 44px touch targets on phones.
  - Filters: search (16px text, so iOS does not zoom) and date take a full row; the pickers share two columns. From `sm` up they sit in one wrapping row, as before.
  - Stage columns are 78vw wide on phones and snap one at a time.
  - Cards use explicit transition properties (no `transition-all`) and respect reduced motion.
- **Product amounts** (`src/features/contacts/hooks/usePipelineProductTotals.ts`, `api/contacts.ts`):
  - Each card shows how many products the contact has and their total, read from the `products_count` and `products_total` fields that `GET /contacts` now returns.
  - Each stage header shows "Needed ₹X": the sum of those totals for the contacts in that stage.
  - The count row shows "Needed ₹X" for the whole board.
  - The board makes no extra requests for products. Totals are converted to paise (integers) before summing.

## Access / data impact
- Read-only. The new fields are returned to anyone who can already list contacts. No writes.

## Verification
- `tsc --noEmit`: no errors in `src/` (only stale generated `.next/` types report errors).
- `eslint` on the changed files: clean.
- `vitest run tests/contacts`: 22/22 pass.
- Not verified in a browser: the authenticated pipeline could not be reached from the preview pane (sign-in needed), so the mobile layout has not been screenshot-checked.

## Known issues or not done yet
- The "Needed" amount is the total quoted value (quantity × price snapshot) of products attached to contacts in each stage. If it should mean something else (target value, or offer price only), change the backend sum and the labels.
- Not committed. The web repo has unrelated uncommitted changes from other work.
