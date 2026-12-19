# Contacts: products in the contact modal (Phase 8)

Web only. Uses the Phase 6 backend endpoints (`routes/contact_products.py`). No backend change, no database change.
Backend change note: `ogera_crm_backend-leads/docs/changes/2026-12-01-products-api-phase-6.md`.

## What changed

- **API client** (new `src/features/contacts/api/contactProducts.ts`): `listContactProducts`, `attachContactProduct`,
  `updateContactProduct`, `detachContactProduct`, plus `parseQuantity` (a number above zero with at most two decimals)
  and `contactProductErrorMessage`.
- **Products section** (new `src/features/contacts/components/ContactProductsSection.tsx`): shown under the Details
  list in the contact modal's Details & Timeline tab. Each row shows product name, SKU, notes, quantity and the
  unit price snapshot. Edit changes quantity and notes inline. Detach asks for confirmation first.
- **Product picker** (new `src/features/contacts/components/ContactProductPicker.tsx`): searches active products only
  (name or SKU, 250 ms debounce), picks one product, sets quantity (default 1) and optional notes. Products already
  on the contact are marked "Already added": attaching them again updates the existing line, as the backend does.
- **Modal** (`src/features/contacts/components/ContactDetailModal.tsx`): renders the section and passes the modal's
  `refreshAll`, so attach, edit and detach reload the product list and the timeline.
- **Add / Edit contact form** (`src/features/contacts/components/ContactDialogs.tsx`, the form opened by Add Contact and
  Edit): a Products block above the Note field.
  - Edit: the same live section as the detail modal. Attach, edit and detach save straight away, not on Save.
  - Add: `ContactStagedProducts.tsx` holds the chosen products in the form. `useContactEditor.saveContact` creates the
    contact, then attaches each staged product. If some fail, the form stays open with the names, the contact is not
    created again, and Save retries only the failed products.
- **Picker**: `ContactProductPicker` now hands the choice to an `onConfirm` callback. Existing contacts attach
  straight away; the Add form stages the product instead.

## Access / data impact

- Reads need only sign-in. Attach, edit and detach follow the backend rule for logging on a contact. When the server
  answers 403, the message is shown in the section or picker. The buttons are not hidden by role.
- No schema change, no migration.

## Verification

- `npx tsc --noEmit`: no errors in `src/`. The only output is stale generated types under `.next/types`, which were there before this change.
- `npx eslint` on the four changed or new contact files: no findings.
- Not run: a browser check against a signed-in session with the backend (not started here), `npm test`, and Playwright e2e.

## Known issues or not done yet

- Attaching a product and changing its quantity write no `record_logs` row, so the timeline shows only detach. The
  backend notes list this as a known gap.
- The picker adds one product per save. Attach again to add more products.
- Staff who cannot write to a contact still see the Attach, Edit and Detach buttons. The server returns 403 and the
  message is shown.
