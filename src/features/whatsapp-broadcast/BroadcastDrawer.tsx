"use client";

/** BroadcastDrawer — one broadcast: its numbers, its message, and every person with how it went. Refreshes while sending. */

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCheck, Clock, Eye, Send } from "lucide-react";
import { Button, Drawer, ErrorState, Skeleton, StatusPill, SummaryTile, SUMMARY_GRID, type StatusTone } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { ProgressBar, STATUS_PILL, when } from "./shared";
import {
  audienceLabel, cancelBroadcast, getBroadcast, listBroadcastPeople, pauseBroadcast, resumeBroadcast, retryBroadcast,
  type Broadcast, type BroadcastPerson, type PersonStatus,
} from "./api";

const PERSON: Record<PersonStatus, { tone: StatusTone; label: string }> = {
  queued: { tone: "neutral", label: "Waiting" },
  sent: { tone: "info", label: "Sent" },
  delivered: { tone: "brand", label: "Delivered" },
  read: { tone: "success", label: "Read" },
  failed: { tone: "danger", label: "Failed" },
};

export default function BroadcastDrawer({ broadcastId, onClose, onChanged }: { broadcastId: number | null; onClose: () => void; onChanged: () => void }) {
  const { token } = useAuth();
  const [b, setB] = useState<Broadcast | null>(null);
  const [people, setPeople] = useState<BroadcastPerson[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token || broadcastId === null) return;
    try {
      const [bc, list] = await Promise.all([getBroadcast(token, broadcastId), listBroadcastPeople(token, broadcastId)]);
      setB(bc); setPeople(list.items); setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load this broadcast.");
    }
  }, [token, broadcastId]);

  useEffect(() => {
    if (broadcastId === null) return;
    const first = window.setTimeout(() => { setB(null); setPeople([]); void load(); }, 0);
    return () => window.clearTimeout(first);
  }, [broadcastId, load]);

  const sending = b?.status === "sending";
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 4000);
    return () => window.clearInterval(timer);
  }, [sending, load]);

  async function act(kind: "pause" | "resume" | "retry" | "cancel") {
    if (!token || !b) return;
    setBusy(true); setError("");
    try {
      await { pause: pauseBroadcast, resume: resumeBroadcast, retry: retryBroadcast, cancel: cancelBroadcast }[kind](token, b.id);
      await load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not do that. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const canRetry = !!b && b.failed_count > 0 && ["done", "failed", "paused"].includes(b.status);
  const footerButtons = !b ? null : b.status === "scheduled" ? (
    <Button onClick={() => void act("cancel")} loading={busy}>Cancel this broadcast</Button>
  ) : b.status === "sending" ? (
    <Button onClick={() => void act("pause")} loading={busy}>Pause sending</Button>
  ) : b.status === "paused" || canRetry ? (
    <>
      {b.status === "paused" && <Button variant={canRetry ? "secondary" : "primary"} onClick={() => void act("resume")} loading={busy}>Resume sending</Button>}
      {canRetry && <Button variant="primary" onClick={() => void act("retry")} loading={busy}>Try the {b.failed_count} failed again</Button>}
    </>
  ) : null;
  const pill = b ? STATUS_PILL[b.status] : null;
  return (
    <Drawer
      open={broadcastId !== null}
      onClose={onClose}
      size="lg"
      title={b?.name ?? "Broadcast"}
      description={b ? `${b.template_name} · ${audienceLabel(b.audience)} · ${b.status === "scheduled" ? `starts ${when(b.scheduled_at)}` : when(b.started_at ?? b.created_at)}` : undefined}
      footer={b && footerButtons ? footerButtons : undefined}
    >
      {error && <ErrorState title="Something went wrong" description={error} onRetry={() => void load()} className="mb-4" />}
      {!b && !error && <div aria-label="Loading broadcast" className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-40 w-full" /></div>}
      {b && pill && (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
            {b.status === "scheduled" && <span className="text-xs text-navy-500">Waiting. It starts by itself at {when(b.scheduled_at)}. {b.total_count} people are fixed.</span>}
            {b.status === "paused" && <span className="text-xs text-navy-500">Sending stopped. {b.queued_count} people are still waiting.</span>}
          </div>
          {people.some((p) => /allowed list/i.test(p.error_message ?? "")) && (
            <p role="note" className="rounded-xl border border-warning-600/25 bg-warning-50 p-3 text-sm text-navy-800">
              Your WhatsApp number is still in test mode. Meta only lets it message numbers added as recipients in the Meta app. Add those numbers there, or use a live number.
            </p>
          )}
          <ProgressBar b={b} />
          <div className={SUMMARY_GRID}>
            <SummaryTile label="Sent" value={b.sent_count} hint={`of ${b.total_count}`} icon={Send} />
            <SummaryTile label="Delivered" value={b.delivered_count} icon={CheckCheck} />
            <SummaryTile label="Read" value={b.read_count} icon={Eye} />
            <SummaryTile label={b.failed_count > 0 ? "Failed" : "Waiting"} value={b.failed_count > 0 ? b.failed_count : b.queued_count} icon={b.failed_count > 0 ? AlertTriangle : Clock} />
          </div>
          {b.template_text && (
            <section aria-label="Message">
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-navy-500">Message</h3>
              <p className="whitespace-pre-wrap rounded-xl bg-[#D9FDD3] p-3 text-sm text-[#111B21]">{b.template_text}</p>
            </section>
          )}
          <section aria-label="People">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-navy-500">People ({people.length})</h3>
            <ul className="divide-y divide-navy-100 rounded-xl border border-navy-200">
              {people.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy-900">{p.name || `+${p.wa_phone}`}</p>
                    <p className="truncate text-xs text-navy-500">{p.name ? `+${p.wa_phone}` : ""}{p.error_message ? <span className="text-danger-600"> {p.error_message}</span> : null}</p>
                  </div>
                  <StatusPill tone={PERSON[p.status].tone} size="sm">{PERSON[p.status].label}</StatusPill>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </Drawer>
  );
}
