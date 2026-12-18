"use client";

/** Record payment (FE-25): amount up to the balance, method, a note for 'other', and an optional reference. */

import { useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { formatRupees } from "@/lib/shared/format";
import { Button, Input } from "@/components/ui";
import SelectField from "@/components/SelectField";
import { recordSalePayment } from "../api/sales";
import { paymentFormError } from "../detail";
import { fromPaise, toPaise } from "../money";
import { PAYMENT_METHODS, type PaymentMethod, type SaleDetail } from "../types";
import { PAYMENT_METHOD_LABEL } from "./paymentLabels";
import Modal from "./Modal";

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
    <Modal
      title="Record payment"
      onClose={onClose}
      busy={saving}
      footer={<><Button disabled={saving} onClick={onClose}>Cancel</Button><Button type="submit" form="record-payment-form" variant="primary" loading={saving}>{saving ? "Saving…" : "Record payment"}</Button></>}
    >
      <form id="record-payment-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input label="Amount" leading="₹" data-autofocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} hint={`Balance due ${formatRupees(sale.balance_due)}`} />
        <SelectField label="Method" value={method} onChange={(value) => setMethod(value as PaymentMethod)} options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))} />
        {method === "other" && <Input label="What was it?" maxLength={120} value={otherNote} onChange={(e) => setOtherNote(e.target.value)} />}
        <Input label="Reference (optional)" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UPI ref, cheque no." />
        {error && <p role="alert" className="text-[13px] font-medium text-danger-600">{error}</p>}
      </form>
    </Modal>
  );
}
