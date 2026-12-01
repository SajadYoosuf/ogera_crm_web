"use client";

/** Cancel sale (FE-27): needs a reason. Only offered to manager and admin, and only when nothing is paid. */

import { useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { changeSaleStatus } from "../api/sales";
import type { SaleDetail } from "../types";
import Modal from "./Modal";

const BUTTON =
  "inline-flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-auto";

export default function CancelSaleModal({
  token,
  sale,
  onClose,
  onSaved,
}: {
  token: string;
  sale: SaleDetail;
  onClose: () => void;
  onSaved: (updated: SaleDetail) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const trimmed = reason.trim();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!trimmed) {
      setError("Give a reason for cancelling this sale.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await changeSaleStatus(token, sale.id, { order_status: "cancelled", cancel_reason: trimmed });
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not cancel the sale. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Cancel ${sale.sale_no}?`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <p className="text-xs text-[#5B5F6B]">A cancelled sale cannot be changed. Refunds are not part of this version, so a sale with payments cannot be cancelled.</p>
        <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
          Reason
          <textarea
            className="min-h-24 rounded-lg border border-[#E5E7EA] bg-white px-3 py-2 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:text-sm"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {error && <p role="alert" className="text-xs font-medium text-[#B42318]">{error}</p>}
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={`${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`}>Keep sale</button>
          <button type="submit" disabled={saving || !trimmed} className={`${BUTTON} bg-[#B42323] text-white hover:bg-[#991B1B]`}>
            {saving ? "Cancelling…" : "Cancel sale"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
