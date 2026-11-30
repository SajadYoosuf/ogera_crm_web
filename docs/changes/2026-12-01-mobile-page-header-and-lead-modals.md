# Mobile page header and lead modals

## What changed

- **Shared page top bar** (`src/components/pageTopBar.ts`, new). Exports `PAGE_TOP_BAR`, `PAGE_TOP_BAR_TITLE` and `PAGE_TOP_BAR_ACTIONS`.
  - Phones: row 1 is the page title, level with the menu button; row 2 holds the actions and user section, right-aligned.
  - Wider screens: a single 72px row, as before.
- Applied to the six dashboard pages: Leads (`src/features/leads/LeadsView.tsx`), Contacts (`src/features/contacts/ContactsView.tsx`), Dashboard (`src/features/dashboard/DashboardView.tsx`), Tasks (`src/features/tasks/components/TasksView.tsx`), Settings (`src/components/settings/SettingsView.tsx`), Employees (`src/app/dashboard/employees/page.tsx`).
- **Lead modals on phones** (`src/features/leads/components/`):
  - `LeadModal`, `LeadDetailModal`, `LeadFollowupModal`, `LeadActivityLogModal`, `BulkAssignModal`, `LeadImportModal` slide up as a bottom sheet on phones and are centred on wider screens.
  - Footer buttons are 44px tall on phones and stack, with the primary action on top. `LeadModal` keeps Save changes and Cancel side by side in a two-column grid, which stops the Save button running off the right edge.
  - `LeadImportModal` footer buttons flex to fill the row on phones.
  - Footers respect the phone's bottom safe area.

## Access / data impact

None. Layout and class names only. No API, role or data change.

## Verification

- ESLint: no new errors in the changed files. The existing `react-hooks` errors in `BulkAssignModal`, `LeadDetailModal` and `LeadFollowupModal` are in logic not touched here.
- `tsc --noEmit`: no errors in the changed files.
- Not done: no browser or device check. The pages need a signed-in session, so the phone layout is unverified.

## Known issues or not done yet

- `ConvertLeadModal` is not in this change. Its 44px button height is part of the working tree, but the file also has unrelated partner-type edits that are not committed here.
- The phone header is two rows, so it is taller than before.
- `ContactsView` footers and other modals outside leads were not reviewed for footer overflow.
