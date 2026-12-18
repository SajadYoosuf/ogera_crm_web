# Ogera CRM — UI Redesign Guidelines

Purpose: a single checklist of what to care about while redesigning the Ogera CRM web app. Each section ends with a **Current state** note from an audit of the code on branch `feat/ui-redesign` (based on `feat/sales-lifecycle-refactoring` @ `0a4bd31`). Update the notes as work lands.

Status key: ✅ in place · ⚠️ partial · ❌ missing · ❔ not checked yet

---

## 1. Know the users first

- [ ] Map each role (sales rep, manager, admin, field staff) to the screens and actions they use daily.
- [ ] Rank the top 5 daily tasks (find a contact, log an activity, move a stage, add a lead, check follow-ups). Design these first.
- [ ] Watch 2–3 real reps work for an hour before finalising layouts.

**Current state:** ⚠️ Role gates exist (`src/lib/shared/roles.ts`, `usePermission.ts`, `RequireHead.tsx`), but there is no written list of daily tasks per role.

## 2. Speed and density

- [ ] Tables and lists are scannable: consistent row height, sticky headers, clear column order.
- [ ] Keyboard support: search shortcut (`/` or `Ctrl+K`), Enter to submit, Esc to close, arrow keys in lists.
- [ ] Optimistic updates and inline loading, not full-page spinners.

**Current state:** ✅ Keyboard handling exists in about 27 files (`metaKey` / `ctrlKey` / Escape). ⚠️ No global command palette or documented shortcut list. ✅ Loading skeletons or spinners in about 48 files.

## 3. Information architecture and naming

- [ ] Same menu order and labels on every screen.
- [ ] One term per concept everywhere: Lead, Contact, Deal, Sale, Quotation. Decide and document the glossary.
- [ ] Records open in a predictable place (drawer or full page) and the user can always get back.
- [ ] No more than three clicks to reach any record.

**Current state:** ⚠️ Sidebar is defined once in `DashboardSidebar.tsx` (good). Terms overlap: "Leads" and "Contacts" both exist, along with "Sales" and "Quotations". A glossary is needed before renaming anything.

## 4. Pipelines and workflows

- [ ] Each record shows its current stage and the next step.
- [ ] Every empty state, error or completed stage offers a next action.
- [ ] Bulk actions for assign, status change and export.
- [ ] Destructive actions confirmed; undo where practical.

**Current state:** ✅ Pipeline board and bulk-assign modals exist (`PipelineBoard.tsx`, `BulkAssignModal.tsx`). ⚠️ Empty states are not consistent: about 20 files mention empty wording, with no shared empty-state component.

## 5. Filters, search and saved views

- [ ] Filters combine, show which are active, and clear in one click.
- [ ] Saved views ("My hot leads this week") that can be shared.
- [ ] Search tolerates partial names, phone formats and typos.

**Current state:** ✅ Filter panels exist (`FilterPanel.tsx`, `FilterSelect.tsx`, `ContactsFilterMenu.tsx`). ❌ No saved views found. ❔ Search tolerance not tested.

## 6. Forms

- [ ] Shortest possible form at creation; enrich later.
- [ ] Inline, specific validation messages next to the field.
- [ ] Smart defaults (owner, date, branch).
- [ ] Drafts kept if the user leaves a form.

**Current state:** ✅ Shared inputs exist (`SelectField.tsx`, `PhoneField.tsx`, `DatePicker.tsx`). ⚠️ Input styling is split between `.crm-input` in CSS and per-component classes. ❔ Draft saving not checked.

## 7. Permissions and trust

- [ ] Hide actions a user cannot take; when something is locked, say why and who can unlock it.
- [ ] Show record owner and last changed by/at.
- [ ] Activity history and audit trail visible on records.
- [ ] Partial failures reported honestly, never hidden behind success messages.

**Current state:** ✅ Permission hooks and head-only menu items. ⚠️ Activity timeline exists (`ContactTimeline.tsx`). ❔ Owner and last-changed display not checked on every record.

## 8. Accessibility (WCAG 2.2 AA target)

- [ ] Colour is never the only signal: status pills also carry text or an icon.
- [ ] Body text contrast at least 4.5:1; large text 3:1.
- [ ] Every control reachable by keyboard, with a visible focus ring.
- [ ] Icon-only buttons have labels; headings in order; dialogs trap focus.
- [ ] Touch targets at least 44 × 44 px, important for field staff on phones.

**Current state:** ✅ About 318 `aria-label` attributes, 36 `role="dialog"`, and focus styles in about 291 places. ⚠️ Touch targets are mostly 40–44 px (`h-10` appears 95 times, `h-11` 98 times), so some controls are below 44 px. ⚠️ Primary text colour `#3A3E4A` and muted `#8A8F9C` need a contrast check. ❔ Not tested with a screen reader.

## 9. Design system and consistency

- [ ] One brand palette, defined once as tokens.
- [ ] Shared components for button, input, select, table, modal, drawer, pill, empty state, page header — each with default, hover, focus, disabled, loading and error states.
- [ ] No new hard-coded colours in feature code.

**Current state:** ❌ Two colour systems: `globals.css` defines blue (`#1d7ac4`) for inputs and selects, while the design docs, `tokens.json` and most screens use green (`#0E4D3A`, `#0E7A4F`). ❌ About 2,600 hard-coded hex values across `.ts`/`.tsx` files; the most used is `#0E4D3A` (about 400 times). ⚠️ Buttons are string constants in `settings/ui.tsx`, not a `Button` component. ⚠️ Design doc refers to `Button`, `Pill` and `Contacts.dc.html`, which are not in the repo.

