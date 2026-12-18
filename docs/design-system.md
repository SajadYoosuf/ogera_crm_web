# Ogera CRM web: design system

How screens in this app are built: the tokens, the shared components, the page layout, and the rules for phones,
tablets and touch. Follow it for every new or changed screen so pages stay consistent and nobody has to restyle
them later. The reasons behind these choices (users, density, accessibility targets) are in
[ui-redesign-guidelines.md](./ui-redesign-guidelines.md).

**The one rule:** build from `@/components/ui` and the tokens below. No hex colours, no one-off fonts, and no
hand-made buttons, dialogs or pills in feature code. If the kit is missing something, add it to the kit (with a
test) and then use it.

---

## 1. Look and feel

- **Navy neutrals with one green.** Navy carries text, borders and surfaces. Ogera green (`brand`) is the colour for
  the main action, the selected state and the accent line. Everything else is neutral.
- **Light, quiet surfaces.** White cards on a soft background, hairline navy borders and small shadows. Strong colour
  is kept for status and danger.
- **Dense but readable.** Built for people working through lists all day: 15px base text on desktop, tabular
  numbers, and short labels in sentence case.
- **Font:** Inter (bundled through `next/font`), with Noto Sans Malayalam for Malayalam text. Don't import other
  fonts. The old `sora` and `dmSans` imports from `@/lib/auth-fonts` belong to the sign-in screen only. Inside the
  dashboard they also break the Vitest run.

## 2. Tokens

Defined in `src/app/globals.css` (`@theme`). Use them as Tailwind classes (`text-navy-600`, `bg-brand-50`,
`rounded-card`, …).

### Colour

| Token | Use for |
| --- | --- |
| `navy-50` | Page tint, table header background, dialog footer bar |
| `navy-100` / `navy-200` | Dividers / borders of cards, fields and buttons |
| `navy-400` | Icons and disabled marks only. **Not for text** (contrast too low) |
| `navy-500` | Muted text, hints, placeholders, table headers |
| `navy-600` / `navy-700` | Body text / labels |
| `navy-800` / `navy-900` | Headings, strong values |
| `brand-50` / `brand-100` | Selected row or option, soft green backgrounds |
| `brand-600` | **The action colour**: focus ring, links, primary button |
| `brand-700` / `brand-800` | Hover / pressed |
| `success-*`, `warning-*`, `danger-*`, `info-*` | Status only (pills, notes, errors) |

Shades that exist: navy 50–900, brand 50/100/300/600/700/800, danger 50/200/600/700, warning 50/200/600,
success 50/200/600, info 50/600. **`navy-950` and `brand-200` do not exist.** Tailwind silently outputs nothing
for them.

### Shape, depth, motion

- Radius: `rounded-control` (fields and buttons, 12px), `rounded-card` (16px), `rounded-dialog` (20px).
- Shadow: `shadow-xs` (fields), `shadow-card` (cards), `shadow-lg` (dialogs and menus), `shadow-brand`
  (primary button).
- Gradient: `bg-brand-gradient`, for the primary button and progress bars only.
- Motion: `animate-dialog-in`, `animate-drawer-in`, `animate-fade-in`. Animate only in response to a user action
  (opening or closing). No entrance animations on page content.

### Type scale

| Use | Classes |
| --- | --- |
| Page title (h1) | `truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl` |
| Section / card title | `CardHeader`, or `text-[15px] font-semibold text-navy-900` |
| Body | `text-sm text-navy-600` |
| Secondary / meta | `text-[13px] text-navy-500` |
| Field label | handled by the kit (`Input`, `Select` …); for legacy forms `.crm-field-label` |
| Numbers | add `tabular-nums` (tables already have it) |

Sentence case everywhere ("Add employee", not "Add Employee"). No ALL-CAPS labels.

## 3. Components (`@/components/ui`)

```ts
import { Button, Card, Modal, StatusPill, /* … */ } from "@/components/ui";
```

