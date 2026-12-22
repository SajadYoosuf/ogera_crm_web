"use client";

/**
 * The dialogs on an invoice: edit a draft, issue it, discard it, record a payment, void it.
 * Built on the sales Modal and styled like features/sales/components/RecordPaymentModal.tsx and CancelSaleModal.tsx.
 * Each shows its own server error inside the dialog; the server checks every rule again.
 */

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "@/components/ui";
import { ApiError } from "@/lib/api/auth";
import { formatRupees, todayIso } from "@/lib/shared/format";
import Modal from "@/features/sales/components/Modal";
import { PAYMENT_METHOD_LABEL } from "@/features/sales/components/paymentLabels";
import { paymentFormError } from "@/features/sales/detail";
import { fromPaise, toPaise } from "@/features/sales/money";
import { PAYMENT_METHODS, type PaymentMethod } from "@/features/sales/types";
import { discardInvoice, issueInvoice, recordInvoicePayment, updateInvoice, voidInvoice } from "../api/invoices";
import type { InvoiceDetail } from "../types";

const FIELD =
  "h-11 w-full rounded-lg border border-[#E5E7EA] bg-white px-3 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:h-10 sm:text-sm";
const TEXTAREA =
  "min-h-24 w-full rounded-lg border border-[#E5E7EA] bg-white px-3 py-2 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:text-sm";
const BUTTON =
  "inline-flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-auto";
const CANCEL = `${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`;
const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
const DANGER = `${BUTTON} bg-[#B42323] text-white hover:bg-[#991B1B]`;
const LABEL = "flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]";
const HELP = "text-xs text-[#5B5F6B]";

