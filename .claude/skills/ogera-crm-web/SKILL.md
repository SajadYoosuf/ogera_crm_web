---
name: ogera-crm-web
description: Project rules for Ogera CRM web (Next.js 16 App Router, React 19, TypeScript strict, Tailwind 4, Redux Toolkit, Vitest, Playwright) that talks to the FastAPI backend in ../ogera_crm_backend. Use for ANY work in this repo — analysing code, debugging and bug fixing, error handling, new features or screens, API clients, hooks, permissions/RBAC gates, mobile-responsive or redesign work, tests, and code review. Its core job is to make every change additive and safe so existing screens keep working.
---

# Ogera CRM Web — Working Rules

Multi-tenant sales CRM front end. Contacts, leads, pipeline (opportunities), sales, quotations, products, tasks, tickets, expenses, attendance, field map, performance, WhatsApp inbox, settings and roles. Browser-only client: **all data comes from the FastAPI backend**. This repo has no database access. The only Next.js route handlers are `src/app/api/dev-log` (dev only) and `src/app/api/quotations/[id]/pdf`.

**Golden rule: a new change must not break working code.** Before you edit, find every caller. Prefer adding new code over changing shared code. Prove the change with lint, types and tests.

---

## 0. Before writing any code

1. **Read `AGENTS.md`.** This is Next.js **16.3**. APIs differ from older versions. Check `node_modules/next/dist/docs/` before you use any Next API (routing, `params`, `searchParams`, metadata, caching, `next/navigation`).
2. Read `README_DESIGN_SYSTEM.md` + `tokens.json` before any UI work.
3. Read `../rule.md` (product rules) when building a feature, if it exists.
4. Read the latest relevant note in `docs/changes/` for the module you touch.
5. Check `git status`. Do not overwrite or revert uncommitted changes you did not make.

---

## 1. Architecture map

```
src/
  app/                      Routes only. Thin shells.
    layout.tsx              Root: Providers (Redux + AuthProvider)
    page.tsx                Login (/)
    dashboard/layout.tsx    AuthGate + DashboardSidebar + <main id="main-content">
    dashboard/<module>/page.tsx   Renders <Suspense><XView/></Suspense>
    sw.ts                   Serwist service worker (disabled in dev)
  features/<module>/        Everything for one domain
    XView.tsx               Screen component ("use client")
    api/<module>.ts         API client functions (call apiCall)
    hooks/useX.ts           Data + state hooks
    components/             Module-only components (modals, badges, rows)
    types.ts, query.ts      Types; URL-state parse/serialize
  components/               Shared UI: DashboardSidebar, AuthGate, ErrorPopup, FilterSelect,
                            SelectField, SearchPicker, DatePicker, DateRangePicker, PhoneField,
                            PageHeader, RowActionMenu, Spinner, access/RequireHead, settings/*
  context/AuthContext.tsx   Token, user, setSession, clearSession, canDo
  hooks/                    usePermission (useCan/useCanDo), useEnumOptions, useFloatingPopover,
                            usePopoverFit, useOnlineStatus
  lib/api/auth.ts           API_BASE_URL, request(), apiCall(), ApiError, errorFromResponse
  lib/api/*.ts              Cross-module clients (employees, settings, attendance, ...)
  lib/shared/               roles.ts, format.ts, pagination.ts, csv.ts, avatar.ts
  lib/date-time.ts          parseApiDate (UTC timestamps without Z)
  store/                    Redux: lookupsSlice (employees, leadSources, branches cache)
tests/                      Vitest unit + component (jsdom). tests/integration separate.
e2e/                        Playwright. Backend stubbed by e2e/fixtures/api.ts. Projects: desktop + mobile (Pixel 7)
```

Path alias: `@/*` = `src/*`.

### Layering rules (do not break)

- `app/**/page.tsx` contains no logic. It imports a View from `features/`. If the View reads `useSearchParams`, wrap it in `<Suspense>`.
- Views call hooks. Hooks call `features/<module>/api/*`. API files call `apiCall` from `@/lib/api/auth`. **Never call `fetch` directly** for backend calls.
- Get the token from `useAuth().token`. **Never** read `localStorage` or `sessionStorage` for the token or user. Only `AuthContext` touches the storage keys `ogera_access_token` and `ogera_user`.
- One feature may import another feature's **api** (for example, sales imports `listBranches` from contacts). Do not import another feature's internal components. If two features need the same component, move it into `src/components/`.
- Shared lookups (employees, lead sources, branches) come from the Redux `lookupsSlice`. Enum options come from `useEnumOptions` (5-minute cache, cleared on logout via `invalidateEnumOptions`). Do not refetch them per modal.

---

## 2. API and error-handling contract

