"use client";

/**
 * The summary strip at the top of the Quotations page:
 *   Waiting on customers: sent quotes and their value, and how many expire within a week.
 *   Ready to convert: accepted quotes with no sale yet.
 *   Win rate: accepted out of accepted plus rejected.
 *   Drafts: quotes not sent yet.
 *
 * Figures come from GET /quotations/summary (one query on the server). The server decides which
 * quotes each person sees, so staff get their own figures. Choosing a tile filters the list.
 */

import { FilePen, Send, ShoppingBag, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { SUMMARY_GRID, SummaryBar, SummarySkeleton, SummaryTile, cn } from "@/components/ui";
import { getQuotationSummary, type QuotationSummaryResponse } from "../api/quotations";
import type { QuoteStatus } from "../types";

const rupees = (value: string | number) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

function useQuotationSummary(reloadKey: number) {
  const { token } = useAuth();
  const [data, setData] = useState<QuotationSummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getQuotationSummary(token)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "The summary could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  return { data, error };
}

function TileButton({ pressed, onClick, label, children }: { pressed: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex min-w-0 rounded-card text-left transition-[box-shadow,transform] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 [&>*]:w-full [&>*]:transition-colors",
        pressed ? "ring-2 ring-brand-600/60" : "hover:-translate-y-px hover:[&>*]:shadow-glass",
      )}
    >
      {children}
    </button>
  );
}

export function QuotationSummary({ status, onStatusChange, reloadKey = 0, readyToConvert = false, onReadyToConvertChange }: { status: QuoteStatus | ""; onStatusChange: (status: QuoteStatus | "") => void; reloadKey?: number; readyToConvert?: boolean; onReadyToConvertChange?: (on: boolean) => void }) {
  const { data, error } = useQuotationSummary(reloadKey);

  if (error && !data) {
    return <p role="alert" className="rounded-card border border-danger-200 bg-danger-50 px-4 py-2.5 text-sm text-danger-700">The quotation summary could not be loaded. {error}</p>;
  }
  if (!data) return <SummarySkeleton />;

  const decided = data.accepted + data.rejected;
  const winRate = decided > 0 ? (data.accepted / decided) * 100 : 0;
  const toggle = (next: QuoteStatus) => { onReadyToConvertChange?.(false); onStatusChange(status === next && !readyToConvert ? "" : next); };
  // Without a ready-to-convert filter available (older callers), the tile keeps filtering by "accepted".
  const toggleReady = () => {
    if (!onReadyToConvertChange) return toggle("accepted");
    onStatusChange("");
    onReadyToConvertChange(!readyToConvert);
  };

  return (
    <section aria-label="Quotations summary" className={SUMMARY_GRID}>
      <TileButton pressed={status === "sent"} onClick={() => toggle("sent")} label={`Waiting on customers: ${data.sent} sent quotes worth ${rupees(data.sent_value)}. Show sent quotes.`}>
        <SummaryTile
          tone="dark"
          icon={Send} label="Waiting on customers"
          value={rupees(data.sent_value)}
          hint={`${data.sent} sent${data.sent_expiring_7d > 0 ? `, ${data.sent_expiring_7d} expire this week` : ""}`}
        />
      </TileButton>

      <TileButton pressed={onReadyToConvertChange ? readyToConvert : status === "accepted"} onClick={toggleReady} label={`Ready to convert: ${data.to_convert} accepted quotes with no sale. ${readyToConvert ? "Show all quotes." : "Show them so you can create sales."}`}>
        <SummaryTile
          icon={ShoppingBag} label="Ready to convert"
          tone={data.to_convert > 0 ? "warning" : "default"}
          value={rupees(data.to_convert_value)}
          valueClassName={data.to_convert > 0 ? "text-warning-600" : undefined}
          hint={data.to_convert === 0 ? "Every accepted quote has a sale" : `${data.to_convert} accepted, no sale yet`}
        />
      </TileButton>

      <SummaryTile icon={Trophy} label="Win rate" value={decided > 0 ? `${Math.round(winRate)}%` : "—"} hint={`${data.accepted} won, ${data.rejected} lost${data.expired > 0 ? `, ${data.expired} expired` : ""}`}>
        <SummaryBar percent={winRate} label="Share of decided quotes that were accepted" />
      </SummaryTile>

      <TileButton pressed={status === "draft"} onClick={() => toggle("draft")} label={`Drafts: ${data.draft} not sent yet. Show drafts.`}>
        <SummaryTile icon={FilePen} label="Drafts" value={data.draft.toLocaleString("en-IN")} hint={data.draft === 0 ? "Nothing waiting to send" : "Not sent to the customer yet"} />
      </TileButton>
    </section>
  );
}
