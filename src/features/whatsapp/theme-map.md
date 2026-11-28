# WhatsApp screens: wacrm colour → Ogera CRM token map

Status: **approved 2026-11-29** with the defaults for the three open points in section 4
(plan `../docs/whatsapp-migration-plan.md`, section 8, step 2).

Source: `ogera-crm-whatsapp-business/src/app/globals.css` (light mode) and the inbox screens
(`src/components/inbox/*`, `src/components/ui/*`). Target: `ogera_crm_web/tokens.json`.

## How it works

wacrm's screens colour almost everything through named variables (`bg-primary`, `text-muted-foreground`,
`border-border`, …). We copy the screens **with their class names unchanged** and set those variables to our
token values inside one wrapper class, `.wa-theme`, placed on the WhatsApp pages only. So:

- layout, sizes, spacing, radius, borders, states and interactions stay exactly wacrm's;
- only the colour values change, and only inside `.wa-theme`;
- our own `--muted`, `--radius*` and `--danger` in `src/app/globals.css` (which mean other things) are not
  touched: the wrapper sets `--wa-*` variables (`--wa-muted`, `--wa-primary`, …) and the Tailwind colour
  utilities point at those (`--color-muted: var(--wa-muted)`), so wacrm's class names work unchanged
  while our variables keep their meaning, even inside the wrapper;
- only the copied wacrm components sit inside `.wa-theme`; our own panels next to them (lead info, the
  temporary composer) stay outside it.

Light mode only. wacrm's dark mode and its five accent themes (violet, emerald, cobalt, amber, rose) are not
copied.

## 1. Named variables (light mode)

| wacrm variable | wacrm value (light) | Ogera token | Value |
|---|---|---|---|
| `--background` | `oklch(0.99 0.002 260)` | `body-bg` | `#F3F6F4` |
| `--foreground` | `oklch(0.21 0.01 260)` | `text-body` | `#3A3E4A` |
| `--card` | `oklch(1 0 0)` | `surface-white` | `#FFFFFF` |
| `--card-foreground` | `oklch(0.21 0.01 260)` | `text-body` | `#3A3E4A` |
| `--card-2` | `oklch(0.985 0.002 260)` | `body-bg` | `#F3F6F4` |
| `--popover` | `oklch(1 0 0)` | `surface-white` | `#FFFFFF` |
| `--popover-foreground` | `oklch(0.21 0.01 260)` | `text-body` | `#3A3E4A` |
| `--primary` | `oklch(0.526 0.247 293)` (violet) | `accent-green` | `#0E7A4F` |
| `--primary-foreground` | `oklch(0.985 0 0)` | `surface-white` | `#FFFFFF` |
| `--primary-hover` | `oklch(0.6 0.22 293)` | `brand-deep-green` | `#0E4D3A` |
| `--primary-soft` | violet at 12 % | `accent-green-tint-08` | `rgba(14,122,79,0.08)` |
| `--primary-soft-2` | violet at 20 % | `accent-green-tint-08` | `rgba(14,122,79,0.08)` (no stronger tint token; not used by the inbox) |
| `--secondary` | `oklch(0.967 0.003 260)` | `surface-muted` | `#F0F0F3` |
| `--secondary-foreground` | `oklch(0.25 0.01 260)` | `text-body` | `#3A3E4A` |
| `--muted` | `oklch(0.967 0.003 260)` | `surface-muted` | `#F0F0F3` |
| `--muted-foreground` | `oklch(0.52 0.015 260)` | `text-muted` | `#8A8F9C` |
| `--accent` (hover wash) | `oklch(0.96 0.004 260)` | `accent-green-tint-06` | `rgba(14,122,79,0.06)` |
| `--accent-foreground` | `oklch(0.25 0.01 260)` | `text-heading` | `#0E4D3A` |
| `--destructive` | `oklch(0.577 0.245 27.325)` | `danger` | `#B42323` |
| `--border` | `oklch(0.922 0.004 260)` | `border-default` | `#E5E7EA` |
| `--input` | `oklch(0.922 0.004 260)` | `border-strong` | `#DEE1E5` |
| `--ring` (focus) | violet | `accent-green` | `#0E7A4F` |

Opacity variants (`bg-primary/20`, `bg-muted/70`, `text-primary-foreground/70`, …) keep wacrm's percentages
on top of the mapped colour.

## 2. Fixed colours in the screens

| Where (wacrm) | wacrm class | Meaning | Ogera token | Value |
|---|---|---|---|---|
| `message-bubble.tsx` read ticks | `text-blue-400` | message read (WhatsApp's blue ticks) | `activity-call-icon` | `#1565D8` |
| `message-bubble.tsx` failed icon | `text-red-400` | send failed | `danger` | `#B42323` |
| `conversation-list.tsx` status dot | `bg-amber-500` | conversation pending | `status-progress-dot` | `#E59A1A` |
| `message-thread.tsx` status menu | `text-amber-400` | "Pending" label | `status-progress-text` | `#9A5B00` |
| `message-thread.tsx` window chip | `text-red-400` | 24-hour window expired | `danger` | `#B42323` |
| `message-composer.tsx` banner (Phase 4) | `bg-amber-500/10`, `text-amber-400` | window warning | `status-progress-bg`, `status-progress-text` | `#FFF7E6`, `#9A5B00` |
| `lib/inbox/linkify-text.tsx` links in customer messages | `text-blue-600`, hover `text-blue-800` | a link | `activity-call-icon`, hover `consumer-text` | `#1565D8`, `#1D5BBF` |
| `public/inbox-doodle.svg` chat background pattern | stroke `#64748b` at 22 % | background doodles | `text-muted` at 22 % | `#8A8F9C` |

The shared UI pieces the inbox uses (`button`, `badge`, `input`, `popover`, `dropdown-menu`, `scroll-area`)
use only the named variables in section 1.

## 3. Not colour: kept exactly as wacrm

| Item | wacrm | Note |
|---|---|---|
| Radius | `--radius: 0.625rem` → sm 6px, md 8px, lg 10px, xl 14px | Same numbers as our tokens (`radius-sm` 6, `radius-md` 8, `radius-lg` 10, `radius-xl` 14). Set inside `.wa-theme`, because our `globals.css` sets `--radius-sm` to 8px |
| Sizes, spacing, heights, widths | Tailwind classes in the components | Unchanged (button heights, avatar sizes, bubble padding, list row height) |
| Default border colour | `* { border-color: var(--border) }` | Applied inside `.wa-theme` only |
| Font | Inter (`--font-sans`) | **To decide**: our DM Sans (default here, as part of our theme) or wacrm's Inter |

## 4. Decisions (approved 2026-11-29)

1. Font: our DM Sans, not wacrm's Inter.
2. Read ticks: our blue `#1565D8`.
3. Names and titles: body colour `text-body`, as wacrm (not our green headings).

Added after approval, from reading the files to copy: the two rows for links and the background pattern in
section 2. Supporting CSS from `shadcn/tailwind.css` (MIT; custom variants such as `data-open:` and
`data-horizontal:`, and animations) is copied into `wa-theme.css` rather than adding the shadcn CLI package.
