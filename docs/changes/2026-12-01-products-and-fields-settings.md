# Products page and Products & Fields settings (Phase 7)

Backend: Phase 6 routes only (`/products`, `/product-field-definitions`). No backend or database change in this phase.

## What changed

- **Settings → Products & Fields** (new tab, replaces the old "Contact Fields" menu entry). Visible to admin and manager only, using the same `isHeadRole` check the backend uses.
  - *Products*: the shared products table with add, edit and deactivate/reactivate.
  - *Fields*: a Contact / Product switch. Contact shows the existing contact field editor unchanged. Product lists the product field definitions with add, edit label, options, required, show in list, active, and up/down ordering.
- **/dashboard/products** (new page, all staff). Search by name or SKU, active filter, pagination, columns from the admin's "show in list" product fields. Add and edit buttons, and the deactivate button, appear only for admin and manager.
- **Shared form** (`features/products/components/ProductForm.tsx`): core fields plus one input per active product field (text, number, yes/no, dropdown). Offer price must not exceed price. Keys that are not shown (inactive fields) are kept on save, because the server replaces the whole data bag.
- **Sidebar**: "Products" entry under Workspace, visible to everyone.
- **API clients**: `features/products/api/products.ts`, `features/settings/api/fields.ts` (product field CRUD plus `makeFieldKey`).

## Access / data impact

- Staff can read products. Only admin and manager see write controls, and the server enforces the same roles.
- No schema or data change.

## Verification

- `eslint` on the changed folders: clean.
- `tsc --noEmit`: no errors in the new or changed files. Existing errors remain in `src/features/contacts/components/ContactDialogs.tsx` and in generated `.next/types`, neither touched here.
- Not run: the browser check against a running backend (the `.env` points at the live shared database, so no login was done), `npm test`, `npm run build`.

## Known issues or not done yet

- **Contact list cannot set "show in list".** The contact field PATCH schema has no `show_in_list`, so the Contact list reuses the existing editor without that control. Adding it needs a backend change to `ContactFieldDefinitionUpdate` and the response schema.
- Product list has no edit of a product's `data` beyond the form, and no pagination beyond prev/next.
