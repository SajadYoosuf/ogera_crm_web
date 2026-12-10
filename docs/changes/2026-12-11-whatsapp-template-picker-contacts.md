# WhatsApp TemplatePicker for leads and direct contacts

**Date:** 2026-12-11

## What changed

### New behaviour
- **WhatsApp button now opens TemplatePicker** instead of immediately firing the welcome template.
  Staff choose the template and fill in any variables before sending.
- The button is **re-openable**: after a successful send it shows "WhatsApp ✓" and can be clicked
  again to send another template, rather than being permanently disabled.
- **Direct contacts** (no lead) can now receive WhatsApp messages. The button is shown when the
  contact has a phone number, and routes to `POST /contacts/{id}/whatsapp-reply` instead of
  the leads endpoint.
- Contact detail modal: the WhatsApp button is hidden when the contact has no phone number
  (previously hidden when the contact had no linked lead).

### Files changed — web
| File | Change |
|---|---|
| `src/features/leads/components/WhatsAppButton.tsx` | Replaced fire-and-forget send with TemplatePicker dialog; added `contactId` prop alongside `leadId`; button is re-openable |
| `src/features/contacts/components/ContactDetailModal.tsx` | Pass `contactId` or `leadId` to `WhatsAppButton`; show/hide based on `contact.phone` |
| `src/features/contacts/api/contacts.ts` | Added `sendContactWhatsAppReply` API call (`POST /contacts/{id}/whatsapp-reply`) |
| `src/components/settings/GeneralTab.tsx` | Added `loading="eager"` to logo image to avoid lazy-load flash |
| `public/icons/icon-192.png`, `public/icons/icon-512.png` | PWA icons added |

### Cross-app
Backend counterpart: `ogera_crm_backend-leads/docs/changes/2026-12-11-whatsapp-auto-welcome.md`

## Access / data impact

No schema or token changes on the web side. The `POST /contacts/{id}/whatsapp-reply` endpoint
requires the `whatsapp:send` permission — same gate used for the lead send endpoint.

## Verification

- Component changes reviewed; not smoke-tested against the live backend yet.
- `sendContactWhatsAppReply` mirrors the existing `sendWhatsAppReply` for leads.

## Known issues / not done yet

- No "Sent" badge in the contacts list for contacts that have already received a WhatsApp message.
- TemplatePicker does not pre-select the welcome template; staff choose manually each time.
