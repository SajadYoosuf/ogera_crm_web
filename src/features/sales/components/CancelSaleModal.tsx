"use client";

/** Cancel sale (FE-27): needs a reason. Only offered to manager and admin, and only when nothing is paid. */

import { useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { Button, Textarea } from "@/components/ui";
import { changeSaleStatus } from "../api/sales";
import type { SaleDetail } from "../types";
import Modal from "./Modal";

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
    <Modal
      title={`Cancel ${sale.sale_no}?`}
      placement="center"
      onClose={onClose}
      busy={saving}
      footer={<><Button disabled={saving} onClick={onClose}>Keep sale</Button><Button type="submit" form="cancel-sale-form" variant="danger" loading={saving} disabled={!trimmed}>{saving ? "Cancelling…" : "Cancel sale"}</Button></>}
    >
      <form id="cancel-sale-form" onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <p className="text-sm text-navy-500">A cancelled sale cannot be changed. Refunds are not part of this version, so a sale with payments cannot be cancelled.</p>
        <Textarea label="Reason" data-autofocus maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} error={error ?? undefined} />
      </form>
    </Modal>
  );
}
