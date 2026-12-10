"use client";

import Link from "next/link";
import { ArrowUpRight, Check, MessageCircle, NotebookPen, Phone } from "lucide-react";
import { useState } from "react";
import { agoText, dueText, whatsAppUrl } from "../format";
import type { LeadItem, QueueItem, RecentUpdate } from "../api/dashboard";
import { Empty } from "./Card";

/** Who an activity is being logged against. */
export type LogTarget = { entityType: "lead" | "contact"; entityId: number; name: string };

/**
 * Actions on a row. "Complete" is the one labelled button; Call, WhatsApp and Log are icon buttons (named for
 * screen readers and by a tooltip) so a row stays one line tall instead of spreading four wide buttons across
 * the card. On a phone each is 44px, and "Complete" drops to a full-width button under the row.
 */
const iconShape = "inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-navy-200 bg-white text-navy-600 shadow-xs transition-colors hover:border-brand-600/40 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:size-9";
const completeShape = "inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-control border border-brand-800/70 bg-brand-gradient px-3.5 !text-[13px] !font-medium text-white shadow-brand transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:h-9 sm:flex-none";
/** How many follow-ups show before "Show more". */
const QUEUE_PREVIEW = 8;

export const recordHref = (entityType: "lead" | "contact", id: number) =>
  entityType === "lead" ? `/dashboard/leads?lead=${id}` : "/dashboard/contacts";

