# Ogera CRM — Frontend Audit and Redesign Plan

Branch: `feat/ui-redesign` (from `feat/sales-lifecycle-refactoring` @ `0a4bd31`)
Scope: web app in this folder. Backend (`ogera_crm_backend`) is out of scope except where it affects the frontend.
Status: **audit complete, plan awaiting approval. No UI code changed yet.**

Related: [ui-redesign-guidelines.md](ui-redesign-guidelines.md) (what to care about), this file (what we will do and in what order).

---

## 1. What was audited

| Area | How | Result |
|---|---|---|
| Code security (XSS sinks, storage, links, headers, env, service worker, API routes) | Source scan + file reads | 8 findings, section 3 |
| Dependencies | `npm audit --omit=dev` | 8 advisories (2 critical, 6 high), section 3 |
| Lint | `eslint src` | 13 errors |
| Type check | `tsc --noEmit` | 1 error (`RolesTab.tsx:102`) |
| Unit tests | `vitest run` | 281 tests: 274 pass, 7 fail in 3 files |
| Screens (logged in, Chrome, desktop) | Browser | 8 screens, see [guidelines live audit](ui-redesign-guidelines.md#live-audit-logged-in-chrome-1536730-viewport-local-dev) |
| Forms and modals | Browser | Add Contact, New Lead (empty-submit validation), New Sale |
| Mobile layout | Browser | **Not verified.** The in-app browser is not logged in, and Chrome would not resize. |
| Routes | Folder scan | 24 dashboard pages + 2 public pages (`/`, `/forgot-password`) + 2 API routes |
| Dialogs | Grep | 36 `role="dialog"` usages |

**Not audited yet:** every settings tab, every modal body, drawers, keyboard-only flow, screen-reader behaviour, contrast values, Malayalam UI, and offline behaviour. These go into Phase 0 below.

---

## 2. Current UI state (short)

- **Stack:** Next.js 16.3.4, React 19.2.8, Tailwind v4, Redux Toolkit (small store), React context for auth.
- **Styling:** three layers that disagree.
  1. `globals.css` defines a blue palette (`--blue: #1d7ac4`) and styles inputs and selects with it.
  2. `tokens.json` and `README_DESIGN_SYSTEM.md` define a green palette (`#0E4D3A`, `#0E7A4F`).
  3. Components use hard-coded hex values. About 2,600 occurrences; `#0E4D3A` alone appears about 400 times.
- **Shared button and state helpers:** string constants in `src/components/settings/ui.tsx`, not a `Button` component. `ErrorBlock`, `Toast`, `Spinner` are also defined there.
- **Dialogs:** each feature has its own modal (about 36 `role="dialog"`). No shared Modal / Drawer primitive with focus trap guarantees, although `src/features/sales/components/Modal.tsx` exists.
- **Fonts:** Sora + DM Sans via `next/font` on sign-in; dashboard layout loads DM Sans only, while many headings name `'Sora'` inline. Fallback is likely on dashboard pages (not browser-confirmed).
- **Theme:** light only; `color-scheme: light` is pinned.
- **Naming drift:** sidebar "Opportunities" = page "Pipeline". Leads and Contacts overlap. Modal titles differ ("Add Contact" vs "New lead"; button "Add lead").

---

## 3. Frontend security findings

Severity: **High** = exploitable or leaks personal data with a realistic path; **Medium** = weakens defence in depth; **Low** = hygiene.

| # | Sev | Finding | Evidence | Fix |
|---|---|---|---|---|
| S1 | **High** | **JWT stored in `localStorage`** (`ogera_access_token`, `ogera_user`). Any XSS can read it and keep working after logout. `AuthContext.tsx` comments still say `sessionStorage`, so the docs are wrong too. | `src/context/AuthContext.tsx:115-144`, confirmed in Chrome (`lsKeys` includes `ogera_access_token`) | Move to an `httpOnly`, `Secure`, `SameSite` cookie set by the backend, or at least keep the token in memory and refresh it. Needs a backend change; agree the approach first. |
| S2 | **High** | **No Content-Security-Policy and no security headers.** `next.config.ts` and `vercel.json` set none; no `middleware.ts`. Response headers checked: none of CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, HSTS, Permissions-Policy. (Checked on the dev server; production headers not checked.) | `next.config.ts`, `vercel.json`, curl on `localhost:3000` | Add `headers()` in `next.config.ts` with a CSP (`default-src 'self'`; allow the API origin, Firebase, Google Fonts, map tiles) plus the standard headers. Test in dev and prod builds. Pairs with S1 to limit XSS impact. |
| S3 | **High** (dependency) | **Next.js 16.3.4 has known advisories**, including 2 critical in the `next` package (many are fixed in 16.5.1). Some concern features this app does not use (`next/og`, Image Optimization, `use cache`), but the version should still be upgraded. | `npm audit --omit=dev`: `next` range 16.0.0–16.4.4, fix 16.5.1 | Upgrade `next` (and `eslint-config-next`) to 16.5.x, rebuild, rerun tests and smoke test. |
| S4 | **High** (dependency) | **`websocket-driver` ≤0.8.2 (critical)** comes in transitively, probably via the dev-server or Firebase dependency tree. | `npm audit`, 8 advisories | Check which package pulls it in (`npm ls websocket-driver`) and upgrade or override it. Confirm it is not in the production bundle. |
| S5 | Medium | **Firebase dependency advisories** (`firebase` 13.1.0 flagged via `@firebase/firestore`, `@grpc/grpc-js`). The app may not use Firestore at all. | `npm audit`: `@firebase/firestore`, `@grpc/grpc-js` high | Confirm Firestore is unused (`grep firestore src`), remove the unused package or upgrade. |
| S6 | Medium | **Personal data written to the browser console** in production: contact name, phone, address and district are logged on every render of the quotation summary card. Also "contact from the page" on the new-quote page. | `src/features/quotations/components/ContactSummaryCard.tsx:29-35`, `src/app/dashboard/contacts/[id]/quotations/new/page.tsx:35` | Remove these `console.log` calls before merge. Add an ESLint rule `no-console` (allow `warn`/`error`). |
| S7 | Medium | **Hard-coded fallback backend IP** `192.168.0.105:8000` in the client bundle when `NEXT_PUBLIC_API_BASE_URL` is unset. A production build without the env var silently calls a LAN address. | `src/lib/api/auth.ts:2`, `src/app/api/quotations/[id]/pdf/route.ts:25` | Fail the build (or show a visible error) when the env var is missing in production. Remove the LAN IP from source. |
| S8 | Low | **Service worker caches API responses in Cache Storage** (`api-data`, 24 h). The match rules use paths like `/leads`, but the real API paths are `/api/v1/...`, so the rule probably never matches. Cache is currently empty. If the rule starts matching, cached personal data would survive logout. Logout does not clear Cache Storage. | `src/app/sw.ts:58-70`; Chrome: `caches.keys()` = `["api-data"]`, 0 entries | Either delete the rule or make the rule match the real paths and clear all caches on logout. Decide whether offline reading of contacts is wanted at all (it is personal data on a shared device). |

### Things checked and found acceptable

- **No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function`** in `src/`.
- **Tokens are not put in URLs.** The PDF route forwards the `Authorization` header server-side and documents this.
- **External links use `rel="noopener noreferrer"`** (the three `target="_blank"` links checked).
- **Dev-only routes** (`/api/dev-log`) return 404 in production.
- **`.env` files are gitignored** and none are tracked. `.env.local` contains only `NEXT_PUBLIC_*` values, which are public by design. Firebase's own key is public; the admin SDK key file is outside the repo.
- **The PDF route** validates the quote ID with `encodeURIComponent` and forwards the caller's token, so the backend still checks access.
- **Route protection** is client-side (`AuthGate` redirects to `/` when no token). That only hides pages. The backend must enforce permissions, which the audit did not verify.

---

## 4. Code health (blocking for a redesign branch)

1. **TypeScript error** — `src/components/settings/RolesTab.tsx:102`: `Level` type includes `"custom"` but the parameter does not. Fix before any other change; the production build will likely fail on it.
2. **13 ESLint errors**, 12 of them `react-hooks/set-state-in-effect`, plus one `prefer-const` in `QuotePDFDocument.tsx:303`. These are in the files a redesign will touch (modals, lists, quotations, tickets). Fix while redesigning those files.
3. **7 failing tests** in three files:
   - `tests/components/employees-page.test.tsx` (5 cases): admin/manager visibility rules.
   - `tests/components/lead-settings-tabs.test.tsx` (1 case): settings tab visibility by role.
   - `tests/leads/lead-task-actions.test.tsx` (1 case): reschedule time built from local date.
   These may be real regressions in role-based visibility, so treat them as a security-relevant check, not just a UI test.
4. **Stale comments** in `AuthContext.tsx` (sessionStorage vs localStorage).

---

## 5. Usability findings from the live audit

Full list is in [guidelines live audit](ui-redesign-guidelines.md#live-audit-logged-in-chrome-1536730-viewport-local-dev). Summary of what the redesign must fix:

1. Two names for one thing (Opportunities / Pipeline; Leads / Contacts overlap).
2. Dense tables on a 1536px-wide laptop (Leads and Contacts show 8–10 columns).
3. Three different filter patterns (Sales, Leads/Contacts, Tasks).
4. Status colours differ between screens (Leads blue/amber, Sales green/red).
5. **Validation errors appear in a popup with an OK button** (`Phone number is required`) instead of an inline message next to the field.
6. Modal naming inconsistent: "Add Contact" modal vs "New lead" modal with an "Add lead" button.
7. Broken company-logo preview on Settings (alt text shows, image does not load).
8. Pipeline columns overflow horizontally; later stages sit off-screen.

---

## 6. Plan

### Phase 0 — Decisions and gaps (no code)

- [x] **D1. Brand colour — DECIDED: Theme 1, navy neutrals + Ogera green accent.** Navy replaces the greys (text, borders, sidebar, headings); green stays the action colour (primary button, active state, success). The blue input and focus styles in `globals.css` are replaced. Token values are in the "Theme 1 tokens" appendix below.
- [ ] **D2. Auth storage:** approve moving the JWT to an httpOnly cookie (needs backend change), or keep `localStorage` with a stricter CSP for now? *Recommendation: cookie, as a separate backend task.*
- [ ] **D3. Offline / service worker:** keep offline reading of contacts, or remove the API cache rule? *Recommendation: remove until there is a clear need, because the data is personal.*
- [ ] **D4. Terminology:** confirm the glossary (Lead, Contact, Opportunity or Pipeline, Sale, Quotation).
- [ ] **D5. Who uses the app:** confirm the roles and their daily top tasks (see guidelines §1).
- [ ] **Audit gaps to close:** settings tabs, drawers, keyboard flow, mobile layout (needs a logged-in mobile session), contrast values, Malayalam UI.

### Phase 1 — Stabilise (small, safe, before any visual change)

1. Fix the TypeScript error in `RolesTab.tsx`.
2. Fix the 7 failing tests; for the role-visibility ones, confirm the expected behaviour with the backend first.
3. Remove personal-data `console.log` calls (S6) and add `no-console`.
4. Remove the LAN IP fallback and fail loudly when `NEXT_PUBLIC_API_BASE_URL` is missing in production (S7).
5. Upgrade `next` to 16.5.x and resolve `websocket-driver` / Firebase advisories (S3–S5). Rerun tests, build and smoke test.
6. Add security headers and a CSP in `next.config.ts` (S2), tested in dev and a production build.
7. Decide and fix the service-worker cache rule and clear caches on logout (S8, D3).

*Exit criteria: `tsc` clean, `eslint` 0 errors, `vitest` green, `npm audit --omit=dev` no critical/high in app code, headers present on a production build.*

#### Phase 1 result (done on `feat/ui-redesign`, uncommitted)

| Item | Result |
|---|---|
| TypeScript error (`RolesTab.tsx`) | Fixed. `tsc --noEmit` is clean. |
| Failing tests | 281 of 281 pass. Three tests were out of date, not regressions: the settings tab key was renamed `contact_fields` → `products_fields`; the admin-only `roles` tab was missing from the expected list; the reschedule test used a fixed date (5 Dec 2026) that is now in the past. The five employees tests passed on their own and failed only under load. Manager and staff do not see the admin-only tab, as designed. |
| S6 console logging | Removed the debug logs that printed customer names, phones and addresses. New ESLint rule `no-console` (allows info, warn, error); the three dev-only trace calls are marked. |
| S7 LAN IP fallback | Removed. A production build now fails with a clear message if `NEXT_PUBLIC_API_BASE_URL` is not set (tested). Development and tests fall back to `http://localhost:8000`. The PDF route now shares the same value. **Check that the Vercel project has this variable set before the next deploy.** |
| S3 Next.js | Upgraded 16.3.4 → 16.5.1. The `next` advisories are gone. |
| S4 websocket-driver, source-map-js | Patched (0.8.3 and 1.3.0). |
| S5 Firebase advisories | 4 high advisories remain (`firebase`, `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js`). `npm` offers no real fix (it suggests downgrading to 9.14.0, and even the latest 13.4.0 is flagged). The app imports only `firebase/app` and `firebase/messaging`, so Firestore and gRPC are not in the browser bundle. Accepted for now; recheck when Firebase publishes a fix. |
| S2 Security headers | Added in `next.config.ts`: Content-Security-Policy, X-Frame-Options DENY, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and HSTS in production. Verified in Chrome on the dev server: dashboard and field map render, map tiles and images load, the configured backend is allowed, other hosts are blocked. Not yet tested on a deployed production build. **Known gap:** `script-src` still allows `'unsafe-inline'` because Next.js adds inline scripts; a per-request nonce is a follow-up. |
| Production build | `npm run build` passes. |
| S1 token in `localStorage` | **Not started.** Needs decision D2 and a backend change. |
| S8 service-worker cache | **Not started.** Needs decision D3. |
| ESLint | 13 errors remain (12 `react-hooks/set-state-in-effect`, 1 `prefer-const`) in files that the redesign will rewrite; fixed there. |

### Phase 2 — Design foundation

1. Pick one palette (D1) and move every colour into tokens; replace the blue input styles in `globals.css`.
2. Build shared primitives, each with default / hover / focus / disabled / loading / error states:
   - `Button` (primary, secondary, destructive, icon) — replaces `ui.tsx` string constants.
   - `Input`, `Select`, `Textarea`, `Field` (label + help + inline error).
   - `Modal` and `Drawer` with focus trap, Esc to close, return focus.
   - `StatusPill` with one shared status-to-colour map.
   - `EmptyState`, `ErrorState`, `Skeleton`.
   - `PageHeader` (title, subtitle, actions).
   - `DataTable` (sticky header, column visibility, row actions, keyboard navigation).
3. Set up typography: load Sora on every page, or drop it from headings and use DM Sans throughout (decide with D4).
4. Replace `ErrorPopup` for validation with inline `Field` errors.

### Phase 3 — Screen redesign, in order of daily use

1. **Dashboard** — keep the next-action focus; tidy the tiles.
2. **Leads** and **Contacts** — one list pattern, column priorities, saved filter bar, fix the naming overlap.
3. **Pipeline / Opportunities** — single name, fit columns, clear stage totals.
4. **Tasks** — keep the empty state; align filters with the list pattern.
5. **Sales** and **New sale** — the form is already clear; apply the new field and totals components.
6. **Quotations** — apply the list pattern; check the PDF preview.
7. **Settings** — audit each tab; fix the logo preview; use the shared panel and form.
8. **Secondary screens**: Products, Support, WhatsApp inbox, Field map, Attendance, Expenses, Performance.
9. **Public pages**: sign-in and forgot-password (already branded; align tokens).

Each screen: redesign → Chrome check (desktop and mobile) → tests → lint → commit.

### Phase 4 — Mobile and field use

- Check every screen at 375px in a logged-in session (needs a test login from you).
- Tables become cards or stacked rows below 640px.
- Touch targets at least 44px (the audit found many 40px buttons).

### Phase 5 — Accessibility and quality gate

- Keyboard-only walkthrough of every flow.
- Screen-reader pass on the top five flows.
- Contrast check for every text token (WCAG 2.2 AA).
- Visual regression tests for the shared primitives (Playwright already exists in `e2e/`).

---

## 7. What I need from you

1. Answers to **D1–D5** (or accept the recommendations).
2. A **test login** for the mobile check (use a test account only).
3. Confirm whether **backend changes** are allowed for S1 (cookie auth) and S8 (cache headers). These affect the backend team.
4. Confirm the order: **Phase 1 first**, then the design foundation.

Once you confirm, I'll start Phase 1 on `feat/ui-redesign`, one commit per item, and report the result of each check.

---

## Appendix — Theme 1 tokens (navy + green)

Source palette: the ten-step navy scale shared in chat (Deep Navy → Arctic Haze) plus the existing Ogera green. Contrast figures are WCAG ratios computed from the hex values. These are proposed starting values; confirm in Phase 2.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `navy-900` | `#0A1B2E` | Headings, sidebar bottom | 16:1 on `#F2F6FB` |
| `navy-800` | `#112A46` | Sidebar, primary headings | 14.5:1 on white |
| `navy-700` | `#1B3B5A` | Hover on navy | 11.5:1 on white |
| `navy-600` | `#34506D` | Body text | 8.4:1 on white |
| `navy-500` | `#557392` | Muted text, icons | 4.9:1 on white, 4.6:1 on `#F2F6FB` (minimum) |
| `navy-400` | `#7A8CA6` | Disabled, placeholder icons. **Not for text.** | 3.4:1 on white |
| `navy-300` | `#A1B2C4` | Dividers on navy, subtle borders | — |
| `navy-200` | `#C4D2E1` | Borders | — |
| `navy-100` | `#E1E8F0` | Hover rows, chip backgrounds | — |
| `navy-50` | `#F2F6FB` | Page canvas | — |
| `surface` | `#FFFFFF` | Cards, modals, inputs | — |
| `green-600` (action) | `#0E7A4F` | Primary button, active state | white text 5.4:1 |
| `green-700` (action hover) | to be chosen, darker than `#0E7A4F` | Button hover | must stay ≥ 4.5:1 with white |
| `green-on-navy` | `#34D399` | Active indicator on the navy sidebar | — |

Semantic colours (separate from the brand scale, one pair each): success, warning, danger, info. Keep the existing pill pairs from `tokens.json` until Phase 2 reviews them.

Rules for the redesign:
- Text is never lighter than `navy-500`.
- No gradients or imagery behind tables, lists or forms.
- One primary (green) button per view.
- Status is never colour alone: pills also carry text.

**Font — DECIDED: Inter for everything** (headings, body, tables, numbers), with Noto Sans Malayalam as the fallback for Malayalam text. Loaded once through `next/font`, self-hosted, on every page including the dashboard. Hierarchy comes from size and weight (400, 500, 600), not from a second family. Use tabular numbers (`font-variant-numeric: tabular-nums`) for amounts, phone numbers and table columns. Body 13–14px, table text 13px, nothing below 12px. Sora is dropped from the dashboard; it may stay on the sign-in hero only if the brand wants it.

---

## Appendix — Commands used

```powershell
npm audit --omit=dev
npx eslint src
npx tsc --noEmit
npx vitest run
```

## Phase 2 result (design foundation)

- **Tokens** in `src/app/globals.css`: navy scale, brand green, semantic pairs, radii (8/12/16), navy-tinted shadows, animations. Legacy `--blue`, `--ink`, `--muted` etc. are aliases of the new tokens, so every existing screen already picks up the new palette.
- **Font**: Inter via `next/font` with Noto Sans Malayalam fallback; DM Sans removed.
- **Shared components** in `src/components/ui/`: Button, IconButton, Input, Select, Textarea, Field, Modal, Drawer, StatusPill, EmptyState, ErrorState, Skeleton, Card. Overlays share `src/hooks/useOverlayBehavior.ts` (focus trap, Escape, scroll lock, focus restore, busy lock).
- **Style guide**: `/design-system` (development only, 404 in production).
- **Verified**: tsc clean, 281/281 tests, dev render of Dashboard, Leads and New sale with the new font, dialog focus/Escape/validation checked in Chrome. Not yet verified: mobile layout, production build, DataTable (planned with Leads in Phase 3).
- **Lint**: 13 older errors remain; to be fixed as those files are redesigned.

### Phase 2 addendum: libraries and charts

- Installed: `radix-ui`, `recharts`, `@tanstack/react-table`, `sonner`, `cmdk`, `lucide-react`. Production audit unchanged (4 high, Firebase's grpc).
- Charts live in `src/components/ui/charts/`: ColumnChart, TrendChart, DonutChart, BarList, Sparkline, StatTile, with one palette (green first, navy second), shared tooltip, legend and a screen-reader table. ColumnChart and BarList keep the props of the old dashboard versions, so Phase 3 swaps them in directly.
- Rules: BarList for many categories or funnels, DonutChart for at most five slices, TrendChart for continuous values, ColumnChart for counts per day. Never colour alone.
