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
import Modal from "./Modal";
import { Button } from "@/components/ui";



export default function StatusControl({
  token,
  sale,
  onUpdated,
  quiet = false,
}: {
  token: string;
  sale: SaleDetail;
  onUpdated: (updated: SaleDetail) => void;
  /** All buttons secondary, for a card that already has the page's primary action. */
  quiet?: boolean;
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
    return <p className="text-[13px] text-navy-500">No further status changes are possible for this sale.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {next.map((status) => (
        <Button key={status} variant={status === "delivered" && !quiet ? "primary" : "secondary"} className="w-full" onClick={() => setPending(status)}>
          Mark as {ORDER_STATUS_LABEL[status].toLowerCase()}
        </Button>
      ))}
      {sale.actions.can_cancel && <Button variant="danger" className="w-full" onClick={() => setCancelOpen(true)}>Cancel sale</Button>}

      {error && <p role="alert" className="text-[13px] font-medium text-danger-600">{error}</p>}

      {pending && (
        <Modal
          title="Confirm status change"
          placement="center"
          onClose={() => setPending(null)}
          busy={saving}
          footer={<><Button disabled={saving} onClick={() => setPending(null)}>Not yet</Button><Button variant="primary" loading={saving} onClick={confirmMove}>{saving ? "Saving…" : "Yes, move it"}</Button></>}
        >
          <p className="text-sm text-navy-700">Move this sale from <strong className="font-medium text-navy-900">{ORDER_STATUS_LABEL[sale.order_status]}</strong> to <strong className="font-medium text-navy-900">{ORDER_STATUS_LABEL[pending]}</strong>?</p>
        </Modal>
      )}

      {cancelOpen && <CancelSaleModal token={token} sale={sale} onClose={() => setCancelOpen(false)} onSaved={onUpdated} />}
    </div>
  );
}
