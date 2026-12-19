# Contacts: mobile filter fix, shared field input, header actions

Phase 1 quick web fixes for the contacts page. Backend unchanged.

## What changed

- **Mobile filter sheet** (`src/features/contacts/components/ContactsFilterMenu.tsx`): choosing an option in a
  filter dropdown closed the whole filter sheet before the choice applied. `FilterSelect` draws its option list
  into `<body>` (a portal), so a tap on an option counted as "outside" the sheet. The outside-click handler now
  ignores taps inside a `role="listbox"`.
- **Shared field input** (new `src/features/contacts/components/ContactFieldInput.tsx`): one component for
  `contact_field_definitions` fields. `boolean` renders a Yes / No select (older `true`/`false` values read as
  Yes/No), `dropdown` a select, `number` and `text` inputs. `ContactsView.tsx` `renderProfileField` now uses it
  for the add and edit form.
- **Contact header** (`src/features/contacts/components/ContactDetailModal.tsx`):
  - `Call` link (`tel:`) built from the contact phone with spaces and symbols removed.
  - `WhatsApp` button reuses the existing `WhatsAppButton` (lead send flow) with the contact's `leadId`. Without a
    lead it is a disabled button with a tooltip.
  - `Edit` moved from the Details panel to the header (same handler; shown when the editor allows it).
  - `Delete` is shown only to head roles (`isLeadHead`: admin or manager).
- **Types**: `ApiContact.lead_id` (`src/features/contacts/api/contacts.ts`) and `Contact.leadId`
  (`src/features/contacts/utils.ts`) carry the source lead from the backend.

## Access / data impact

- Delete on a contact is hidden for staff roles that previously saw it when they had `contacts.d`.
- No new endpoints. No template is created, submitted or changed.
- The WhatsApp header button sends through `POST /leads/{id}/send-whatsapp`, the same call the lead detail uses.

## Verification

- `npx tsc --noEmit`: passes.
- `npx eslint` on `src/features/contacts`: no new findings. The two `react-hooks/set-state-in-effect` errors
  (`BulkAssignModal.tsx`, `ContactDetailModal.tsx` loader effect) were already there.
- Not run: browser check at phone width (needs a signed-in session against a backend), `npm test`
  (see memory note: unmocked calls reach the live API), and any real WhatsApp send.

## Known issues or not done yet

- **WhatsApp send needs a template name.** The backend route `POST /leads/{id}/send-whatsapp` requires a body
  `{ "template_name": "..." }` (`routes/leads.py`, `SendWhatsAppRequest`). The web client `sendLeadWhatsApp`
  sends no body, so the request fails with a validation error. This also affects the existing button on the lead
  detail. Needs a decision on which approved template to send.
- Contacts created directly (not converted from a lead) have no `leadId`, so their WhatsApp button stays disabled.
- The filter-sheet fix was done from code reading; it has not been exercised in a browser yet.
