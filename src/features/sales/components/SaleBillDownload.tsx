"use client";

/**
 * SaleBillDownload: downloads the bill (or GST tax invoice) for one sale.
 *
 * The browser asks the Next.js route /api/sales/[id]/pdf with the JWT in a header, so the token never
 * appears in a URL. The server decides the form (plain bill or tax invoice) and who may see the sale.
 */

import { useState } from "react";
import { FileText } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { buttonClass } from "@/components/ui";

type Props = { saleId: number; saleNo: string };

export default function SaleBillDownload({ saleId, saleNo }: Props) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    if (!token || loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/sales/${saleId}/pdf`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) {
        const detail = await response.json().then((b: { detail?: unknown }) => (typeof b.detail === "string" ? b.detail : null)).catch(() => null);
        throw new Error(detail ?? `The bill could not be created (${response.status}).`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `bill-${saleNo}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The bill could not be created.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={() => void download()} disabled={loading} className={`${buttonClass("secondary", "md")} w-full`}>
        <FileText className="size-4" aria-hidden="true" />
        {loading ? "Creating bill…" : "Download bill"}
      </button>
      {error && (
        <p role="alert" className="text-xs font-medium text-danger-600">
          {error}{" "}
          <button type="button" onClick={() => void download()} className="underline underline-offset-2">Try again</button>
        </p>
      )}
    </div>
  );
}
