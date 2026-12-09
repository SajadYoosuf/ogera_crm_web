# WhatsApp inbox: template picker and composer layout

Date: 2026-12-09
App: `ogera_crm_web` (backend: no change in this note)

## What changed

- `src/features/whatsapp-inbox/TemplatePicker.tsx` (new): modal that lists approved WhatsApp templates (`listTemplates(token, { status: "APPROVED" })`) with a search box. Picking a template shows a live preview and one input per `{{N}}` body variable. Send is disabled until every variable is filled, then it calls `onSend`.
- `src/features/whatsapp-inbox/MessageThread.tsx`:
  - The composer's "Use a template" button opens the picker. The old inline template-name and comma-separated values inputs and the text/template mode toggle are removed; the composer is text only.
  - Template sends go through the existing `sendWhatsAppReply` with `template_name` and `template_params`.
  - The 24-hour hint now says to use the template button.
  - The composer row uses `items-center`, so the icons and send button line up with the middle of the message box.
  - The message area uses the doodle background (`/inbox-doodle.svg`) that the empty state already uses.
- `tests/leads/whatsapp-inbox-and-roles.test.tsx`: mocks `listTemplates`; the template test now opens the picker, picks a template, fills values and sends.

## Access / data impact

None. No new endpoint and no schema change. Templates are read with the existing `GET /whatsapp/templates?status=APPROVED`, which is already available to the same roles that can open the inbox.

## Verification

- `npx vitest run tests/leads/whatsapp-inbox-and-roles.test.tsx`: 13 of 13 pass.
- `npx tsc --noEmit`: no errors in the inbox or whatsapp API files.
- Not done: no browser check. The web app needs a login that was not available, so the modal and the composer alignment have not been seen on screen.

## Known issues or not done yet

- Only body variables are filled. Header variables and URL-button suffixes are not collected, which matches what the send endpoint accepts today.
- The "Attach", "More actions" and "Draft with AI" icons are still disabled because no endpoint exists for them.
- The "Ctrl+Enter to send" hint is still shown under the composer.
