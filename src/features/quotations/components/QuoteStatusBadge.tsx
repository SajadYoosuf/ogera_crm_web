import type { QuoteStatus } from "../types";

const BASE =
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
};

export const QUOTE_STATUS_CLASS: Record<QuoteStatus, string> = {
  draft: "bg-slate-100 text-slate-600",
  sent: "bg-sky-50 text-sky-700",
  accepted: "bg-[#E6F4EC] text-[#0E4D3A]",
  rejected: "bg-[#FDECEC] text-[#B42323]",
  expired: "bg-amber-50 text-amber-700",
};

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  return (
    <span className={`${BASE} ${QUOTE_STATUS_CLASS[status] ?? "bg-slate-100 text-slate-600"}`}>
      {QUOTE_STATUS_LABEL[status] ?? status}
    </span>
  );
}