`apiCall<T>(token, method, path, body?, timeoutMs?)` in `src/lib/api/auth.ts`:

- Prefixes `${NEXT_PUBLIC_API_BASE_URL}/api/v1`. Paths look like `/sales`, `/contacts/${id}`.
- 15-second timeout. Checks `navigator.onLine` first.
- Throws `ApiError` with `kind`: `offline | network | timeout | cancelled | invalid_credentials | inactive_account | web_not_allowed | forbidden | validation | server | unknown`, plus `status`, `message`, `missingFields` (409 with `missing_fields`), and `retryable`.
- Parses FastAPI `{detail: string}`, `{detail: [{msg}]}` and `{detail: {message}}`.
- 401 becomes "session expired". 403 becomes `forbidden`.

### Rules

- Build query strings with `URLSearchParams`. Skip `undefined`, `null` and `""` (copy the pattern in `features/sales/api/sales.ts`).
- Type every response. Put types in `features/<module>/types.ts` or next to the client.
- Money and quantities arrive as **decimal strings**. Do not do float maths on them. Use `features/sales/money.ts` and `lib/shared/format.ts`.
- Dates: API timestamps are UTC, sometimes without the `Z`. Always parse them with `parseApiDate`. Date filters sent to the API are `YYYY-MM-DD` in **IST**.
- In the UI, show `error.message` from `ApiError`. It is already user-friendly. Do not show raw `JSON` or stack traces.
- When `err.retryable` is true, offer a "Try again" button (bump a `reloadKey`).
- When `kind === "invalid_credentials"`, the session is dead. Route through `clearSession()`. Do not loop.
- When `kind === "forbidden"`, show a "no permission" message. Do not retry.
- For a 409 with `missingFields`, highlight those fields.
- Errors raised while a modal is open: use `ErrorPopup`. An inline banner can sit outside the visible area of a scrolling modal.
- Every async effect must guard against stale results:
  ```ts
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    listX(token, query)
      .then((d) => { if (!cancelled) { setData(d); setError(null); } })
      .catch((e) => { if (!cancelled) setError(e instanceof ApiError ? e.message : "Something went wrong."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, query, reloadKey]);
  ```
- Every mutation button: disable it while the request is in flight to prevent a double submit. Sales create uses an `idempotency_key`; keep that pattern for any create that costs money.
- Never swallow an error silently unless a comment says why (see `useEnumOptions`).
- Lists must handle all four states: loading, error (with retry), empty (with the action still visible), and data.

---

## 3. Auth, roles and permissions

- `useAuth()` gives `{ token, user, isLoading, setSession, clearSession, canDo }`. `user.role` is the role slug. `user.permissions` is a list of `"resource:action"` strings. `user.dataScope` is `own | team | all`.
- Action gates: `useCan("leads", "export")` or `useCanDo()`. Admin always passes.
- Head-only (admin or manager) pages: wrap the page in `<RequireHead title="...">`. Use `isHeadRole` / `isLeadHead` from `lib/shared/roles.ts`. Do not compare role strings inline.
- Sidebar visibility: `HEAD_ONLY_MENU` and `STAFF_ONLY_MENU` in `DashboardSidebar.tsx`. Register new pages there.
- **The server enforces every rule.** UI gates only hide what the user cannot do. Never filter data on the client for security. Never trust a role check for safety.
- After logout, a different tenant may sign in. Any new module-level cache must be cleared in `clearSession()` (as `resetLookups` and `invalidateEnumOptions` are).

---

## 4. Mobile responsive rules (required on every screen)

The bar is `e2e/responsive.spec.ts`: no horizontal overflow, no clipped content, and no empty right gutter at widths from **280px** (Galaxy Fold, folded) to 1366px, including landscape phones, foldables and tablets.

- Build mobile-first. Base classes target phones. Add `sm:`, `md:` and `lg:` for larger screens (the existing code mostly uses `sm:` and `md:`).
- Tables: show a card list on phones (`<ul className="space-y-3 md:hidden">`) and the table from `md:` up (`hidden md:block`). See `SalesView.tsx`.
- Modals: bottom sheet on phones, centred from `sm:` up. Use `max-h-[90dvh] overflow-y-auto` and bottom padding of `max(1.25rem, env(safe-area-inset-bottom))`. See `features/sales/components/Modal.tsx`. Close on Escape and on a backdrop click. Set `role="dialog"`, `aria-modal`, `aria-labelledby`.
- Drawers: full width on phones, `max-w-[440-480px]` from `sm:` up.
- Touch targets must be at least 44px (`h-11` / `min-h-[44px]`). Inputs need font size 16px or more on phones, or iOS zooms in.
- Use `dvh`, not `vh`, for full-height layouts. The dashboard shell uses `h-dvh`.
- Long text (names, addresses) needs `min-w-0` + `truncate` or `break-words`. Flex children that hold text need `min-w-0`.
- Toolbars: `flex-col sm:flex-row`, `w-full sm:w-auto`. Filters wrap or move into `FilterPanel` on phones.
- Do not use fixed pixel widths larger than 280px without a responsive override.
- The mobile hamburger is fixed in the top-left corner. Leave space for it in page headers (use `PageHeader` / `pageTopBar`).
- Popovers: use `useFloatingPopover` / `usePopoverFit` so they stay on screen.
- Dev on a phone: `next.config.ts` `allowedDevOrigins` must contain the phone's LAN IP, or buttons do nothing.