function Actions({ name, phone, onLog, onComplete }: { name: string; phone: string | null; onLog: () => void; onComplete?: () => void }) {
  return (
    <>
      {onComplete && (
        <button type="button" className={completeShape} onClick={onComplete} aria-label={`Complete follow-up for ${name}`}>
          <Check className="size-4" aria-hidden="true" />Complete
        </button>
      )}
      <div className="ml-auto flex shrink-0 gap-1.5 sm:ml-0">
        {phone && <a className={iconShape} href={`tel:${phone}`} aria-label={`Call ${name}`} title="Call"><Phone className="size-4" aria-hidden="true" /></a>}
        {phone && <a className={iconShape} href={whatsAppUrl(phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${name}`} title="WhatsApp"><MessageCircle className="size-4" aria-hidden="true" /></a>}
        <button type="button" className={iconShape} onClick={onLog} aria-label={`Log activity for ${name}`} title="Log activity"><NotebookPen className="size-4" aria-hidden="true" /></button>
      </div>
    </>
  );
}

const row = "flex flex-wrap items-center gap-x-3 gap-y-2.5 border-t border-navy-100 py-3 first:border-t-0 first:pt-0 last:pb-0";

/** The first letter of the name in a soft circle, so a long list is easier to scan. Decorative: the name is next to it. */
function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand-50 to-brand-100 text-[14px] font-semibold text-brand-700 ring-1 ring-inset ring-brand-100">
      {(name.trim().charAt(0) || "?").toUpperCase()}
    </span>
  );
}

function Name({ href, children }: { href: string; children: string }) {
  return <Link href={href} className="font-medium text-navy-900 hover:text-brand-700 hover:underline">{children}</Link>;
}

/** Overdue and today's follow-ups, oldest first. */
export function FollowupQueue({ items, total, showAssignee, canComplete, onLog, onComplete }: {
  items: QueueItem[]; total: number; showAssignee: boolean;
  canComplete: (item: QueueItem) => boolean; onLog: (target: LogTarget) => void; onComplete: (item: QueueItem) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) return <Empty>No follow-ups are overdue or due today.</Empty>;
  const shown = expanded ? items : items.slice(0, QUEUE_PREVIEW);
  return (
    <>
      <ul aria-label="Follow-ups to do">
        {shown.map((item) => (
          <li key={item.id} className={row}>
            {/* With "Complete" the name takes the whole first line on a phone and the buttons get their own line. */}
            <div className="flex min-w-0 basis-full items-center gap-3 text-sm sm:flex-1 sm:basis-0">
              <Avatar name={item.name} />
              <div className="min-w-0">
                <p className="truncate"><Name href={recordHref(item.entity_type, item.entity_id)}>{item.name}</Name></p>
                <p className="truncate text-[13px] text-navy-500">
                  {item.title ?? "Follow-up"} · {item.entity_type === "lead" ? "Lead" : "Contact"}
                  {showAssignee && ` · ${item.assigned_to_name ?? "Unassigned"}`}
                </p>
                <p className={`mt-0.5 inline-flex rounded-full px-2 py-px text-[12px] font-medium sm:hidden ${item.overdue ? "bg-danger-50 text-danger-600" : "bg-warning-50 text-warning-600"}`}>{dueText(item.due_at)}</p>
              </div>
            </div>
            {/* Wide rows: the due time sits between the name and the buttons, where there used to be a gap. */}
            <p className={`hidden shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-medium sm:inline-flex ${item.overdue ? "bg-danger-50 text-danger-600" : "bg-warning-50 text-warning-600"}`}>{dueText(item.due_at)}</p>
            <Actions
              name={item.name}
              phone={item.phone}
              onLog={() => onLog({ entityType: item.entity_type, entityId: item.entity_id, name: item.name })}
              onComplete={canComplete(item) ? () => onComplete(item) : undefined}
            />
          </li>
        ))}
      </ul>
      {items.length > QUEUE_PREVIEW && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="mt-3 h-11 w-full rounded-control border border-navy-200 bg-white !text-[13px] !font-medium text-navy-700 shadow-xs transition-colors hover:bg-navy-50 sm:h-9">
          {expanded ? "Show fewer" : `Show ${items.length - QUEUE_PREVIEW} more`}
        </button>
      )}
      {total > items.length && <p className="mt-3 text-[13px] text-navy-500">The oldest {items.length} of {total} are listed here.</p>}
    </>
  );
}

/** A short list of leads. With `onLog` each row can be called, messaged and logged; without it, only opened. */
export function LeadList({ items, total, empty, label, detail, onLog }: {
  items: LeadItem[]; total?: number; empty: string; label: string;
  detail: (lead: LeadItem) => string; onLog?: (target: LogTarget) => void;
}) {
  if (items.length === 0) return <Empty>{empty}</Empty>;
  return (
    <>
      <ul aria-label={label}>
        {items.map((lead) => (
          <li key={lead.id} className={row}>
            <div className="flex min-w-0 flex-1 items-center gap-3 text-sm">
              <Avatar name={lead.name} />
              <div className="min-w-0">
                <p className="truncate"><Name href={recordHref("lead", lead.id)}>{lead.name}</Name></p>
                <p className="truncate text-[13px] text-navy-500">{detail(lead)}</p>
              </div>
            </div>
            {onLog
              ? <Actions name={lead.name} phone={lead.phone} onLog={() => onLog({ entityType: "lead", entityId: lead.id, name: lead.name })} />
              : <Link href={recordHref("lead", lead.id)} className={iconShape} aria-label={`Open ${lead.name}`} title="Open"><ArrowUpRight className="size-4" aria-hidden="true" /></Link>}
          </li>
        ))}
      </ul>
      {total !== undefined && total > items.length && <p className="mt-3 text-[13px] text-navy-500">Showing the oldest {items.length} of {total}.</p>}
    </>
  );
}

export function RecentList({ items }: { items: RecentUpdate[] }) {
  if (items.length === 0) return <Empty>No changes yet.</Empty>;
  return (
    <ul aria-label="Recent updates">
      {items.map((update) => (
        <li key={update.id} className="flex items-start gap-3 border-t border-navy-100 py-3 text-sm first:border-t-0 first:pt-0 last:pb-0">
          <Avatar name={update.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate"><Name href={recordHref(update.entity_type, update.entity_id)}>{update.name}</Name></p>
            <p className="truncate text-[13px] text-navy-500">
              {update.label}{update.detail ? `: ${update.detail}` : ""} · {update.actor_name ?? "Automatic"}
            </p>
          </div>
          <span className="shrink-0 pt-0.5 text-[13px] text-navy-500">{agoText(update.created_at)}</span>
        </li>
      ))}
    </ul>
  );
}
