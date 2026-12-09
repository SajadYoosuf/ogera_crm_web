# Contact tags

Change note for the backend: [../../../ogera_crm_backend-leads/docs/changes/2026-12-09-contact-tags.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-09-contact-tags.md)

## What changed

- `src/features/contacts/utils.ts`: `tags` on `Contact` and `ContactForm`. `fromApi`, `toForm` and `blankContact` carry it.
- `src/features/contacts/api/contacts.ts`: `tags` on `ApiContact`, `ApiContactDetail` and `ContactInput`.
- `src/features/contacts/hooks/useContactEditor.ts`: loads tags from the contact detail, and sends them on save as a list (comma-separated input is split and trimmed).
- `src/features/contacts/components/ContactDialogs.tsx`: "Tags (comma-separated, optional)" input under the note field.
- `src/features/contacts/components/ContactDetailModal.tsx`: "Tags" row in the contact details.

## Access / data impact

- No role or permission changes. Tags are saved through the existing create and update calls.
- Until Alembic revision 0003 is applied to a tenant, saving a contact with tags fails on that tenant's database.

## Verification

- `npx tsc --noEmit`: clean apart from the existing `RolesTab.tsx` error, which predates this change.
- `npx vitest run tests/contacts`: 56 passed.
- Not checked in a browser, because the app needs a login.

## Known issues or not done yet

- Alembic revision 0003 must run before this is used in production (see backend note).
- Contacts list page has no tag filter yet.
- WhatsApp inbox composer (`MessageThread.tsx`): icon row matching WhatsApp Business (Attach, Plus, Template, Draft with AI, round Send). Template icon toggles template mode and replaces the Message/Template tabs. Attach, Plus and Draft with AI are disabled because the backend has no endpoint for them yet.
- WhatsApp inbox chat header (`MessageThread.tsx`): grey initial avatar, bold name and phone, Open / Expired pill, lead-details icon (always visible), refresh icon, lead status dropdown (saves via `updateLead`), and assignee dropdown (head roles only; saves via `assignConversation`, others see it read-only).
- WhatsApp inbox Tags dropdown now shows the union of the lead's tags and its linked contact's tags (see backend note).
