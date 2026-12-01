"use client";

/**
 * Order status (FE-26) and cancel (FE-27). The dropdown lists only the forward moves the server
 * allows. Each forward move asks for confirmation first.
 */

import { useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { changeSaleStatus } from "../api/sales";
import type { SaleDetail } from "../types";
import { ORDER_STATUS_LABEL } from "./SaleBadges";
import CancelSaleModal from "./CancelSaleModal";

const BUTTON =
  "inline-flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-auto";

export default function StatusControl({
  token,
  sale,
  onUpdated,
}: {
  token: string;
  sale: SaleDetail;
  onUpdated: (updated: SaleDetail) => void;
}) {
  const [pending, setPending] = useState<"confirmed" | "delivered" | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = sale.actions.next_statuses;

  async function confirmMove() {
    if (!pending) return;
    setSaving(true);
    setError(null);
    try {
      onUpdated(await changeSaleStatus(token, sale.id, { order_status: pending }));
      setPending(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not change the status. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (next.length === 0 && !sale.actions.can_cancel) {
    return <p className="text-xs text-[#5B5F6B]">No further status changes are possible for this sale.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {next.length > 0 && (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Move order status
            <select
              className="h-11 rounded-lg border border-[#E5E7EA] bg-white px-3 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:h-10 sm:text-sm"
              value=""
              onChange={(e) => {
                const target = e.target.value as "confirmed" | "delivered";
                if (target) setPending(target);
              }}
            >
              <option value="">Choose the next status…</option>
              {next.map((status) => (
                <option key={status} value={status}>{ORDER_STATUS_LABEL[status]}</option>
              ))}
            </select>
          </label>
          {pending && (
            <div role="alertdialog" aria-label="Confirm status change" className="rounded-lg border border-[#E5E7EA] bg-[#F4FBF7] p-3">
              <p className="text-sm text-[#1A1C21]">
                Move this sale from <strong>{ORDER_STATUS_LABEL[sale.order_status]}</strong> to <strong>{ORDER_STATUS_LABEL[pending]}</strong>?
              </p>
              <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setPending(null)} disabled={saving} className={`${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A]`}>
                  Not yet
                </button>
                <button type="button" onClick={confirmMove} disabled={saving} className={`${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`}>
                  {saving ? "Saving…" : "Yes, move it"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {sale.actions.can_cancel && (
        <button type="button" onClick={() => setCancelOpen(true)} className={`${BUTTON} border border-[#F3C4C4] bg-white text-[#B42323] hover:bg-[#FDECEC]`}>
          Cancel sale
        </button>
      )}

      {error && <p role="alert" className="text-xs font-medium text-[#B42318]">{error}</p>}

      {cancelOpen && (
        <CancelSaleModal
          token={token}
          sale={sale}
          onClose={() => setCancelOpen(false)}
          onSaved={onUpdated}
        />
      )}
    </div>
  );
}
