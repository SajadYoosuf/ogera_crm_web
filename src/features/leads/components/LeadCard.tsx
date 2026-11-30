"use client";

/**
 * LeadCard — one lead as a card, used on phones (below the md breakpoint).
 *
 * The table has eleven columns and only works sideways on a small screen, so
 * phones get this card list instead. It shows the same information and the
 * same controls (status, assignee, action menu); the lower-priority columns
 * (tags, created by, score) appear inside the card.
 *
 * The name is a real button, so the lead can be opened from the keyboard too.
 */

import type { ReactNode } from "react";
import FilterSelect from "@/components/FilterSelect";
import LeadScoreBar from "@/features/leads/components/LeadScoreBar";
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

  return (
    <li className="px-4 py-4">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onOpen}
          className="min-h-11 min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-[#7EE2A8]"
        >
          <span className="block truncate text-[15px] font-semibold text-[#1A1C21]">{name}</span>
          <span className="mt-0.5 block truncate text-[13px] tabular-nums text-[#6B7080]">
            {lead.phone || "No phone number"}
          </span>
        </button>
        <div className="shrink-0" onClick={(e) => e.stopPropagation()}>{actionMenu}</div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        {lead.source_name
          ? <span className="inline-flex items-center rounded-[6px] bg-[#EEF4FF] px-2 py-[3px] font-semibold text-[#1D5BBF]">{lead.source_name}</span>
          : <span className="text-[#8A8F9C]">No source</span>}
        {lead.branch_name && <span className="capitalize text-[#3A3E4A]">· {lead.branch_name}</span>}
        <span className={`tabular-nums ${createdAtClass(lead.created_at, lead.status)}`} title={formatCreatedAtFull(lead.created_at)}>
          · {formatCreatedAt(lead.created_at)}
        </span>
        <span className="text-[#3A3E4A]">· {lead.whatsapp_sent ? "WhatsApp sent" : "WhatsApp not sent"}</span>
      </div>

      {lead.tags && lead.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {lead.tags.map((tag) => (
            <span key={tag} className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-[#4B5060]">{tag}</span>
          ))}
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <span className="mb-1 block text-xs font-semibold text-[#6B7080]">Status</span>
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
          <div className="min-w-0">
            <span className="mb-1 block text-xs font-semibold text-[#6B7080]">Assigned to</span>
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

      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[#6B7080]">
        <LeadScoreBar score={lead.score} />
        {lead.created_by_name && <span className="truncate">Created by {lead.created_by_name}</span>}
      </div>
    </li>
  );
}
