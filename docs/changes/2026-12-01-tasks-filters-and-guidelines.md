# Tasks page: date picker, filters and design-guideline pass

Backend counterpart: `ogera_crm_backend-leads/docs/changes/2026-12-01-tasks-filters.md`

## What changed

- `src/features/tasks/components/TasksView.tsx`
  - Due-date picker (`<input type="date">`, IST day). Clear it with Clear Filters.
  - Group chips Today / Overdue / Upcoming / Completed with counts (replaces the group dropdown).
  - New filters: task type, priority, status, contact type (Consumer / Partner / Leads) and, for heads, employee.
  - All filters except search are stored in the URL: `?tab`, `?date`, `?type`, `?priority`, `?status`, `?contact`, `?assignee`. A malformed `date` is ignored.
  - Clear Filters keeps the chosen group.
  - Design-guideline pass: 44px tap targets and 16px input text on phones, visible focus rings, Title Case button labels, filter state in the URL, empty states offer Clear Filters.
- `src/features/tasks/hooks/useLeadTasks.ts`: takes a `TaskFilters` object and sends the new filters to the API.
- `src/lib/api/interactions.ts`: `listLeadTasks` sends `due_date`, `activity_type`, `priority`, `status`, `contact_type`.
- `tests/tasks/tasks-view.test.tsx`: updated for the chips and button labels, plus tests for URL-to-API filters and the date picker.

## Access / data impact

None. Filters only narrow what the signed-in user already sees. Staff are still limited to their own tasks.

## Verification

- `npx vitest run tests/tasks`: 25 of 25 pass.
- `npx tsc --noEmit`: clean. `npx eslint` on the changed files: clean.
- Not run: a browser check of the page at mobile and desktop widths. Layout was not checked visually.

## Known issues or not done yet

- The guideline pass covers the Tasks page only. Other screens (Leads, Contacts, Pipeline, and the task detail card's `LeadTaskActions`) were not audited.
- Row status dropdown is still 28px tall on phones (below the 44px target).
- On phones the table still scrolls sideways. A card layout would fit better.
- "Contact type" means the linked contact's type. The "Leads" option matches tasks whose lead is not converted yet.
