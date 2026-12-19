# Support Tickets – Frontend

## What changed

New feature module at `src/features/tickets/` that delivers the web screens described in the MVP Plan.

**New files:**
- `src/features/tickets/api/tickets.ts` — TypeScript types and `apiCall` wrappers for every ticket endpoint: `listTickets`, `getTicket`, `createTicket`, `updateTicket`, `assignTicket`, `listTicketComments`, `addTicketComment`, `getTicketStats`.
- `src/features/tickets/hooks/useTicketsList.ts` — paginated list hook with filter/search state; mirrors `useLeadsList`.
- `src/features/tickets/components/TicketStatusPill.tsx` — `TicketStatusPill`, `TicketPriorityPill`, `SlaBreachDot` components (colour-coded badges per design system).
- `src/features/tickets/components/NewTicketModal.tsx` — centre modal to create a ticket: subject, description, priority, category, contact picker (reuses `SearchPicker`), assignee.
- `src/features/tickets/components/TicketDetailModal.tsx` — right-panel drawer: full thread of comments, inline status/priority/assignee selectors, `is_internal` toggle, Ctrl+Enter to submit.
- `src/features/tickets/components/TicketStatsWidget.tsx` — four stat tiles (Open, In Progress, Pending, Overdue) that land on the dashboard.
- `src/features/tickets/TicketsView.tsx` — main inbox: status-chip filter row, search, priority/assignee dropdowns, table view, pagination, toast feedback.
- `src/app/dashboard/tickets/page.tsx` — Next.js route `/dashboard/tickets`.

**Modified files:**
- `src/components/DashboardSidebar.tsx` — added "Support" nav item (chat-bubble icon) between Tasks and WhatsApp.
- `src/features/dashboard/components/Views.tsx` — added `<TicketStatsWidget />` to `HeadView` above the trend/status grid row.

## Access / data impact

- All ticket API calls require a valid JWT (passes `Authorization: Bearer …` via `apiCall`).
- Assignee dropdown and filter are only shown to `admin` / `manager` roles (`isLeadHead`).
- Closed tickets lock the status/priority/assignee selectors and hide the comment form.
- The stats widget fetches `GET /tickets/stats`; it renders silently if that endpoint returns an error (backend not yet deployed).

## Verification

- TypeScript check (`npx tsc --noEmit`) shows no errors from the new ticket files; pre-existing `.next/types` and test-file errors are unchanged.
- UI was not smoke-tested against a live backend (backend ticket endpoints are not yet deployed as of this change).
- The sidebar and dashboard changes compile; full visual verification requires the dev server.

## Known issues / not done

- Backend not yet built; all API calls will 404 until `ogera_crm_backend-leads` ships the ticket routes.
- No mobile card view (phone breakpoint) for the ticket list — will add when usage data exists.
- No deep-link support (`?ticket=42`) — can be added the same way as `/leads?lead=42`.
- Dashboard widget only wired into `HeadView`; other role views will show it once the backend is live.