---

## 5. Design system (short version)

- Fonts: **Sora** for headings and big numbers. **DM Sans** for everything else.
- Colours come from `tokens.json` by name: `accent-green #0E7A4F` (the one primary action), `brand-deep-green #0E4D3A` (headings), `body-bg #F3F6F4`, borders `#E5E7EA` / `#DEE1E5`, `danger #B42323` on `#FDECEC`.
- One primary (solid green) button per screen or modal. Everything else is secondary (white with a border).
- Reuse the global classes in `globals.css`: `.crm-input`, `.crm-select`, `.crm-textarea`, `.crm-field-label`, `.crm-section`, `.crm-section-title`. Native `<select>` elements are already styled globally. Use `FilterSelect` for themed dropdowns.
- Status pills: reuse an existing tint/text pair from `tokens.json`. Do not invent new hues.
- Empty state: icon badge + heading + subtext, with the action button still visible.
- No gradients and no decorative shadows. Respect `prefers-reduced-motion`.
- Accessibility: labels on every input, `aria-label` on icon-only buttons, visible focus rings, keyboard reachable menus. Keep the "Skip to content" link working.

---

## 5a. Redesign rule: design the screen fresh, never reskin the old one

The owner has asked this many times. A redesign that keeps the old layout and only swaps colours, borders and
fonts is rejected. For every screen you redesign:

1. **Start from the job, not the old markup.** Write down who opens the screen, what they must see in the first
   second, and the one or two actions they came for. The old screen is a list of data and actions to keep, nothing more.
2. **Research first.** Look at how strong products solve the same screen (Stripe, Linear, Zoho, Freshsales,
   HubSpot, Pipedrive, Notion). Pick the pattern that fits the job and say why. Use the ui-ux-pro-max and
   frontend-design skills.
3. **Make a layout plan before code**: hierarchy, grid, what is in the first screen on a phone and on a desktop.
4. **Ogera's own look, the same on every screen** (shared kit `@/components/ui`): navy + Ogera green, Sora for
   headings and big numbers, the dark navy-to-green hero tile used for the one key figure, compact summary strips
   (`SummaryTile`), icon actions with tooltips for row actions (an eye for "open"), status pills from the kit.
   Every summary tile has an icon chip top-right (`SummaryTile icon={...}`, lucide-react), as on the Dashboard.
   Main page actions carry a leading icon (Plus for New/Add, Wallet for Record payment). Detail pages follow the
   quote and sale pages: dark header band with the key figure and a stage track, a "Next step" card with the one
   primary action, `LineItemsTable` for products, then details and history.
5. **Align everything to one grid.** Money columns right-aligned with tabular figures, totals lined up under the
   column they add up, labels and values with clear contrast. No content stuck at the far right of a wide empty row.
6. **Check it in the browser** at desktop and phone width and compare with the plan before you call it done.

---

## 6. Workflow by task type

### A. Analyse or explore

1. Map the feature: `page.tsx`, then View, then hooks, then api, then backend path.
2. Grep the backend contract, if available: `../ogera_crm_backend/routes/<module>.py`.
3. Report with `file:line` references. Note anything that differs from these rules.

### B. Bug fix (follow `superpowers:systematic-debugging` if available)

1. **Reproduce first.** Write down the exact steps, the role (admin, manager or staff) and the viewport (phone or desktop).
2. Find the root cause, not the symptom. Common root causes in this repo:
   - Stale async result: a missing `cancelled` guard, or a missing effect dependency.
   - The token was read from storage instead of `useAuth()`.
   - A UTC date was parsed without `parseApiDate` (off by 5:30 for IST).
   - Float maths was done on decimal strings.
   - `useSearchParams` was used without a `<Suspense>` boundary (build error).
   - A stale test mock or fixture after an API shape change (update `e2e/fixtures/api.ts` and `tests/` fixtures).
   - A role gate checked the wrong field (`role` compared with `role_slug`; login returns `role_slug`).
   - A cache was not cleared on logout, so data leaked across tenants.
   - Overflow on phones: a missing `min-w-0`, a fixed width, or a table without a card fallback.
