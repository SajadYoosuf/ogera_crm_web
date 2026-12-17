"use client";

/**
 * Broadcasts — send one approved template to many people and watch it go.
 *
 * Job: a manager wants to tell many customers something (an offer, a date) and see who got it.
 * First second: the list of past broadcasts with a progress bar each, and one green "New broadcast" button.
 * A broadcast opens in a side panel with its numbers and every person. While one is sending the list
 * refreshes every 5 seconds.
 */

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Plus } from "lucide-react";
import NavbarUserSection from "@/components/NavbarUserSection";
import RequireHead from "@/components/access/RequireHead";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState, ErrorState, Skeleton, StatusPill } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import WhatsAppSwitch from "./WhatsAppSwitch";
import BroadcastDrawer from "./BroadcastDrawer";
import NewBroadcastModal from "./NewBroadcastModal";
import { ProgressBar, STATUS_PILL, when } from "./shared";
import { audienceLabel, listBroadcasts, type Broadcast } from "./api";

export default function BroadcastsView() {
  const { token } = useAuth();
  const [items, setItems] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const page = await listBroadcasts(token);
      setItems(page.items);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load broadcasts.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const sending = items.some((b) => b.status === "sending");
  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(first);
  }, [load]);
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 5000);
    return () => window.clearInterval(timer);
  }, [sending, load]);

  return (
    <RequireHead title="WhatsApp broadcasts">
      <div className="flex min-h-full shrink-0 flex-col">
        <header className={PAGE_TOP_BAR_SINGLE}>
          <div className={`${PAGE_TOP_BAR_TITLE} gap-3`}>
            <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">WhatsApp</h1>
            <WhatsAppSwitch current="broadcasts" />
          </div>
          <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
            <NavbarUserSection />
          </div>
        </header>

        <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-navy-500">Send one approved template to many customers at once.</p>
            <Button variant="primary" leadingIcon={<Plus className="size-4" />} onClick={() => setCreating(true)}>New broadcast</Button>
          </div>

          {loading && items.length === 0 && (
            <div aria-label="Loading broadcasts" className="space-y-3">
              {[0, 1, 2].map((n) => <Skeleton key={n} className="h-24 w-full" />)}
            </div>
          )}
          {error && <ErrorState title="Couldn't load broadcasts" description={error} onRetry={() => void load()} />}
          {!loading && !error && items.length === 0 && (
            <Card padded={false}>
              <EmptyState
                icon="send"
                title="No broadcasts yet"
                description="Tell many customers about an offer or a date in one go. You pick an approved template and who should get it."
                action={<Button variant="primary" leadingIcon={<Plus className="size-4" />} onClick={() => setCreating(true)}>New broadcast</Button>}
              />
            </Card>
          )}

          <ul className="space-y-3">
            {items.map((b) => {
              const pill = STATUS_PILL[b.status];
              return (
                <li key={b.id}>
                  <button type="button" onClick={() => setOpenId(b.id)}
                    className="block w-full rounded-card border border-navy-200/70 bg-white p-4 text-left shadow-card transition-colors hover:border-brand-600/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:p-5">
                    <span className="flex items-start justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-3">
                        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700"><Megaphone className="size-4" /></span>
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-semibold text-navy-900">{b.name}</span>
                          <span className="block truncate text-xs text-navy-500">{b.template_name} · {audienceLabel(b.audience)} · {when(b.started_at ?? b.created_at)}</span>
                        </span>
                      </span>
                      <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
                    </span>
                    <span className="mt-3.5 block"><ProgressBar b={b} /></span>
                    <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-navy-600">
                      <span><strong className="font-semibold text-navy-900">{b.total_count}</strong> people</span>
                      <span>Sent {b.sent_count}</span>
                      <span>Delivered {b.delivered_count}</span>
                      <span>Read {b.read_count}</span>
                      {b.failed_count > 0 && <span className="font-medium text-danger-600">Failed {b.failed_count}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <BroadcastDrawer broadcastId={openId} onClose={() => setOpenId(null)} onChanged={() => void load()} />
        <NewBroadcastModal open={creating} onClose={() => setCreating(false)} onCreated={(b) => { setCreating(false); void load(); setOpenId(b.id); }} />
      </div>
    </RequireHead>
  );
}