## 10. Responsiveness and field use

- [ ] Desktop-first for office users; a fast mobile layout for field staff with the most common actions first.
- [ ] Tables become cards or stacked rows on small screens; key fields stay visible.
- [ ] Clear sync status when offline or on weak networks.

**Current state:** ✅ Page header has a phone layout (`pageTopBar.ts`), and Playwright responsive tests exist (`e2e/responsive.spec.ts`, `e2e/leads-responsive.spec.ts`). ❔ Offline behaviour not checked (service worker exists in `src/app/sw.ts`).

## 11. Performance as UX

- [ ] Show the list first, then details; paginate or virtualise long lists.
- [ ] Stable layouts while data loads (no jumping buttons).
- [ ] Time to first useful screen is the target metric.

**Current state:** ❔ Not measured. Pagination helper exists (`src/lib/shared/pagination.ts`).

## 12. Data visualisation

- [ ] Each chart answers one question; labelled axes and units.
- [ ] A table alternative for every chart.
- [ ] Consistent colour meaning across dashboards; avoid vanity metrics.

**Current state:** ⚠️ Charts in `features/dashboard/components/Charts.tsx` and `features/performance/components/`. Chart colours are defined in `tokens.json` (`series-1` to `series-5`). ❔ Table alternatives not checked.

## 13. Language and locale

- [ ] Plan for text expansion (German runs about 30% longer than English).
- [ ] Malayalam and mixed scripts handled with suitable fonts and line heights.
- [ ] Dates, times, currency and numbers follow the user's locale.

**Current state:** ⚠️ English and Malayalam sign-in exists (`src/lib/auth-fonts.ts`, `login-page.is-ml` in CSS). Dashboard screens appear to be English-only. ❔ Date and currency formatting not audited (`src/lib/date-time.ts` and `src/lib/shared/format.ts` exist).

## 14. Errors, empty states and edge cases

Design these up front, not at the end:

- [ ] No data · no permission · slow network · duplicate record · failed save · deleted record · session expired.
- [ ] Each explains what happened and what to do next.

**Current state:** ✅ `errorText()` shows API messages instead of stack traces (`ui.tsx`). ⚠️ A shared `ErrorBlock` exists, but many screens write their own. ❔ Session-expired handling not checked.

## 15. Measure and iterate

- [ ] Track task completion time, error rate and abandoned forms.
- [ ] Usability test with real reps before full rollout.
- [ ] Change management: short tour, release notes, a way to report problems.

**Current state:** ❌ No analytics or usability test plan in the repo.

---

## Live audit (logged-in Chrome, 1536×730 viewport, local dev)

Screens checked: Dashboard, Contacts, Leads, Opportunities (pipeline), Sales, Tasks, Quotations, Settings.

**What works well**
- Consistent shell: white sidebar, same page header, user menu and notification bell on every page.
- Dashboard surfaces the next action: "Follow-ups needing attention" with Complete / Call / WhatsApp / Log buttons, and "Unassigned leads".
- Clear empty states on Tasks ("Nothing due today.") and on pipeline columns ("No contacts").
- Tables use clear status pills (Paid / Unpaid, Delivered / Placed, Sent / Accepted).
- Settings is organised into a left-hand list with grouped panels.

**Issues found**
1. **Two names for one thing.** The sidebar says "Opportunities", the page is titled "Pipeline". Contacts and Leads also overlap in purpose. Needs a glossary and one label per concept.
2. **Dense tables on a laptop screen.** Leads and Contacts show 8–10 columns at 1536px wide. Secondary columns (Branch, Tags, Source) compete with the main ones. Consider column hiding or a row-detail drawer.
3. **Mixed filter styles.** Sales uses labelled dropdowns and date inputs in a card; Leads and Contacts use a search box with a single Filter button; Tasks uses pill toggles plus dropdowns. Three patterns for the same job.
4. **Status colours differ by screen.** Leads uses blue "New" and amber "Contacted"; Sales uses green "Paid" and red "Unpaid". Worth a shared status-colour map.
5. **Broken image on Settings.** The "Company Logo" placeholder shows alt text ("Company Logo") instead of an image, so the upload preview is not working. Needs checking against the backend upload path.
6. **Pipeline is wide.** Stage columns run off the right edge with a horizontal scrollbar; the first two stages take most of the width while later stages show "0".
7. **Tasks badge.** A red "1" beside Tasks in the sidebar is the only urgent signal; the same count is not shown on the dashboard's overdue tile (which shows 1 too, so they agree, but the meaning is not explained).
8. **Quotations is sparse.** Two rows, no filters beyond status and page size. Fine for now, but it shows the list pattern is not reused.

**Not yet checked:** create/edit forms, drawers and modals, mobile layout, dark-contrast values, keyboard flow, and the Malayalam UI.

## Sources

- Microsoft Learn, Dynamics 365 Sales UI/UX guidance — https://learn.microsoft.com/dynamics365/guidance/develop/ui-ux-guidance-sales-implementations
- UX Matters, "Designing user-centered CRM systems" (June 2026) — https://www.uxmatters.com/mt/archives/2026/06/designing-user-centered-crm-systems-how-ux-design-improves-sales-productivity-and-adoption.php
- Salesforce, UX design principles for sales — https://www.salesforce.com/blog/ux-design-principles-for-sales/
- Eleken, CRM UX design — https://www.eleken.co/blog-posts/crm-ux-design
- WCAG 2.2 — https://www.w3.org/TR/WCAG22/

Note: the search results were mostly vendor and agency content, so treat their claims as guidance, not proof. The accessibility and performance items need real testing before they are signed off.
