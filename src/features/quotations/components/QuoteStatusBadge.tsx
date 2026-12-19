import { StatusPill, type StatusTone } from "@/components/ui";
import type { QuoteStatus } from "../types";

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
};

const TONE: Record<QuoteStatus, StatusTone> = { draft: "neutral", sent: "info", accepted: "success", rejected: "danger", expired: "warning" };

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  return <StatusPill tone={TONE[status] ?? "neutral"}>{QUOTE_STATUS_LABEL[status] ?? status}</StatusPill>;
}