3. Write a failing test that shows the bug (`tests/<module>/*.test.ts(x)`). Then fix it.
4. Make the smallest fix that solves the root cause. Do not refactor nearby code in the same change.
5. Run the verification gate (section 8).

### C. New feature (follow `superpowers:brainstorming`, then `writing-plans`, for anything bigger than one file)

1. Confirm the backend endpoint, request and response shape. Do not invent fields. If the backend does not exist yet, say so and stub behind a typed client.
2. Create the module **additively**:
   - `src/features/<module>/types.ts`
   - `src/features/<module>/api/<module>.ts` (uses `apiCall`)
   - `src/features/<module>/hooks/use<Module>.ts`
   - `src/features/<module>/components/*`
   - `src/features/<module>/<Module>View.tsx`
   - `src/app/dashboard/<module>/page.tsx` (thin, with Suspense if it uses the URL)
   - A sidebar entry in `DashboardSidebar.tsx` (plus a `HEAD_ONLY_MENU` entry if needed)
   - Permission gates with `useCan`, or `RequireHead`
3. Keep filters, sort and page in the URL (`query.ts` with parse/serialize; see sales). Debounce search by 300ms. Changing a filter resets to page 1.
4. Pagination: use `pageItems()` from `lib/shared/pagination.ts`.
5. Mobile layout first (section 4). Then desktop.
6. Tests: unit tests for `query.ts` and pure helpers, a component test for the View states, and an e2e spec with a stubbed API. Add the route to `PAGES` in `e2e/responsive.spec.ts`.
7. Add `docs/changes/YYYY-MM-DD-<feature>.md`: what changed, which files, which endpoints.

### D. Change existing or shared code

- **Before editing anything shared** (`components/`, `hooks/`, `lib/`, `context/`, `store/`, `globals.css`, `DashboardSidebar`), list every caller:
  ```bash
  grep -rn "ComponentOrFunctionName" src tests e2e
  ```
- Keep the existing signature. Add **optional** props or parameters with defaults that keep the current behaviour. Do not rename or remove exports. If a breaking change cannot be avoided, update every caller in the same change and say so.
- `globals.css` changes affect every screen. Prefer Tailwind classes on the component. If you must change a global style, check the responsive e2e on several pages.
- `apiCall`, `request` and `errorFromResponse` are used by every module. Change them only with tests in `tests/api/auth-client.test.ts`.
- `AuthContext` changes: check login, logout, a page reload (session restore) and the permission gates.
- Do not change an API response type without checking the backend and every consumer.

---

## 7. Do-not-break checklist (run in your head before finishing)

- [ ] Every caller of a changed shared export still compiles and behaves the same.
- [ ] No direct `fetch` to the backend. No token read from storage.
- [ ] Loading, error (+ retry), empty and data states are all handled. No unhandled promise rejections.
- [ ] Async effects have cancel guards. Mutation buttons are disabled while in flight.
- [ ] Works at 280px, 375px, 768px and 1366px: no horizontal scroll, touch targets of 44px or more.
- [ ] Admin, manager and staff each see the right things. Server rules are not duplicated as security.
- [ ] Dates use `parseApiDate`. IST is used for date filters. Money stays a string.
- [ ] Next 16 APIs were checked in `node_modules/next/dist/docs/`.
- [ ] No unrelated reformatting, renames or "cleanups" in the diff.
- [ ] Tests and e2e fixtures are updated if an API shape changed.

---

## 8. Verification gate (all must pass before you call the work done)

```bash
npx tsc --noEmit          # types
npm run lint              # ESLint (next core-web-vitals + typescript)
npm test                  # Vitest unit + component
npm run test:e2e          # Playwright desktop + mobile (stubbed backend)
npx playwright test e2e/responsive.spec.ts --project=desktop   # for UI changes
npm run build             # production build (webpack); catches Suspense and server/client errors
```

Run the narrowest test first while you work (`npx vitest run tests/sales`), then the full gate. Report real output. If something fails or was skipped, say so. Do not claim success without running it.

---

## 9. Conventions

- Mark client components with `"use client"`. Keep server-only code out of features.
- Comments explain **why**, in plain sentences (match the existing style).
- Name things after the domain: `listSales`, `useSalesRegister`, `SaleBadges`.
- Commits: `feat(web/<module>): ...`, `fix(web/<module>): ...`, `test(...)`, `perf(...)`. One logical change per commit. Branch first if you are on `main`.
- Do not commit `.env`, `.playwright-mcp/`, `test-results/` or `next-env.d.ts` churn.
- Environment: `NEXT_PUBLIC_API_BASE_URL` = backend origin only (no `/api/v1`). If it is unset, the client falls back to production `https://api.crm.ogera.biz`. Beware of this when testing locally.
