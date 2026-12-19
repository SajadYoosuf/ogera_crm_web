# Settings — company profile, logo & signature

**Date:** 2026-12-03

## What changed

### Backend (`ogera_crm_backend-leads/`)

- `migrations/007_tenant_company_details.sql` — adds `address`, `pan`, `phone`, `email`, `signature_url` columns to `public.tenants` using `ADD COLUMN IF NOT EXISTS` (safe to re-run, does not touch any tenant schema).
- `models/tenant.py` — added the five new mapped columns.
- `schemas/settings.py` — `CompanyResponse` now includes `company_signature_url`, `address`, `pan`, `phone`, `email`; `CompanyUpdate` accepts the same fields.
- `routes/settings.py`:
  - Extracted `_store_image()` helper (validates PNG/JPEG, 2 MB cap, writes to `UPLOAD_DIR`).
  - `upload_logo` refactored to use the helper; a new `POST /settings/company/signature` endpoint follows the same pattern and stores files as `signature-<uuid>.{ext}`.
  - `update_company` now patches `address`, `pan`, `phone`, `email`, and `signature_url` in addition to the existing fields.
  - `_company()` serialises all new fields into `CompanyResponse`.

### Web (`ogera_crm_web/`)

- `src/lib/api/settings.ts` — `Company` type extended; `updateCompany` accepts new fields; `uploadSignature` added (mirrors `uploadLogo`).
- `src/components/settings/GeneralTab.tsx` — full rewrite:
  - **Branding panel**: drag-and-drop + click logo upload with live preview; same for signature. Remove button clears the URL via `PATCH /settings/company`.
  - **Company Details panel**: name, PAN, phone, email (grid), address (textarea). Single "Save Changes" button, disabled until fields differ from saved values.
- `src/components/settings/SettingsView.tsx` — updated General tab description; removed green background tint.

## Access / data impact

- `GET /settings/company` and `PATCH /settings/company` require manager or admin role (unchanged).
- `POST /settings/company/signature` requires manager or admin role.
- **Migration must be run** on the live database before the new backend fields are usable: `psql -f migrations/007_tenant_company_details.sql`.

## Verification

- Code review only. Backend and frontend dev servers were not started in this session.
- The `uploadSignature` function follows the identical pattern as `uploadLogo`, which is already in production.

## Known issues / not done yet

- PDF route (`src/app/api/quotations/[id]/pdf/route.ts`) does not yet fetch and embed the logo or signature images. That is the next step.
- Contact PAN and Place/Country of Supply fields on the quotation form are not yet added.
