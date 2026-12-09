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
      className={`flex min-w-0 scroll-mt-24 flex-col rounded-card border bg-white p-4 shadow-xs sm:p-5 ${tone === "urgent" ? "border-danger-200" : "border-navy-200/80"}`}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="flex items-center gap-2 text-[15px] font-semibold leading-6 tracking-[-0.006em] text-navy-900">
            {tone && <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${tone === "urgent" ? "bg-danger-600" : "bg-brand-600"}`} />}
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
  danger: "bg-danger-50 text-danger-600",
  warning: "bg-warning-50 text-warning-600",
  none: "bg-brand-50 text-brand-700",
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
        const border = tone === "danger" ? "border-danger-200" : tone === "warning" ? "border-warning-200" : "border-navy-200/80";
        const number = tone === "danger" ? "text-danger-600" : tone === "warning" ? "text-warning-600" : "text-navy-900";
        const body = (
          <>
            <span className="flex items-start justify-between gap-2">
              <span className="block text-[13px] font-medium leading-5 text-navy-500">{tile.label}</span>
              {Icon && (
                <span aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${CHIP[tone]}`}>
                  <Icon className="size-4" strokeWidth={1.9} />
                </span>
              )}
            </span>
            <span className={`mt-2 block text-[28px] font-semibold leading-9 tabular-nums tracking-[-0.02em] ${number}`}>{tile.value}</span>
            {tile.hint && <span className="mt-0.5 block text-[13px] leading-5 text-navy-500">{tile.hint}</span>}
          </>
        );
        const box = `block h-full rounded-card border bg-white p-3.5 shadow-xs sm:p-4 ${border}`;
        const link = `${box} transition-[border-color,box-shadow] duration-150 hover:border-navy-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35`;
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
