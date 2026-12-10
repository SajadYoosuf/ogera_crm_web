import { ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The dashboard's panel: a hairline border, a tight shadow and a header with the title, a one-line hint and an
 * optional link. `urgent` (red outline) is for overdue work; `action` adds a green dot to the title for lists
 * the person should work through. Neither uses colour alone: the hint says why in words.
 */
export function Card({ id, title, hint, action, tone, children }: {
  id?: string; title: string; hint?: string; action?: { label: string; href: string };
  tone?: "action" | "urgent";
  children: ReactNode;
}) {
  const headingId = `${id ?? title.replace(/\W+/g, "-").toLowerCase()}-title`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={`relative flex min-w-0 scroll-mt-24 flex-col overflow-hidden rounded-card border bg-glass p-4 shadow-glass ring-1 ring-navy-900/5 sm:p-5 ${tone === "urgent" ? "border-danger-200" : "border-white/80"}`}
    >
      {tone && <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-0.5 ${tone === "urgent" ? "bg-linear-to-r from-danger-600 to-danger-600/30" : "bg-brand-gradient"}`} />}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="flex items-center gap-2 text-[15px] font-semibold leading-6 tracking-[-0.006em] text-navy-900">
            {title}
          </h2>
          {hint && <p className="text-[13px] leading-5 text-navy-500">{hint}</p>}
        </div>
        {action && (
          // Padded out to a comfortable tap target on phones without moving the heading.
          <Link href={action.href} className="-my-3 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-[13px] font-medium text-brand-700 transition-colors hover:text-brand-800 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:my-0 sm:mr-0 sm:min-h-0 sm:px-1">
            {action.label}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/**
 * Cards sit in two newspaper-style columns on wide screens. Each takes the height of its own content and the next
 * one starts straight under it, so a short card never leaves a hole next to a tall one. On narrower screens it is
 * one column in the order written, which is the order of importance.
 */
export const COLUMNS = "flex flex-col gap-4 xl:block xl:columns-2 xl:gap-4 xl:[&>*]:mb-4 xl:[&>*]:break-inside-avoid xl:[&>*:last-child]:mb-0";

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-control bg-navy-50 px-3 py-6 text-center text-sm text-navy-500">{children}</p>;
}

export type Tile = {
  label: string;
  value: number | string;
  hint?: string;
  /** Colours the tile when it asks for action; the hint always says why in words. */
  tone?: "danger" | "warning";
  /** A page ("/dashboard/…") or a section of this one ("#queue"). */
  href?: string;
  icon?: LucideIcon;
};

const CHIP = {
  danger: "bg-linear-to-br from-[#ef5a50] to-[#b3261e] text-white shadow-[inset_0_1px_0_rgb(255_255_255/35%),0_6px_12px_-4px_rgb(179_38_30/55%)]",
  warning: "bg-linear-to-br from-[#f2b24d] to-[#c98013] text-white shadow-[inset_0_1px_0_rgb(255_255_255/40%),0_6px_12px_-4px_rgb(201_128_19/55%)]",
  none: "bg-brand-gradient text-white shadow-[inset_0_1px_0_rgb(255_255_255/30%),0_6px_12px_-4px_rgb(14_122_79/55%)]",
} as const;

export function Tiles({ items, label }: { items: Tile[]; label: string }) {
  // Three tiles share one row on a phone, so the list below them starts higher up.
  const columns =
    items.length === 3 ? "grid-cols-3"
    : items.length === 4 ? "grid-cols-2 lg:grid-cols-4"
    : "grid-cols-2 md:grid-cols-3 2xl:grid-cols-6";
  return (
    <ul aria-label={label} className={`grid gap-2.5 sm:gap-3 ${columns}`}>
      {items.map((tile) => {
        const alert = Number(tile.value) > 0 || typeof tile.value === "string";
        const tone = alert && tile.tone ? tile.tone : "none";
        const Icon = tile.icon;
        const border = tone === "danger" ? "border-danger-200/80" : tone === "warning" ? "border-warning-200/80" : "border-white/80";
        const number = tone === "danger" ? "text-danger-600" : tone === "warning" ? "text-warning-600" : "text-navy-900";
        const body = (
          <>
            <span className="flex items-start justify-between gap-2">
              <span className="block text-[13px] font-medium leading-5 text-navy-500">{tile.label}</span>
              {Icon && (
                <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${CHIP[tone]}`}>
                  <Icon className="size-4" strokeWidth={1.9} />
                </span>
              )}
            </span>
            <span className={`mt-2 block text-[28px] font-semibold leading-9 tabular-nums tracking-[-0.02em] ${number}`}>{tile.value}</span>
            {tile.hint && <span className="mt-0.5 block text-[13px] leading-5 text-navy-500">{tile.hint}</span>}
          </>
        );
        const box = `block h-full rounded-card border bg-glass p-3.5 shadow-glass ring-1 ring-navy-900/5 sm:p-4 ${border}`;
        const link = `${box} transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-glass-lift motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35`;
        return (
          <li key={tile.label} className="min-w-0">
            {!tile.href ? <div className={box}>{body}</div>
              : tile.href.startsWith("#") ? <a href={tile.href} className={link}>{body}</a>
              : <Link href={tile.href} className={link}>{body}</Link>}
          </li>
        );
      })}
    </ul>
  );
}
