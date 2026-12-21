"use client";

/**
 * The tiles at the top of the Invoices page: outstanding, overdue, issued this month, drafts.
 * Figures arrive with the list (GET /invoices -> summary) and cover everything the user can see, whatever the
 * filters. Overdue and Drafts are buttons: choosing one filters the list, choosing it again clears that filter.
 */

import type { ReactNode } from "react";
import { formatRupees } from "@/lib/shared/format";
import type { InvoiceFilterStatus, InvoiceSummary as Summary } from "../types";

const TILE = "flex min-h-[92px] flex-col justify-between rounded-xl border bg-white p-4 text-left";

export function InvoiceSummary({
  summary,
  status,
  onPickStatus,
}: {
  summary: Summary | null;
  status?: InvoiceFilterStatus;
  onPickStatus: (status: InvoiceFilterStatus | undefined) => void;
}) {
  if (!summary) {
    return (
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" role="status" aria-label="Loading summary">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-[92px] animate-pulse rounded-xl bg-[#EEF2F0]" />
        ))}
      </div>
    );
  }
  const overdue = summary.overdue_count > 0;
  const toggle = (next: InvoiceFilterStatus) => onPickStatus(status === next ? undefined : next);
  const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

  return (
    <section aria-label="Invoices summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <div className={`${TILE} border-[#0E4D3A] bg-[#0E4D3A] text-white`}>
        <p className="text-xs font-medium text-white/80">Outstanding</p>
        <p className="text-xl font-bold tabular-nums sm:text-2xl">{formatRupees(summary.outstanding_total)}</p>
        <p className="text-xs text-white/70">Owed on issued invoices</p>
      </div>
      <TileButton active={status === "overdue"} onClick={() => toggle("overdue")} label={status === "overdue" ? "Show all invoices" : "Show overdue invoices"}>
        <p className="text-xs font-medium text-[#5B5F6B]">Overdue</p>
        <p className={`text-xl font-bold tabular-nums sm:text-2xl ${overdue ? "text-[#B42323]" : "text-[#1A1C21]"}`}>{formatRupees(summary.overdue_total)}</p>
        <p className="text-xs text-[#5B5F6B]">{overdue ? `${count(summary.overdue_count, "invoice", "invoices")} past due` : "Nothing is past due"}</p>
      </TileButton>
      <div className={`${TILE} border-[#E5E7EA]`}>
        <p className="text-xs font-medium text-[#5B5F6B]">Issued this month</p>
        <p className="text-xl font-bold tabular-nums text-[#1A1C21] sm:text-2xl">{formatRupees(summary.issued_month_total)}</p>
        <p className="text-xs text-[#5B5F6B]">{count(summary.issued_month_count, "invoice", "invoices")}</p>
      </div>
      <TileButton active={status === "draft"} onClick={() => toggle("draft")} label={status === "draft" ? "Show all invoices" : "Show drafts"}>
        <p className="text-xs font-medium text-[#5B5F6B]">Drafts</p>
        <p className="text-xl font-bold tabular-nums text-[#1A1C21] sm:text-2xl">{summary.draft_count.toLocaleString("en-IN")}</p>
        <p className="text-xs text-[#5B5F6B]">{summary.draft_count === 0 ? "Nothing waiting to issue" : "Not issued yet"}</p>
      </TileButton>
    </section>
  );
}

function TileButton({ active, onClick, label, children }: { active: boolean; onClick: () => void; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={label}
      className={`${TILE} transition hover:bg-[#F4FBF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] ${
        active ? "border-[#0E4D3A] ring-2 ring-[#0E4D3A]/15" : "border-[#E5E7EA]"
      }`}
    >
      {children}
    </button>
  );
}
