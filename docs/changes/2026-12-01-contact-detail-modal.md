# Contacts: detail modal with pipeline bar, timeline, activity and follow-up actions

Phase 3 of the contacts work. The contact row click already opened `ContactDetailModal`; this change makes it
match the lead detail modal and adds the pipeline, timeline and follow-up actions. Backend unchanged: it uses
the Phase 2 endpoints (`/contacts/{id}/stage`, `/contacts/{id}/timeline`, `/contact-interactions/{id}`,
`/contacts/{id}/interactions/{iid}/reschedule|reassign`).

## What changed

- **Modal** (`src/features/contacts/components/ContactDetailModal.tsx`), rebuilt on the lead modal's layout:
  - Header: name, type, phone, branch, Delete (unchanged rule: `contacts.d`). Close button.
  - Pipeline bar under the header (see below).
  - Tabs: **Details & Timeline**, **Activity Log**, **Follow-ups**.
  - Details & Timeline: details on the left with **Edit** at the top right of the panel (opens the existing
    editor); timeline on the right.
  - Activity Log: list of logged activities, **New activity** (existing log modal), delete for admin/manager.
  - Follow-ups: tasks with status and priority, **New follow-up** (existing modal, gated by the follow-up
    settings), and per-task actions: Start, Complete, Reschedule, Reassign, Delete, following the same rules
    as leads.
  - Escape closes the modal (`useDialog`), as on the lead modal.
- **Pipeline bar** (new `src/features/contacts/components/ContactPipelineBar.tsx`): stages from
  `GET /pipeline/stages?contact_type=…`, current stage from `GET /contacts/{id}/stage`. Clicking a stage moves the
  contact. Lost, Inactive and Inactive dealer (the backend's locked stages) open a reason form first: a loss
  reason from the `loss_reason` enum and optional notes. Moving needs `contacts.u`; without it the bar is view-only.
- **Timeline** (new `src/features/contacts/components/ContactTimeline.tsx`): reads
  `GET /contacts/{id}/timeline`. Reloads after any activity, follow-up, action or stage change.
- **API**:
  - New `src/features/contacts/api/contactInteractions.ts`: `updateContactTask` (PATCH
    `/contact-interactions/{id}`), `rescheduleContactTask`, `reassignContactTask`, `deleteContactInteraction`.
    Log, schedule and list calls are re-exported from `lib/api/interactions`.
  - `src/features/contacts/api/contacts.ts`: `getContactTimeline` and the `ContactTimelineItem` type. The stage
    calls (`listPipelineStages`, `getContactStage`, `setContactStage`) were already there and are unchanged.
- **Shared task actions** (`src/features/leads/components/LeadTaskActions.tsx`): now takes either a lead target
  (`leadId`) or a contact target (`contactId`). Same buttons and rules; the contact target calls the contact
  routes above. Lead callers (Tasks page, dashboard) pass the same props as before.
- **Row click** (`src/features/contacts/ContactsView.tsx`): the existing row click opens the modal; the modal now
  also receives the active employees for reassignment.

## Access / data impact

- Staff can move a contact's stage only with `contacts.u` (same as the backend rule for editing a contact).
- Task actions follow the backend's rules: assignee or admin/manager for Start, Complete, Reschedule; admin/manager
  for Reassign and Delete. Reschedule for staff also depends on the Settings → Follow-ups toggle.
- No new endpoints, no migrations, no templates touched.

## Verification

- `npx tsc --noEmit`: passes.
- `npx eslint` on `src/features/contacts` and `LeadTaskActions.tsx`: no new findings. Pre-existing ones remain:
  `BulkAssignModal.tsx` `set-state-in-effect` error, and unused-variable and hook-dependency warnings in
  `ContactsView.tsx`, `ContactImportModal.tsx` and `useContactEditor.ts`.
- Not run: a browser check (needs a signed-in session against the backend), `npm test` (memory note: unmocked calls
  reach the live API), and the Playwright e2e suite.

## Known issues or not done yet

- The details panel shows the list row (no `GET /contacts/{id}` fetch), so fields that only the full record
  carries (for example the profile fields and notes) are not shown here. Add that fetch if the modal needs them.
- Edit moved from the header into the Details panel, per the phase plan. The header keeps Delete and Close.
- If Settings has no `loss_reason` values, the reason form shows a message and cannot save. Add loss reasons in
  Settings → Lists & Options.
- The Delete rule in the header is still `contacts.d` only. The earlier note in
  `2026-12-01-contacts-header-filters-fields.md` says it was narrowed to admin and manager; that change is not in
  this file.
- Not committed. Commit with the existing uncommitted contacts work once it has been reviewed.

## Lead history on the contact (follow-up)

- The contact's Timeline, Activity Log and Follow-ups include the activities and follow-ups logged on its
  linked lead before conversion. Those rows are tagged `source: "lead"` by the backend
  (`GET /contacts/{id}/timeline`, `GET /contacts/{id}/interactions`; backend change notes in the
  backend commit message).
- Lead rows in the Activity Log and Follow-ups show a "Before conversion" badge. They are read-only in the
  contact modal: no Delete, Complete or Reschedule. The lead's own screens change them.
- Verification: `npx tsc --noEmit` shows no errors in `src/`.