| Need | Use | Notes |
| --- | --- | --- |
| Button | `Button` | `variant`: `primary` (one per screen area), `secondary` (default), `ghost` (toolbars, row actions), `danger` (outlined, quiet: a row's Delete or Reject), `destructive` (solid red: the confirm button in a delete or reject dialog). `size`: `sm`, `md`, `lg`. `loading`, `leadingIcon`, `trailingIcon`. |
| Icon-only button | `IconButton` | `label` is required (it becomes `aria-label` and the tooltip). |
| Button look on a `<button>`/`<Link>` | `buttonClass(variant, size, extra)` | |
| Container | `Card` (`padded`, `accent`, `aria-label`) + `CardHeader` | `accent` = thin green top line, for the main card on the page only. |
| Text field | `Input` (`label`, `hint`, `error`, `leading`, `trailing`) | Label, hint and error are wired for screen readers. |
| Long text | `Textarea` | |
| Native dropdown | `Select` | Best in forms and on phones (native picker). |
| Styled dropdown | `SelectMenu` | Option values can't be `""`. Use a token such as `"__all__"` and map it. |
| 2–5 views of one list | `SegmentedControl` | Status filters (All / Pending / Approved …). Renders radios. |
| Tabs that switch panels | `Tabs` | Not for moving between pages. |
| Yes/no | `Checkbox`, `Switch` | The box has a 44px invisible tap area. |
| Dialog | `Modal` (`title`, `description`, `footer`, `size`, `busy`, `initialFocus`) | Handles Escape, the focus trap, returning focus, and the bottom sheet on phones. Put `data-autofocus` on the first field. `busy` blocks closing while saving. |
| Side panel | `Drawer` | Same API as `Modal`. |
| Action menu | `DropdownMenu` (`trigger`, `items`) | Trigger must be a real `<button>`. |
| Status | `StatusPill` (`tone`) | Tones below. Always text, never colour alone. |
| Table | `TableWrap` › `Table` › `THead`/`Th` + `Tr` (`interactive`)/`Td` | `Th`/`Td` take `align="right"` for numbers. |
| Paging | `Pager` (`page`, `pageSize`, `total`, `noun`, `onPage`, `label`) | "Showing 1–25 of 80 tickets" plus page buttons; on phones only the arrows and current page show. |
| Loading | `Skeleton` | Shaped like the content. No full-page spinners. |
| Nothing to show | `EmptyState` (`title`, `description`, `action`) | Say what to do next. |
| Load failed | `ErrorState` (`title`, `description`, `onRetry`) | Gives a "Try again" button. |
| Icons | `UiIcon` (`close`, `alert`, `check`, `info`, `inbox`, `search`, `chevron`, `dots`, `filter`, `trash`, `refresh`) | |
| Filter pills shared with older screens | `@/components/FilterSelect` | Already themed. |

**Status tones**, the same meaning on every screen:

| Tone | Means | Examples |
| --- | --- | --- |
| `info` | New / open | New lead, open ticket |
| `warning` | Waiting / in progress | Pending claim, ticket in progress, high priority |
| `success` | Done / good | Approved, active employee, on field |
| `danger` | Failed / blocked / urgent | Rejected, absent, urgent, SLA breached |
| `neutral` | Inactive / closed | Closed ticket, checked out, inactive |
| `brand` | Ogera role or highlight | Manager role badge |

### `cn` does not merge classes

`cn` only joins strings (it is not `tailwind-merge`). With `className="bg-danger-600"` on a variant that already has
`bg-white`, **the browser picks one, and it may be the wrong one**. That produced invisible white-on-white
"Delete" buttons. To get a different look, pick the right `variant`, or add one to the kit. Use `className` only
for layout (width, margin, grid placement).

## 4. Page template

Every dashboard page has the same structure:

```tsx
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE, PAGE_TOP_BAR_ACTIONS_SINGLE } from "@/components/pageTopBar";
import { Button, Card, Pager } from "@/components/ui";

export default function ThingsPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Things</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        {/* Actions row: count on the left, the one primary action on the right */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-navy-500"><span className="font-medium text-navy-800">{total}</span> things</p>
          <Button variant="primary" leadingIcon={plusIcon}>New thing</Button>
        </div>

        <Card padded={false} accent aria-label="Things">
          {/* Toolbar: search, filters, SegmentedControl. Stacks on phones, one row from sm. */}
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4">…</div>

          {/* Cards for narrow screens, table where it fits (see section 5) */}
          <ul className="divide-y divide-navy-100 xl:hidden">…</ul>
          <TableWrap className="hidden xl:block"><Table>…</Table></TableWrap>

          <Pager page={page} pageSize={PAGE_SIZE} total={total} noun="things" onPage={setPage} label="Things pagination" />
        </Card>
      </div>
    </div>
  );
}
```

- Pages with extra top-bar buttons use `PAGE_TOP_BAR` + `PAGE_TOP_BAR_ACTIONS` instead (they wrap onto a second
  row on phones).
- Handle every state: loading (`Skeleton`), error (`ErrorState` with retry), empty (`EmptyState`, with different
  copy for "no data yet" and "no matches for these filters"), and data.
- Confirmation dialogs: `Modal size="sm"` with footer `Cancel` + `Button variant="destructive"`. Name the action
  on the button ("Delete employee", "Reject claim"), not "OK" or "Yes".

## 5. Responsive and touch rules

Breakpoints are Tailwind's: `sm` 640, `md` 768, `lg` 1024 (the sidebar appears and takes about 320px), `xl` 1280,
`2xl` 1536. Test at **320, 375, 820 (tablet), 1180 (tablet landscape) and 1280**.

1. **Nothing scrolls sideways.** A page must never be wider than the screen. Wrap long text (`min-w-0`, `truncate`,
   `break-words`).
2. **Cards below the width where the table fits.** Measure the table's real width against the content area (window
   minus sidebar from `lg`). Wide tables (≈ 900px: Support, Expense claims, Attendance) show cards until `xl`. A
   table that only fits by scrolling sideways hides its action column, so treat it as a bug.
