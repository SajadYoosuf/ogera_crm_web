# WhatsApp template: Resumable Upload and UX fixes (web)

Date: 2026-12-10
Backend counterpart: [docs/changes/2026-12-10-whatsapp-template-resumable-upload.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-10-whatsapp-template-resumable-upload.md) (in `ogera_crm_backend-leads/`)

## What changed

- **`src/lib/api/auth.ts`**: exports `UPLOAD_API_BASE_URL` (uses `NEXT_PUBLIC_UPLOAD_BASE_URL` or falls back to `API_ORIGIN`) and `MEDIA_ORIGIN` (uses `NEXT_PUBLIC_MEDIA_BASE_URL` or falls back to `API_ORIGIN`). These let the template editor upload media to a different host than the API in production while keeping localhost for local dev.

- **`src/components/settings/TemplateEditor.tsx`**: template media upload now calls `uploadTemplateMedia(token, file, UPLOAD_API_BASE_URL)` using the upload-specific base URL. The returned URL is expanded to an absolute URL using `MEDIA_ORIGIN` when it starts with `/`.

- **`src/components/settings/TemplatesTab.tsx`**:
  - Fixed incorrect save notice: previously showed "Saved and sent to Meta for a new review." when saving without submitting a REJECTED template — nothing was actually sent. Now always shows "Draft saved." or "Sent to Meta for review." depending on whether submit was requested.
  - Added resubmit hint for REJECTED templates: when `can_submit` is false and `can_edit` is true (template needs editing before it can be resubmitted), a grey helper line now reads "Edit the template to address the issue, then submit it again for review." so users understand why the Send to Meta button is absent.

- **`next.config.ts`**: added `mediaOrigins()` helper that builds a CSP `img-src` / `connect-src` allowlist from the production API host plus any configured `NEXT_PUBLIC_MEDIA_BASE_URL` / `NEXT_PUBLIC_UPLOAD_BASE_URL`. Without this change the browser blocked images served from a different host than the API.

- **`AGENTS.md`**: Next.js added a `nextjs-agent-upgrade` block during `next dev`. Committed to keep the tree clean.

## Access / data impact

No data or permission change. UI-only and config changes.

## Verification

- `npx tsc --noEmit`: passes.
- End-to-end: submitted a template with an IMAGE header from local dev. Media uploaded to localhost, Resumable Upload ran on the backend, template reached Meta with status PENDING.
- Not tested: video and document header types end-to-end; TemplatesTab in Vitest.

## Known issues or not done yet

- `NEXT_PUBLIC_UPLOAD_BASE_URL` and `NEXT_PUBLIC_MEDIA_BASE_URL` are not needed for local development (both default to localhost). They are only needed if uploads are served from a different host than the API in production.
