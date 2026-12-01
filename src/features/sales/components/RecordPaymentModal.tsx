"use client";

/** Record payment (FE-25): amount up to the balance, method, a note for 'other', and an optional reference. */

import { useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { formatRupees } from "@/lib/shared/format";
import { recordSalePayment } from "../api/sales";
import { paymentFormError } from "../detail";
import { fromPaise, toPaise } from "../money";
import { PAYMENT_METHODS, type PaymentMethod, type SaleDetail } from "../types";
import { PAYMENT_METHOD_LABEL } from "./paymentLabels";
import Modal from "./Modal";

const FIELD =
  "h-11 w-full rounded-lg border border-[#E5E7EA] bg-white px-3 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:h-10 sm:text-sm";
const BUTTON =
  "inline-flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-auto";

export default function RecordPaymentModal({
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
  const [amount, setAmount] = useState(sale.balance_due);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [otherNote, setOtherNote] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = paymentFormError({ amount, method, otherNote }, sale.balance_due);
    if (problem) {
      setError(problem);
      return;
    }
    const paise = toPaise(amount) ?? 0;
    setSaving(true);
    setError(null);
    try {
      const updated = await recordSalePayment(token, sale.id, {
        amount: fromPaise(paise),
        method,
        other_note: method === "other" ? otherNote.trim() : null,
        reference: reference.trim() || null,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not record the payment. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Record payment" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
          Amount (balance due {formatRupees(sale.balance_due)})
          <input className={FIELD} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
          Method
          <select className={FIELD} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>
            ))}
          </select>
        </label>
        {method === "other" && (
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            What was it?
            <input className={FIELD} maxLength={120} value={otherNote} onChange={(e) => setOtherNote(e.target.value)} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
          Reference (optional)
          <input className={FIELD} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UPI ref, cheque no." />
        </label>
        {error && <p role="alert" className="text-xs font-medium text-[#B42318]">{error}</p>}
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={`${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`}>Cancel</button>
          <button type="submit" disabled={saving} className={`${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`}>
            {saving ? "Saving…" : "Record payment"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
