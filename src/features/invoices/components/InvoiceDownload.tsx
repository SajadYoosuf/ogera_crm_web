"use client";

/**
 * InvoiceDownload — downloads the invoice PDF via the Next.js route (/api/invoices/[id]/pdf).
 * The route authenticates with the backend and returns the bytes, keeping the JWT out of the URL.
 * Same pattern as features/quotations/components/QuotePDFDownload.tsx. Drafts have no number and no PDF.
 */

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { invoicePdfFileName } from "../pdf/invoicePdf";

type Props = {
  invoiceId: number;
  invoiceNo: string;
  className?: string;
};

const BUTTON =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EA] bg-white px-4 text-sm font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F4FBF7] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] sm:h-10";

export function InvoiceDownload({ invoiceId, invoiceNo, className = "" }: Props) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/pdf`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
        throw new Error(typeof body?.detail === "string" ? body.detail : `PDF download failed (${response.status})`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = invoicePdfFileName(invoiceNo);
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-stretch gap-1">
      <button type="button" onClick={handleDownload} disabled={loading} className={`${BUTTON} ${className}`}>
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="12" y1="10" x2="12" y2="16" />
          <polyline points="8 14 12 18 16 14" />
        </svg>
        {loading ? "Generating…" : "Download PDF"}
      </button>
      {error && <span role="alert" className="text-xs text-[#B42318]">{error}</span>}
    </div>
  );
}
