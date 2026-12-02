# Quotations Frontend — Consumer Quotation Feature

**Date:** 2026-12-02
**Scope:** `ogera_crm_web` only. Backend: `ogera_crm_backend-leads/docs/changes/2026-12-02-quotations-backend.md`. Spec: `ogera_crm_backend-leads/docs/quotations-consumer-spec.md`.

## What changed

Feature module `src/features/quotations/` wired to the backend `/api/v1/quotations` endpoints.

### Feature module
- `types.ts` — types mirroring the backend schemas.
- `api/quotations.ts` — API wrappers for list, get, create, update, delete, send, accept, reject, convert-to-sale.
- `hooks/` — `useQuotations`, `useQuotation`, `useQuoteActions`.
- `components/QuotationList.tsx` — paginated table with status filter. Used on the global page and on the contact tab.
- `components/QuotationForm.tsx` — create/edit. On create, pre-fills line items from the contact's products (`GET /contacts/{id}/products`, a plain array).
- `components/QuoteLineItems.tsx` — editable table. The product name column has a live product search (`GET /products?q=`, 300 ms debounce, active products only). Choosing a product fills name, product id and unit price. Typing a name by hand clears the product id. Column widths widened.
- `components/QuotationDetail.tsx` — read-only detail with status actions.
- `components/QuotePDFDownload.tsx` — download button; sends the JWT to the Next.js route.
- `pdf/QuotePDFDocument.tsx` — printable quote template (`@react-pdf/renderer`). Money is written as "Rs." because the built-in font has no ₹ glyph.

### Pages
- `app/dashboard/quotations/page.tsx` — all quotes.
- `app/dashboard/contacts/[id]/quotations/` — list, new, detail, edit.
- `app/api/quotations/[id]/pdf/route.ts` — Node runtime. Fetches the quote from the backend with the caller's token, renders the PDF, and returns it. The token is never in a URL. Spec §8 and §14.

### Contact detail
- `ContactDetailModal.tsx` — new **Quotations** tab (between Follow-ups and Purchases) showing the contact's quotes, with **New quote**.

### Shared helper
- `lib/shared/format.ts` — `formatDate` accepts both `YYYY-MM-DD` and full datetimes. Before, a datetime such as `created_at` produced an invalid date and crashed the detail page. Unparseable values now show "—".

### Sidebar
- `components/DashboardSidebar.tsx` — "Quotations" entry for all roles; the server enforces visibility.

### Dependency
- `@react-pdf/renderer` pinned to **4.9.0**. 4.9.2 was released 2026-11-26, less than two weeks before this change, so it was not used.

## Access / data impact

No schema changes. All reads and writes go through the backend, which applies the quote access rules. The PDF route also forwards the caller's token, so access is checked the same way.

## Verification

- TypeScript: no errors in the quotations code.
- ESLint: clean on the changed files.
- PDF: a temporary test rendered a sample quote to a valid PDF (`%PDF-` header). The test file was removed afterwards and is not part of this commit.
- **Not verified:** clicking through the running app (contact tab, product search, PDF download, layout at phone width). Verify these in the browser before relying on them.

## Known issues / not done yet

- The backend `GET /quotations/{id}/pdf` still returns 501. Nothing calls it now; it can be removed or left.
- The list response (`QuotationListItem`) omits fields that the frontend type declares (`notes`, `reject_reason`, `subtotal`, `discount_total`, `sent_at`, `accepted_at`, `rejected_at`, `lead_id`). The list does not render them, so nothing breaks today, but the type is wrong.
- `convert-to-sale` returns the full quote, but the frontend expects `{ sale_id, sale_no }`. The sale number may not show after conversion.
- The `from` / `to` date filters exist in the frontend query type but not in the backend route. They are ignored, and nothing sends them today.