/** Indian GSTIN: 2-digit state code, PAN, entity number, Z, check character. */
export const GSTIN_PATTERN = /^(0[1-9]|[1-2][0-9]|3[0-8]|97|99)[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

type ModalProps = { token: string; invoice: InvoiceDetail; onClose: () => void; onDone: (updated: InvoiceDetail) => void };

const fail = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

function FormError({ error }: { error: string | null }) {
  return error ? <p role="alert" className="text-xs font-medium text-[#B42318]">{error}</p> : null;
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>;
}

export function EditDraftModal({ token, invoice, onClose, onDone }: ModalProps) {
  const [due, setDue] = useState(invoice.due_date ?? "");
  const [gstin, setGstin] = useState(invoice.customer_gstin ?? "");
  const [address, setAddress] = useState(invoice.customer.address ?? "");
  const [notes, setNotes] = useState(invoice.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const cleanGstin = gstin.trim().toUpperCase();
    if (cleanGstin && !GSTIN_PATTERN.test(cleanGstin)) {
      setError("That GSTIN does not look right. It is 15 characters, e.g. 32ABCDE1234F1Z5.");
      return;
    }
    if (due && due < todayIso()) {
      setError("The due date cannot be before today.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateInvoice(token, invoice.id, {
        due_date: due || null,
        customer_gstin: cleanGstin || null,
        customer_address: address.trim() || null,
        notes: notes.trim() || null,
      });
      toast.success("Draft updated.");
      onDone(updated);
      onClose();
    } catch (err) {
      setError(fail(err, "Could not save the draft. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Edit draft" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <label className={LABEL}>
          Due date (optional)
          <input type="date" className={FIELD} min={todayIso()} value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <label className={LABEL}>
          Customer GSTIN (optional)
          <input
            className={`${FIELD} font-mono uppercase`}
            maxLength={15}
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            placeholder="32ABCDE1234F1Z5"
            autoComplete="off"
          />
        </label>
        <label className={LABEL}>
          Billing address (optional)
          <textarea className={TEXTAREA} maxLength={500} value={address} onChange={(e) => setAddress(e.target.value)} />
        </label>
        <label className={LABEL}>
          Notes (optional)
          <textarea className={TEXTAREA} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Shown on the invoice" />
        </label>
        <FormError error={error} />
        <Footer>
          <button type="button" onClick={onClose} className={CANCEL}>Cancel</button>
          <button type="submit" disabled={saving} className={PRIMARY}>{saving ? "Saving…" : "Save draft"}</button>
        </Footer>
      </form>
    </Modal>
  );
}

export function IssueInvoiceModal({ token, invoice, onClose, onDone }: ModalProps) {
  const [due, setDue] = useState(invoice.due_date ?? todayIso());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (due && due < todayIso()) {
      setError("The due date cannot be before today.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const issued = await issueInvoice(token, invoice.id, { due_date: due || null });
      toast.success(issued.invoice_no ? `Invoice ${issued.invoice_no} issued.` : "Invoice issued.");
      onDone(issued);
      onClose();
    } catch (err) {
      setError(fail(err, "Could not issue the invoice. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Issue invoice" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <p className={HELP}>
          Issuing gives this invoice its number and locks the customer, items and tax. After that it cannot be edited. To correct a
          mistake you void it and raise a new one.
        </p>
        <label className={LABEL}>
          Due date (amount {formatRupees(invoice.total_amount)})
          <input type="date" className={FIELD} min={todayIso()} value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <FormError error={error} />
        <Footer>
          <button type="button" onClick={onClose} className={CANCEL}>Cancel</button>
          <button type="submit" disabled={saving} className={PRIMARY}>{saving ? "Issuing…" : "Issue invoice"}</button>
        </Footer>
      </form>
    </Modal>
  );
}

export function DiscardDraftModal({ token, invoice, onClose }: Omit<ModalProps, "onDone">) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function discard() {
    setSaving(true);
    setError(null);
    try {
      await discardInvoice(token, invoice.id);
      toast.success("Draft discarded.");
      router.replace(`/dashboard/sales/${invoice.sale.id}`);
    } catch (err) {
      setError(fail(err, "Could not discard the draft. Please try again."));
      setSaving(false);
    }
  }

  return (
    <Modal title="Discard this draft?" placement="center" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className={HELP}>The draft has no invoice number yet, so nothing is lost. You can raise a new one from the sale at any time.</p>
        <FormError error={error} />
        <Footer>
          <button type="button" onClick={onClose} className={CANCEL}>Keep draft</button>
          <button type="button" disabled={saving} onClick={() => void discard()} className={DANGER}>{saving ? "Discarding…" : "Discard draft"}</button>
        </Footer>
      </div>
    </Modal>
  );
}

export function InvoicePaymentModal({ token, invoice, onClose, onDone }: ModalProps) {
  const [amount, setAmount] = useState(invoice.balance_due);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [otherNote, setOtherNote] = useState("");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = paymentFormError({ amount, method, otherNote }, invoice.balance_due);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await recordInvoicePayment(token, invoice.id, {
        amount: fromPaise(toPaise(amount) ?? 0),
        method,
        other_note: method === "other" ? otherNote.trim() : null,
        reference: reference.trim() || null,
      });
      toast.success(`Payment of ${formatRupees(amount)} recorded.`);
      onDone(updated);
      onClose();
    } catch (err) {
      setError(fail(err, "Could not record the payment. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Record payment" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <label className={LABEL}>
          Amount (balance due {formatRupees(invoice.balance_due)})
          <input className={FIELD} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className={LABEL}>
          Method
          <select className={FIELD} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>
            ))}
          </select>
        </label>
        {method === "other" && (
          <label className={LABEL}>
            What was it?
            <input className={FIELD} maxLength={120} value={otherNote} onChange={(e) => setOtherNote(e.target.value)} />
          </label>
        )}
        <label className={LABEL}>
          Reference (optional)
          <input className={FIELD} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UPI ref, cheque no." />
        </label>
        <FormError error={error} />
        <Footer>
          <button type="button" onClick={onClose} className={CANCEL}>Cancel</button>
          <button type="submit" disabled={saving} className={PRIMARY}>{saving ? "Saving…" : "Record payment"}</button>
        </Footer>
      </form>
    </Modal>
  );
}

export function VoidInvoiceModal({ token, invoice, onClose, onDone }: ModalProps) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = reason.trim();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!trimmed) {
      setError("Give a reason for voiding this invoice.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onDone(await voidInvoice(token, invoice.id, trimmed));
      toast.success("Invoice voided.");
      onClose();
    } catch (err) {
      setError(fail(err, "Could not void the invoice. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Void ${invoice.invoice_no ?? "invoice"}?`} placement="center" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <p className={HELP}>The number stays on record as void and cannot be reused. The sale is freed, so you can raise a corrected invoice for it.</p>
        <label className={LABEL}>
          Reason
          <textarea className={TEXTAREA} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Wrong customer, wrong price…" />
        </label>
        <FormError error={error} />
        <Footer>
          <button type="button" onClick={onClose} className={CANCEL}>Keep invoice</button>
          <button type="submit" disabled={saving || !trimmed} className={DANGER}>{saving ? "Voiding…" : "Void invoice"}</button>
        </Footer>
      </form>
    </Modal>
  );
}
