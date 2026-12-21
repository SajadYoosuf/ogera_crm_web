import { parseApiDate } from "@/lib/date-time";
import type { StatusTone } from "@/components/ui";
import type { Broadcast, BroadcastStatus } from "./api";

export const STATUS_PILL: Record<BroadcastStatus, { tone: StatusTone; label: string }> = {
  sending: { tone: "info", label: "Sending" },
  paused: { tone: "warning", label: "Paused" },
  done: { tone: "success", label: "Done" },
  failed: { tone: "danger", label: "Failed" },
  draft: { tone: "neutral", label: "Draft" },
  scheduled: { tone: "brand", label: "Scheduled" },
  cancelled: { tone: "neutral", label: "Cancelled" },
};

export function when(iso: string | null): string {
  const d = parseApiDate(iso);
  return d ? d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
}

/** One bar: read, delivered (not read), sent (not delivered), failed, and the grey rest still waiting. */
export function ProgressBar({ b }: { b: Broadcast }) {
  const total = Math.max(b.total_count, 1);
  const pct = (n: number) => `${(n / total) * 100}%`;
  const parts = [
    ["bg-brand-600", b.read_count],
    ["bg-brand-600/55", b.delivered_count - b.read_count],
    ["bg-brand-600/25", b.sent_count - b.delivered_count],
    ["bg-danger-600", b.failed_count],
  ] as const;
  return (
    <div role="img" aria-label={`${b.sent_count} of ${b.total_count} sent, ${b.failed_count} failed`} className="flex h-2 w-full overflow-hidden rounded-full bg-navy-100">
      {parts.map(([cls, n], i) => n > 0 && <span key={i} className={cls} style={{ width: pct(n) }} />)}
    </div>
  );
}

