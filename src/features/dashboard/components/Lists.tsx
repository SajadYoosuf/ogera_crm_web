"use client";

import Link from "next/link";
import { useState } from "react";
import { agoText, dueText, whatsAppUrl } from "../format";
import type { LeadItem, QueueItem, RecentUpdate } from "../api/dashboard";
import { Empty } from "./Card";

/** Who an activity is being logged against. */
export type LogTarget = { entityType: "lead" | "contact"; entityId: number; name: string };

/**
 * At least 44px high so they can be tapped on a phone, and sharing the row's width there. The type size is
 * marked important because globals.css gives every button the surrounding font.
 */
const shape = "inline-flex h-11 flex-1 items-center justify-center rounded-control px-1 !text-[13px] !font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:h-9 sm:flex-none sm:px-3";
const action = `${shape} border border-navy-200 bg-white text-navy-700 shadow-xs hover:border-navy-300 hover:bg-navy-50`;
const primary = `${shape} border border-brand-700 bg-brand-600 text-white shadow-xs hover:bg-brand-700`;
/** How many follow-ups show before "Show more". */
const QUEUE_PREVIEW = 8;

export const recordHref = (entityType: "lead" | "contact", id: number) =>
  entityType === "lead" ? `/dashboard/leads?lead=${id}` : "/dashboard/contacts";

function RowActions({ name, phone, onLog, onComplete }: { name: string; phone: string | null; onLog: () => void; onComplete?: () => void }) {
  return (
    <div className="flex w-full gap-1.5 sm:w-auto sm:shrink-0">
      {onComplete && <button type="button" className={primary} onClick={onComplete} aria-label={`Complete follow-up for ${name}`}>Complete</button>}
      {phone && <a className={action} href={`tel:${phone}`} aria-label={`Call ${name}`}>Call</a>}
      {phone && <a className={action} href={whatsAppUrl(phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${name}`}>WhatsApp</a>}
      <button type="button" className={action} onClick={onLog} aria-label={`Log activity for ${name}`}>Log</button>
    </div>
  );
}

const row = "flex flex-col gap-2.5 border-t border-navy-100 py-3.5 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between";

/** The first letter of the name in a soft circle, so a long list is easier to scan. Decorative: the name is next to it. */
function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-100 text-[13px] font-semibold text-navy-600">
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
            <div className="flex min-w-0 items-start gap-3 text-sm sm:flex-1">
              <Avatar name={item.name} />
              <div className="min-w-0">
                <p className="truncate"><Name href={recordHref(item.entity_type, item.entity_id)}>{item.name}</Name></p>
                <p className="truncate text-[13px] text-navy-500">
                  {item.title ?? "Follow-up"} · {item.entity_type === "lead" ? "Lead" : "Contact"}
                  {showAssignee && ` · ${item.assigned_to_name ?? "Unassigned"}`}
                </p>
                <p className={`text-[13px] font-medium ${item.overdue ? "text-danger-600" : "text-warning-600"}`}>{dueText(item.due_at)}</p>
              </div>
            </div>
            <RowActions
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
            <div className="flex min-w-0 items-center gap-3 text-sm sm:flex-1">
              <Avatar name={lead.name} />
              <div className="min-w-0">
                <p className="truncate"><Name href={recordHref("lead", lead.id)}>{lead.name}</Name></p>
                <p className="truncate text-[13px] text-navy-500">{detail(lead)}</p>
              </div>
            </div>
            {onLog
              ? <RowActions name={lead.name} phone={lead.phone} onLog={() => onLog({ entityType: "lead", entityId: lead.id, name: lead.name })} />
              // The wrapper keeps flex-1 sharing the width; straight in the stacked row it would squash the height.
              : <div className="flex w-full sm:w-auto sm:shrink-0"><Link href={recordHref("lead", lead.id)} className={action} aria-label={`Open ${lead.name}`}>Open</Link></div>}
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