3. **Tap targets are 44px on touch screens.** Kit controls do this automatically:
   - On phones they use `min-h-11`.
   - On touch screens (`pointer: coarse`, including tablets) a global rule keeps the `.tap` / `.tap-square` hooks
     at 44px, even past `sm`, where mouse users get the denser 36px.
   - If you build a control outside the kit, add `tap` (or `tap-square` for icon buttons) to its class.
4. **Fields are 16px on touch screens** (global rule), so iOS Safari doesn't zoom the page when a field gets focus.
   Don't fight it with `!important` font sizes.
5. **Dialogs become bottom sheets on phones** (the `Modal` does it). Keep the footer to 1–2 buttons. On phones,
   put full-width buttons in a `grid grid-cols-2`.
6. **Root text is 15px with a mouse and 16px on touch.** Size things in `rem` / Tailwind units, so they follow.
   Use px (`text-[13px]`) only for small print that must stay fixed.

## 6. Accessibility checklist

- Every control has a visible label or an `aria-label` (icon buttons, search fields, filters).
- Status is always text, never colour alone. `navy-400` is never used for text.
- Focus is visible (the kit's brand focus ring). Never remove an outline without replacing it.
- Rows that open something are buttons or `Tr interactive` with keyboard support (Enter/Space).
- Errors that block an action use `role="alert"`. Field hints and errors use the kit's `hint` / `error` props.
- Dialogs: a title (the `Modal` labels itself from it), focus goes to the first field, Escape closes, and focus
  returns to the button that opened it.

## 7. Writing

- Name actions by what they do: "Create ticket", "Submit claim", "Delete employee". Keep the same verb in the
  dialog, the button and the toast.
- Empty states say what to do: "No tickets yet" + "Open first ticket".
- Errors say what happened and what to do next: "Couldn't load expense claims" + "Try again". No apologies, no
  vague "Something went wrong".
- Sentence case, no trailing periods on buttons, no "→" on links.

## 8. Before you open a PR

- [ ] Built from `@/components/ui`; no hex colours, no new fonts, no `className` overrides of a variant's colours.
- [ ] Loading, empty, error and data states all handled.
- [ ] Checked at 320, 375, 820, 1180 and 1280: no sideways scroll, no tables cut off at the right edge, and
      dialogs fit on the screen.
- [ ] Every control is reachable and usable by keyboard; icon buttons have labels.
- [ ] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx vitest run` pass. For layout changes, extend
      `e2e/redesign-responsive.spec.ts`, which checks sideways scroll, 44px tap targets and clipped tables at each
      size.

## Reference screens

Built to this system, copy from them: Support (`src/features/tickets/TicketsView.tsx`), Employees
(`src/app/dashboard/employees/page.tsx`), Attendance (`src/features/attendance/AttendanceView.tsx`), Expense claims
(`src/app/dashboard/expenses/page.tsx`), My expenses (`src/app/dashboard/my-expenses/page.tsx`), Leads
(`src/features/leads/LeadsView.tsx`).
