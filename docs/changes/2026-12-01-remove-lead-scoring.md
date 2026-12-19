# Remove lead scoring from the web app (MVP scope)

Cross-app note: the backend side is in `ogera_crm_backend-leads/docs/changes/2026-12-01-remove-lead-scoring.md`. The backend stops returning `score`, so this change depends on it.

## What changed

- `src/features/leads/components/LeadScoreBar.tsx`: deleted.
- `src/features/leads/LeadsView.tsx`: removed the Score column from the table, from the header column list and from the tablet-hidden set (`WIDE_ONLY_COLUMNS` is now Tags and Created by).
- `src/features/leads/components/LeadCard.tsx` (phone card): removed the score bar from the footer. The footer keeps "Created by" when present.
- `src/features/leads/components/LeadModal.tsx`: removed the score bar from the summary row (status and WhatsApp remain).
- `src/features/leads/components/LeadDetailModal.tsx`: removed the "Score" row.
- `src/features/leads/api/leads.ts`: removed `score` from the `Lead` and `LeadListItem` types.
- Tests and e2e fixtures: removed `score` from mock leads and the Score column assertions in `e2e/leads-responsive.spec.ts`.
- `docs/leads.md`: removed the LeadScoreBar entry, the score mention in the card description and the Score rows in the responsive table.

## Access / data impact

- None on access. No role or permission changes.
- The UI no longer shows a lead score anywhere.

## Verification

- `npx tsc --noEmit`: passes (exit 0).
- `npx eslint` on the touched files: the 3 errors in `LeadDetailModal.tsx` (lines 88, 92, 140) also appear on the HEAD version, so they predate this change. Not fixed here.
- `npx vitest run tests/leads`: 45 pass, 3 fail in `convert-lead-modal.test.tsx` (partner-type dropdown; `useAuth` used outside its provider). These tests do not touch score and the failure predates this change.
- Playwright e2e: **not run**.
- Visual check in the browser: **not done**.

## Known issues or not done yet

- Not committed. The web branch (`feat/sales-lifecycle-refactoring`) has many other uncommitted changes; only the score hunks were touched.
- Depends on the backend change above being deployed together, or the table column would show nothing (the field is no longer sent, and the UI no longer reads it).
