# WhatsApp template media upload (web)

Backend counterpart: `ogera_crm_backend-leads/docs/changes/2026-12-09-tenant-upload-folders.md`

## What changed

- `src/features/whatsapp/api/templates.ts`: `uploadTemplateMedia(token, file, baseUrl)` sends the file to `POST /whatsapp/templates/media` as multipart form data. Uses `fetch` directly because `apiCall` does not send `FormData`.
- `src/components/settings/TemplateEditor.tsx`: the header section for image, video and document has an "Upload file" button. After upload the URL is stored in the form and shown as a filename badge with a clear button. The URL text field only appears for manual `https://` links. The image preview loads relative `/uploads/...` paths from `MEDIA_ORIGIN`.
- `src/components/settings/TemplatesTab.tsx`: passes the auth token into `TemplateEditor`.
- `src/components/settings/GeneralTab.tsx`: the company logo and signature preview load from `MEDIA_ORIGIN`.
- `src/lib/api/auth.ts`: exports `API_ORIGIN` and `MEDIA_ORIGIN`. `MEDIA_ORIGIN` reads `NEXT_PUBLIC_MEDIA_BASE_URL` and falls back to the API origin.

## Access / data impact

- No new permissions. The upload uses the existing `settings.wa_templates` create permission on the backend.
- Uploads go to whichever backend `NEXT_PUBLIC_API_BASE_URL` points at. Files are read from `NEXT_PUBLIC_MEDIA_BASE_URL`, or the API origin if that is unset.
- A production upload writes to the live database and the VPS disk.

## Verification

- Reviewed the code paths. Not run in the browser yet.
- Not checked against the production backend. Production must be running the new backend (with `POST /whatsapp/templates/media`) before uploads from the production site work. Until then the upload returns "Method Not Allowed".

## Known issues / not done yet

- The company logo on the quotation PDF route (`src/app/api/quotations/[id]/pdf/route.ts`) still builds its URL from the old base setting.
- Local uploads do not preview when `NEXT_PUBLIC_MEDIA_BASE_URL` points at production, and production files do not preview on localhost without it.
- Template save does not yet create a Meta header handle from the uploaded file. Meta approval of image or video headers may need that step.
