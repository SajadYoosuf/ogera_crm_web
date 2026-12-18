"use client";

/**
 * QuotePDFDownload — downloads the quote PDF via the Next.js proxy route.
 * The route authenticates with the backend and streams the bytes back to
 * the browser as a file download, keeping the JWT out of the URL.
 */

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";

type Props = {
  quoteId: number;
  quoteNo: string;
  className?: string;
};

export function QuotePDFDownload({ quoteId, quoteNo, className = "" }: Props) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/quotations/${quoteId}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(`PDF fetch failed (${response.status})`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `quote-${quoteNo}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium px-4 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-brand-600/35 disabled:cursor-not-allowed sm:min-h-9";

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={handleDownload} disabled={loading} className={`${BUTTON} ${className}`}>
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="12" y1="10" x2="12" y2="16" />
          <polyline points="8 14 12 18 16 14" />
        </svg>
        {loading ? "Generating…" : "Download PDF"}
      </button>
      {error && <span className="text-xs text-danger-600">{error}</span>}
    </div>
  );
}
