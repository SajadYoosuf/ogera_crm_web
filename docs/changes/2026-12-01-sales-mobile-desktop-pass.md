# Sales screens: mobile and desktop pass

Change note: this file. Builds on [2026-12-01-sales-module.md](2026-12-01-sales-module.md), [2026-12-01-sales-register-list.md](2026-12-01-sales-register-list.md) and [2026-12-01-sales-new-form.md](2026-12-01-sales-new-form.md). No backend change.

## What changed

Layout and touch fixes across every sales screen, checked against `.claude/skills/design-guidelines-skill/SKILL.md`. No change to data, API calls or access rules.

- `src/features/sales/SalesView.tsx` (register): filters are two columns on phones; the search and clear-filter rows span both. Pagination buttons and the page-size select are 44px on phones. Table headers and "Rows per page" no longer wrap.
- `src/features/sales/NewSaleView.tsx` (new sale): on phones each item line is a card with visible labels (Item, Qty, Unit price, Discount, Line total, Remove); from `md` up it is the table as before. Inputs use 16px text on phones. Required-field asterisks stay on their label line. The "other" payment message uses curly quotes.
- `src/features/sales/SaleDetailView.tsx` (detail): on phones the items show as a stacked list (the table was clipped sideways). Loading state uses placeholders the size of the content.
- `src/features/sales/components/Modal.tsx`: bottom sheet scrolls when tall and respects the phone's safe-area inset.
- `components/RecordPaymentModal.tsx`, `CancelSaleModal.tsx`, `StatusControl.tsx`: buttons stack full width on phones with the primary action first; inputs use 16px text on phones; amount label uses `formatRupees`.

## Access / data impact

None. Same requests, same permissions, same data shown.

## Verification

- `eslint src/features/sales`: clean.
- `tsc --noEmit`: no errors under `src/`.
- `vitest run tests/sales`: 13 of 13 pass.
- Browser check with mocked API responses (not the live backend): register, new sale, sale detail and payment dialog captured at 390px and 1440px and reviewed. The temporary capture spec was deleted afterwards.
- **Not verified:** a real login against a backend with real data; keyboard-only walkthrough; screen-reader pass.

## Known issues or not done yet

- The Save sale button is at the bottom of the form on phones, not sticky. A long item list means scrolling back down to save.
- The payment and cancel dialogs have no focus trap; focus is not moved into the dialog on open.
- Sale detail has no mobile-specific layout for the payments list beyond wrapping.
