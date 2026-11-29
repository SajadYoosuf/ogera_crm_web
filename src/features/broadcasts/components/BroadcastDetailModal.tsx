"use client";
/**
 * Detail modal for a WhatsApp broadcast — shows live progress counts and recipient list.
 */
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  AUDIENCE_LABELS,
  type Broadcast,
  type BroadcastRecipient,
  cancelBroadcast,
  getBroadcast,
  getBroadcastRecipients,
  resumeBroadcast,
} from "../api/broadcasts";

interface Props {
  broadcastId: number;
  onClose: () => void;
  onChanged: () => void;
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-gray-100 text-gray-600",
    sending: "bg-blue-100 text-blue-700",
    paused: "bg-amber-100 text-amber-700",
    done: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
  };
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status}
    </span>
  );
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
      <div className="h-full bg-[#0e4d3a] transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function BroadcastDetailModal({ broadcastId, onClose, onChanged }: Props) {
  const { token } = useAuth();
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [recipients, setRecipients] = useState<BroadcastRecipient[]>([]);
  const [recipientsTotal, setRecipientsTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [bc, rcpt] = await Promise.all([
        getBroadcast(token, broadcastId),
        getBroadcastRecipients(token, broadcastId, 1, 50),
      ]);
      setBroadcast(bc);
      setRecipients(rcpt.items);
      setRecipientsTotal(rcpt.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load.");
    } finally {
      setLoading(false);
    }
  }, [token, broadcastId]);

  useEffect(() => { void load(); }, [load]);

  // Auto-refresh while sending
  useEffect(() => {
    if (broadcast?.status !== "sending") return;
    const id = setInterval(() => { void load(); }, 5000);
    return () => clearInterval(id);
  }, [broadcast?.status, load]);

  const handleResume = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const updated = await resumeBroadcast(token, broadcastId);
      setBroadcast(updated);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resume.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const updated = await cancelBroadcast(token, broadcastId);
      setBroadcast(updated);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pause.");
    } finally {
      setBusy(false);
    }
  };

  const rcptStatusColor: Record<string, string> = {
    queued: "text-gray-400",
    sent: "text-blue-500",
    delivered: "text-blue-600",
    read: "text-[#0e4d3a]",
    failed: "text-red-500",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b">
          <h2 className="text-lg font-semibold text-gray-900">Broadcast Details</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {loading && <p className="text-sm text-gray-500">Loading…</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}

          {broadcast && (
            <>
              {/* Overview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-gray-900">{broadcast.name}</h3>
                  <StatusPill status={broadcast.status} />
                </div>
                <div className="text-xs text-gray-500 flex flex-wrap gap-3">
                  {broadcast.template_name && <span>Template: <b>{broadcast.template_name}</b></span>}
                  {broadcast.audience_type && <span>Audience: <b>{AUDIENCE_LABELS[broadcast.audience_type] ?? broadcast.audience_type}</b></span>}
                </div>
              </div>

              {/* Progress */}
              <div className="space-y-3">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Progress</span>
                  <span>{broadcast.sent_count + broadcast.failed_count} / {broadcast.total_count}</span>
                </div>
                <ProgressBar value={broadcast.sent_count + broadcast.failed_count} max={broadcast.total_count} />

                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: "Sent", value: broadcast.sent_count, color: "text-blue-600" },
                    { label: "Delivered", value: broadcast.delivered_count, color: "text-blue-700" },
                    { label: "Read", value: broadcast.read_count, color: "text-[#0e4d3a]" },
                    { label: "Failed", value: broadcast.failed_count, color: "text-red-500" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="rounded-lg bg-gray-50 p-2.5 text-center">
                      <div className={`text-lg font-semibold ${color}`}>{value}</div>
                      <div className="text-xs text-gray-500">{label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                {broadcast.status === "sending" && (
                  <button
                    onClick={handleCancel}
                    disabled={busy}
                    className="px-3 py-1.5 text-sm border rounded-lg text-amber-700 border-amber-300 hover:bg-amber-50 disabled:opacity-50"
                  >
                    Pause
                  </button>
                )}
                {(broadcast.status === "paused" || broadcast.status === "failed" || broadcast.status === "done") && (
                  <button
                    onClick={handleResume}
                    disabled={busy}
                    className="px-3 py-1.5 text-sm bg-[#0e4d3a] text-white rounded-lg hover:bg-[#0d4234] disabled:opacity-50"
                  >
                    Resume
                  </button>
                )}
              </div>

              {/* Recipients list */}
              {recipients.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-2">
                    Recipients{recipientsTotal > recipients.length && ` (showing ${recipients.length} of ${recipientsTotal})`}
                  </p>
                  <div className="border rounded-lg divide-y max-h-52 overflow-y-auto text-xs">
                    {recipients.map((r) => (
                      <div key={r.id} className="flex items-center justify-between px-3 py-2 gap-2">
                        <span className="font-mono text-gray-700">{r.wa_phone}</span>
                        <span className={rcptStatusColor[r.status] ?? "text-gray-500"}>{r.status}</span>
                        {r.error_message && (
                          <span className="text-red-400 truncate max-w-[140px]" title={r.error_message}>
                            {r.error_message}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
