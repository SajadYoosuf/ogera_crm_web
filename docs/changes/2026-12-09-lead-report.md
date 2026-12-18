# Lead Report — 2026-12-09

New **Reports** section (admin and manager only). `/dashboard/reports` lists report categories; the first is **Lead Report** at `/dashboard/reports/leads`.

## What it shows
Enquiries created in a date range (default: last 30 days), filtered by employee and status. KPI cards, a status distribution bar, top sources, and a table with: Lead ID, customer name, phone, email, source, status, assigned employee, created, first contact, converted, lost, updated. Cards on phones, table from `md` up. Filters and page are in the URL.

## Download PDF
`GET /api/reports/leads/pdf` (Next.js route, Node runtime). It forwards the JWT to the backend, pages through every row (cap 5,000) and renders A4 landscape with `@react-pdf/renderer`. It is a server route because the browser build of react-pdf cannot find its standard fonts (two `pdfkit` copies are installed: 0.21.0 at the root, 0.20.1 inside `@react-pdf/renderer`).

## Backend (ogera_crm_backend, branch `feat/lead-report`)
`GET /api/v1/reports/leads` — `routes/reports.py`, `services/report_service.py`, tests in `tests/test_lead_report.py`.
Query: `date_from`, `date_to`, `assigned_to`, `status`, `source_id`, `search`, `skip`, `limit` (max 500).
Definitions: first contact = earliest activity log on the lead; converted = `leads.converted_at`; lost = latest status change to `lost_lead`/`lost` (only while still lost). Scope matches `GET /leads`: heads see all, staff only their own leads. Needs `leads:read`.

## Files (web)
`src/features/reports/**`, `src/app/dashboard/reports/**`, `src/app/api/reports/leads/pdf/route.ts`, sidebar entry in `DashboardSidebar.tsx`, tests in `tests/reports/` and `e2e/lead-report.spec.ts`.

---

# Sales Report — 2026-12-09

Second category on `/dashboard/reports`: **Sales Report** at `/dashboard/reports/sales` (admin and manager). Date range, employee and status (All / Open / Won / Lost) filters, money summary, outcome split, pending-by-stage and loss-reason bars, a deals table (cards on phones) and Download PDF (`GET /api/reports/sales/pdf`, Node route; money prints as "Rs.").

## Backend
`GET /api/v1/reports/sales` (`routes/reports.py`, `services/sales_report_service.py`, `tests/test_sales_report.py`). Needs `sales:read`; scope matches the contacts list.
There is no deals table, so a **deal = a consumer contact that is in the pipeline**:
- Deal ID `DEAL-{contact id}`; Lead/Customer ID `LEAD-{lead id}` (or `CUST-{contact id}` when not from a lead).
- Status: `lost` = current stage is Lost; `won` = has reached Won (still won after "After sales"); otherwise `open`.
- Deal value = newest live quotation total, else attached products (qty x price snapshot). Expected closing = that quotation's `valid_until`.
- Actual closing = first time Won, or latest move to Lost. Final sale amount = non-cancelled sales of the contact (won deals only). Lost reason = loss reason label.
- A deal is in the period when created in it or won/lost in it.
