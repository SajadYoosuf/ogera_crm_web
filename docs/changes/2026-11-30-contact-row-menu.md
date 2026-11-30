# Contact row menu matches the lead menu

Date: 2026-11-30. Backlog items CT-02 and CT-03 (`docs/contacts-backlog.md` in the workspace folder).

## What changed

- The contact row menu now reads **Edit, Activity Log, Follow-up, Delete**, in the same order and style as the lead menu. Contacts have no Convert.
- The contact cards (smaller screens) use the same menu in place of the Edit and Delete icons.
- `components/RowActionMenu.tsx` (new) holds the menu. `LeadActionMenu` and `ContactRowMenu` both use it. Escape now closes the lead menu too.
- `LeadActivityLogModal` and `LeadFollowupModal` now serve leads and contacts (`features/leads/recordTarget.ts`). The contacts page, the contact detail modal and the dashboard use them.
- Removed `ContactActivityLogModal.tsx` and `ContactFollowupModal.tsx`.
- Delete from the menu asks inline ("Delete this contact?"), as for leads. If it fails, the existing delete dialog opens with the reason. Delete in the detail modal is unchanged.
- `useContactEditor` has a new `removeContact`.

## Access / data impact

- Follow-up is shown to admin and manager, and to staff only when the follow-up settings allow staff to create follow-ups.
- Delete is shown only to roles with delete permission on contacts. Before, the menu showed it to everyone.
- This is a screen change only. The backend still has no role check on contact update, delete or bulk assign (CT-01).
- No schema or data change.

## Verification

- `tsc --noEmit` and `npm run build` pass.
- Vitest: 210 pass, 6 fail. The same 6 (`ReplyBox` and one settings tab test) fail on the unchanged code.
- ESLint on the touched folders reports fewer problems than the unchanged code; none are new.
- Playwright `e2e/contacts.spec.ts`, mocked API, desktop and mobile: 30 pass, including the menu and delete tests. 14 fail: the "dealer email validation" and "edit contact" tests (7 per screen size).
- A temporary browser test confirmed that Activity Log and Follow-up opened from the menu post to `/contacts/{id}/interactions/...`, on both screen sizes.
- Not tested against a real backend.
- Test setup fixes needed to run the browser tests: the page address is `/dashboard/contacts`, and the mocks now ignore the `/api/v1` prefix.

## Known issues or not done yet

- A follow-up created here cannot yet be moved through To do, In progress, Completed, or rescheduled (CT-04), and is not listed on the Tasks page (CT-05).
- `e2e/add-contact.spec.ts` still opens the old `/contacts` address, so it fails.
- The 14 failing contact browser tests were not updated. They were failing before this change could be checked, because the file used the old address.
