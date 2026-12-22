"use client";

/**
 * LeadCard — one lead as a card, used on phones (below the md breakpoint).
 *
 * The table has eleven columns and only works sideways on a small screen, so
 * phones get this card list instead. It shows the same information and the
 * same controls (status, assignee, action menu); the lower-priority columns
 * (tags, created by) are kept short or left for the lead page.
 *
 * The name is a real button, so the lead can be opened from the keyboard too.
 *
 * Built for one thumb: the one thing a sales person does with a lead is call it, so Call is a big green button on
 * the row itself (not behind the menu). Status and owner always sit side by side, and the "WhatsApp not sent"
 * default is left out so the line only says something when there is news.
 */

import { Phone } from "lucide-react";
import { StatusPill } from "@/components/ui";
import type { ReactNode } from "react";
import FilterSelect from "@/components/FilterSelect";
import LeadStatusSelect from "@/features/leads/components/LeadStatusSelect";
import type { LeadListItem, LeadStatusOption } from "@/features/leads/api/leads";
import { isLeadConverted } from "@/features/leads/api/leads";
import { createdAtClass, formatCreatedAt, formatCreatedAtFull, leadDisplayName } from "@/features/leads/leadDisplay";

type Employee = { id: number; name: string };

export type LeadCardProps = {
  lead: LeadListItem;
  statuses: LeadStatusOption[];
  canManage: boolean;
  employees: Employee[];
  isStatusUpdating: boolean;
  statusJustUpdated: boolean;
  isAssigneeUpdating: boolean;
  onOpen: () => void;
  onStatusChange: (status: string) => void;
  onAssignChange: (value: string) => void;
  /** The row's action menu (LeadActionMenu), passed in so the card stays presentational. */
  actionMenu: ReactNode;
};

export default function LeadCard({
  lead, statuses, canManage, employees,
  isStatusUpdating, statusJustUpdated, isAssigneeUpdating,
  onOpen, onStatusChange, onAssignChange, actionMenu,
}: LeadCardProps) {
  const name = leadDisplayName(lead);
  const callHref = lead.phone ? `tel:${lead.phone.replace(/[^\d+]/g, "")}` : null;

  return (
    <li className="px-4 py-3.5">
      {/* One grid so everything lines up: avatar | name and phone | Call | menu, then the details under the name. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1">
        <span aria-hidden="true" className="row-span-1 flex size-10 items-center justify-center rounded-full bg-brand-50 text-[15px] font-semibold text-brand-700 ring-1 ring-brand-100">
          {initialOf(name)}
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="min-h-11 min-w-0 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
        >
          <span className="block truncate text-base font-semibold leading-snug tracking-[-0.01em] text-navy-900">{name}</span>
          <span className="block truncate text-sm tabular-nums leading-snug text-navy-600">
            {lead.phone || "No phone number"}
          </span>
        </button>
        {callHref ? (
          <a
            href={callHref}
            aria-label={`Call ${name}`}
            onClick={(e) => e.stopPropagation()}
            className="flex size-11 items-center justify-center rounded-full bg-brand-600 text-white shadow-brand transition-[background-color,transform] hover:bg-brand-700 active:scale-95 active:bg-brand-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            <Phone aria-hidden="true" className="size-5" />
          </a>
        ) : <span />}
        <div className="-mr-2" onClick={(e) => e.stopPropagation()}>{actionMenu}</div>

        {/* Details sit under the name, in the same column. */}
        <div className="col-span-3 col-start-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] leading-5">
          {lead.source_name
            ? <span className="font-medium text-navy-700">{lead.source_name}</span>
            : <span className="text-navy-400">No source</span>}
          {lead.branch_name && <span className="capitalize text-navy-600">· {lead.branch_name}</span>}
          <span className={`tabular-nums ${createdAtClass(lead.created_at, lead.status)}`} title={formatCreatedAtFull(lead.created_at)}>
            · {formatCreatedAt(lead.created_at)}
          </span>
          {lead.whatsapp_sent && <span className="text-brand-700">· WhatsApp sent</span>}
        </div>

        {lead.tags && lead.tags.length > 0 && (
          <div className="col-span-3 col-start-2 flex flex-wrap gap-1">
            {lead.tags.slice(0, 2).map((tag) => (
              <StatusPill key={tag} dot={false} size="sm">{tag}</StatusPill>
            ))}
          </div>
        )}
      </div>

      {/* The two controls, full width so their left edge lines up with the avatar. */}
      <div className="mt-2.5 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 shrink-0">
          <LeadStatusSelect
            status={lead.status}
            statuses={statuses}
            onChange={onStatusChange}
            isUpdating={isStatusUpdating}
            justUpdated={statusJustUpdated}
            label={name}
            locked={isLeadConverted(lead)}
          />
        </div>
        {canManage && (
          <div className="min-w-0 flex-1">
            <span className="sr-only">Assigned to</span>
            <div className={isAssigneeUpdating ? "pointer-events-none opacity-50" : ""}>
              <FilterSelect
                clearable label="Assign" className="w-full"
                value={lead.assigned_to != null ? String(lead.assigned_to) : ""}
                onChange={onAssignChange}
                options={employees.map((emp) => ({ value: String(emp.id), label: emp.name }))}
              />
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

/** First letter or digit of the name for the avatar; "?" when there is none. */
function initialOf(name: string): string {
  const first = name.trim().charAt(0);
  return /[\p{L}\p{N}]/u.test(first) ? first.toUpperCase() : "?";
}
