# Contact field settings: simpler add and edit

Backend note: none. The backend API is unchanged. The backend already accepts a snake_case `field_name` and dropdown `options` on create.

## What changed

- `src/components/settings/ContactFieldsTab.tsx`
  - **Add Field** asks only for display label, type, dropdown options (dropdown only), and required.
  - The field key is generated from the label (`Tank Type` → `tank_type`). A clash gets a suffix (`tank_type_2`). The form shows the key as a preview. The key is no longer typed by the admin.
  - Type is a segmented choice (Text / Number / Yes-No / Dropdown).
  - Dropdown options are entered as chips inside the add form. Enter or comma adds an option. Options no longer need a separate save step.
  - Each existing field has one **Edit** button that opens an inline panel for label, required, and options, with one **Save Changes**. Only changed values are sent. Save stays disabled until something changes and the form is valid.
  - Show / Hide stays on the row. Up / down reordering is unchanged.
  - Removed: renaming individual dropdown options. To change an option, remove it and add the corrected value.
  - Key and type are shown read-only after creation, because the backend does not allow changing them.
  - Visual: visible focus rings, a label on every input, field errors next to fields, Enter submits, in-button progress text, Title Case button labels.
- `src/features/settings/api/contactFieldsSettings.ts`: `entity_type` type now includes `"dealer"`.
- `tests/components/contact-fields-tab.test.tsx`: new, 5 tests (key generation, key clash, dropdown options, edit sends only changed fields, hide).

## Access / data impact

- Admin settings screen only. No change to role checks, to profile data, or to the API contract.

## Verification

- `npx vitest run tests/components/contact-fields-tab.test.tsx`: 5 passed.
- `npx tsc --noEmit -p .`: passed.
- `npx eslint` on the three changed files: passed.
- Not done: visual check in the browser. The settings page needs a signed-in session, and none was run.

## Known issues or not done yet

- Option rename was removed (see above). Re-add it if admins need it.
- Other settings tabs are not touched.
