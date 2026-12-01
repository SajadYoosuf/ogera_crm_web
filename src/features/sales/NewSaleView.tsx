"use client";

/**
 * /dashboard/sales/new — create a sale. Opened from the sales register, a contact, or a lead.
 *
 * Flow: type the phone (the customer is looked up as you type) -> add items -> take a payment -> save.
 * The server decides everything that matters (customer matching, prices, branch, dates). The form
 * checks the same rules first so the user sees problems before saving, and treats the server's answer
 * as the final word.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { listBranches, type BranchOption } from "@/features/contacts/api/contacts";
import { listProducts, type ProductListItem } from "@/features/products/api/products";
import { formatDate, formatRupees, todayIso } from "@/lib/shared/format";
import { isHeadRole } from "@/lib/shared/roles";
import { createSale, getSalePrefill, restoreCustomer } from "./api/sales";
import { useCustomerLookup } from "./hooks/useCustomerLookup";
import { fromPaise, linePaise, normalisePhoneInput, phoneDigits, toPaise } from "./money";
import {
  PAYMENT_METHODS,
  type CustomerLookup,
  type PaymentMethod,
  type SaleCreatePayload,
  type SaleSource,
} from "./types";

// Phones: 16px input text (stops iOS zoom) and 44px targets. Desktop: 40px and 14px text.
const FIELD =
  "h-11 w-full rounded-lg border border-[#E5E7EA] bg-white px-3 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 disabled:bg-[#F4F5F7] read-only:bg-[#F4F5F7] sm:h-10 sm:text-sm";
const BUTTON =
  "inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10";
const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
const GHOST = `${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`;
const CARD = "rounded-xl border border-[#E5E7EA] bg-white p-4 sm:p-5";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]";
const ERROR_TEXT = "text-xs font-medium text-[#B42318]";

type Line = {
  key: number;
  productId: number | null;
  /** Catalogue price in paise when the line came from the catalogue; null for custom items. */
  catalogue: number | null;
  name: string;
  quantity: string;
  unitPrice: string;
  discount: string;
  reason: string;
};

const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  bank: "Bank transfer",
  other: "Other",
};

function newKey() {
  return Math.floor(Math.random() * 1_000_000_000);
}

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function NewSaleView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { token, user } = useAuth();
  const head = isHeadRole(user?.role);

  const [branches, setBranches] = useState<BranchOption[]>([]);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listBranches(token).then((list) => {
      if (!cancelled) setBranches(list.filter((b) => b.is_active));
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Form state
  const [phoneInput, setPhoneInput] = useState(() => normalisePhoneInput(searchParams.get("phone") ?? ""));
  const [nameInput, setNameInput] = useState("");
  const [headBranchId, setHeadBranchId] = useState<number | null>(null);
  // ?source=pipeline comes from the Won prompt on the pipeline board (FE-35).
  const prefillContactId = Number(searchParams.get("contactId")) || null;
  const [source, setSource] = useState<SaleSource>(() => (searchParams.get("source") === "pipeline" ? "pipeline" : "direct"));
  const [lines, setLines] = useState<Line[]>([]);
  const [soldDate, setSoldDate] = useState(() => todayIso());
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");
  const [payOther, setPayOther] = useState("");
  const [payRef, setPayRef] = useState("");
  const [notes, setNotes] = useState("");
  const [idempotencyKey] = useState(newIdempotencyKey);

  const [refreshKey, setRefreshKey] = useState(0);

  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  // FE-35: prefill the contact and its products when opened from the pipeline.
  useEffect(() => {
    if (!token || !prefillContactId) return;
    let cancelled = false;
    getSalePrefill(token, prefillContactId)
      .then((prefill) => {
        if (cancelled) return;
        setPhoneInput(normalisePhoneInput(prefill.phone));
        const usable = prefill.items.filter((item) => item.product_is_active);
        setLines(
          usable.map((item) => {
            const price = toPaise(item.unit_price) ?? 0;
            return {
              key: newKey(),
              productId: item.product_id,
              catalogue: price,
              name: item.product_name,
              quantity: String(Number(item.quantity)),
              unitPrice: fromPaise(price),
              discount: "0",
              reason: "",
            };
          }),
        );
        const productNotes = prefill.items
          .filter((item) => item.notes)
          .map((item) => `${item.product_name}: ${item.notes}`)
          .join("\n");
        if (productNotes) setNotes(productNotes);
        if (usable.length < prefill.items.length) setNotice("Some products are inactive and were not added.");
        if (!prefill.has_won) setFormError("This contact has not reached Won yet, so the sale cannot be saved.");
      })
      .catch((err) => {
        if (!cancelled) setFormError(errorMessage(err, "Could not load this contact's products."));
      });
    return () => {
      cancelled = true;
    };
  }, [token, prefillContactId]);

  const phone = normalisePhoneInput(phoneInput);
  const lookup = useCustomerLookup(token, phone, refreshKey);
  const result: CustomerLookup | null = lookup.status === "done" ? lookup.result : null;
  const customer = result?.status === "contact" ? result.contact : null;
  const lead = result?.status === "lead" ? result.lead : null;
  const deleted = result?.status === "deleted_contact" ? result.contact : null;
  const isNew = result?.status === "none";
  const nameRequired = isNew;

  const branchId = head ? headBranchId : (user?.branch_id ?? null);
  const branchName = branchId === null ? null : (branches.find((b) => b.id === branchId)?.name ?? "Your branch");

  // ── Totals (paise) ────────────────────────────────────────────────────────
  const calc = useMemo(
    () =>
      lines.map((line) => {
        const gross = linePaise(line.quantity, line.unitPrice);
        const disc = toPaise(line.discount) ?? 0;
        return { gross, disc, total: gross - disc };
      }),
    [lines],
  );
  const subtotal = calc.reduce((sum, c) => sum + c.gross, 0);
  const discountTotal = calc.reduce((sum, c) => sum + c.disc, 0);
  const total = subtotal - discountTotal;
  const paidPaise = toPaise(payAmount) ?? 0;
  const remaining = total - paidPaise;

  // ── Problems (shown inline after the first save attempt) ─────────────────
  const lineProblems = lines.flatMap((line, index) => {
    const label = `Item ${index + 1}`;
    const out: string[] = [];
    if (line.productId === null && !line.name.trim()) out.push(`${label}: enter the item name.`);
    if (!(Number(line.quantity) > 0)) out.push(`${label}: quantity must be more than zero.`);
    if (toPaise(line.unitPrice) === null) out.push(`${label}: enter a price of zero or more.`);
    const disc = toPaise(line.discount);
    if (disc === null) out.push(`${label}: enter a discount of zero or more.`);
    else if (disc > linePaise(line.quantity, line.unitPrice)) out.push(`${label}: discount is more than the line amount.`);
    if (line.catalogue !== null && toPaise(line.unitPrice) !== line.catalogue && !line.reason.trim()) {
      out.push(`${label}: give a reason for changing the price.`);
    }
    return out;
  });

  const problems: string[] = [];
  if (phoneDigits(phone).length < 7) problems.push("Enter a valid phone number, 7 to 15 digits.");
  if (deleted) problems.push(head ? "Restore this customer before saving." : "A manager must restore this customer.");
  if (nameRequired && !nameInput.trim()) problems.push("Enter the customer's name for a new customer.");
  if (!branchId) problems.push(head ? "Choose a branch." : "Your account has no branch, so you cannot create sales.");
  if (lines.length === 0) problems.push("Add at least one item.");
  problems.push(...lineProblems);
  if (paidPaise < 0) problems.push("Enter a payment amount of zero or more.");
  if (paidPaise > total) problems.push("The payment cannot be more than the total.");
  if (paidPaise > 0 && payMethod === "other" && !payOther.trim()) problems.push("Say what the ‘other’ payment was.");
  if (head && soldDate > todayIso()) problems.push("The sale date cannot be in the future.");

  const blocked = Boolean(deleted && !head) || lookup.status === "searching";
  const canSave = !saving && !blocked && !restoring;

  // ── Actions ──────────────────────────────────────────────────────────────
  function addLine(line: Omit<Line, "key">) {
    setLines((prev) => [...prev, { ...line, key: newKey() }]);
  }

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function removeLine(key: number) {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }

  async function restore() {
    if (!token || !deleted) return;
    setRestoring(true);
    setFormError(null);
    try {
      await restoreCustomer(token, deleted.id);
      setNotice("Customer restored.");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFormError(errorMessage(err, "Could not restore this customer."));
    } finally {
      setRestoring(false);
    }
  }

  function buildPayload(): SaleCreatePayload | null {
    if (!branchId) return null;
    const payments =
      paidPaise > 0
        ? [
            {
              amount: fromPaise(paidPaise),
              method: payMethod,
              other_note: payMethod === "other" ? payOther.trim() : null,
              reference: payRef.trim() || null,
            },
          ]
        : [];
    return {
      phone,
      name: nameInput.trim() || null,
      contact_id: customer?.id ?? null,
      lead_id: lead?.id ?? null,
      branch_id: branchId,
      source,
      items: lines.map((line) => ({
        product_id: line.productId,
        name: line.productId === null ? line.name.trim() : null,
        quantity: String(Number(line.quantity)),
        unit_price: fromPaise(toPaise(line.unitPrice) ?? 0),
        discount: fromPaise(toPaise(line.discount) ?? 0),
        price_override_reason:
          line.catalogue !== null && toPaise(line.unitPrice) !== line.catalogue ? line.reason.trim() : null,
      })),
      payments,
      // Only sent when a manager or admin picks a day other than today.
      sold_at: head && soldDate !== todayIso() ? `${soldDate}T12:00:00+05:30` : undefined,
      notes: notes.trim() || null,
      idempotency_key: idempotencyKey,
    };
  }

  async function save() {
    setAttempted(true);
    setFormError(null);
    setNotice(null);
    if (problems.length > 0 || !token) return;
    const payload = buildPayload();
    if (!payload) return;
    setSaving(true);
    try {
      const created = await createSale(token, payload);
      router.push(`/dashboard/sales?created=${encodeURIComponent(created.sale_no)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Phone conflict: show the customer card the server now sees, not an error (FE-19).
        setRefreshKey((k) => k + 1);
        setNotice("This number was just saved by someone else. The customer card has been refreshed.");
      } else {
        setFormError(errorMessage(err, "The sale could not be saved. Please try again."));
      }
      setSaving(false);
    }
  }

  const showProblems = attempted && problems.length > 0;

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">New sale</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <Link href="/dashboard/sales" className={GHOST}>Back to sales</Link>
          <NavbarUserSection />
        </div>
      </header>

      <main className="grid min-w-0 flex-1 grid-cols-1 gap-4 px-4 py-5 sm:px-6 sm:py-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          {/* Customer */}
          <section aria-labelledby="customer-heading" className={CARD}>
            <h2 id="customer-heading" className="mb-3 text-sm font-bold text-[#1A1C21]">Customer</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                Phone
                <input
                  className={FIELD}
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="e.g. 98765 43210"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(normalisePhoneInput(e.target.value))}
                />
              </label>
              <label className={LABEL}>
                <span>Name{nameRequired && <span className="text-[#B42318]"> *</span>}</span>
                <input
                  className={FIELD}
                  value={customer ? (customer.name ?? "") : nameInput}
                  readOnly={Boolean(customer)}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={nameRequired ? "Required for a new customer" : "Customer name"}
                />
                {customer && nameInput.trim() && nameInput.trim() !== (customer.name ?? "") && (
                  <span className="text-[11px] text-[#667085]">Stored name: {customer.name ?? "—"}</span>
                )}
              </label>
            </div>

            <div className="mt-3" aria-live="polite">
              <LookupPanel
                status={lookup.status}
                error={lookup.status === "error" ? lookup.error : null}
                result={result}
                head={head}
                restoring={restoring}
                onRestore={restore}
              />
            </div>
          </section>

          {/* Branch and source */}
          <section aria-labelledby="sale-heading" className={CARD}>
            <h2 id="sale-heading" className="mb-3 text-sm font-bold text-[#1A1C21]">Sale</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className={LABEL}>
                Branch
                {head ? (
                  <select
                    className={FIELD}
                    value={headBranchId ?? ""}
                    onChange={(e) => setHeadBranchId(e.target.value ? Number(e.target.value) : null)}
                  >
                    <option value="">Choose a branch</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                ) : (
                  <input className={FIELD} readOnly value={branchName ?? "No branch"} />
                )}
              </div>
              <label className={LABEL}>
                Source
                <select className={FIELD} value={source} onChange={(e) => setSource(e.target.value as SaleSource)}>
                  <option value="direct">Direct</option>
                  <option value="pipeline">From pipeline</option>
                </select>
              </label>
              <label className={LABEL}>
                Sold on
                <input
                  type="date"
                  className={FIELD}
                  value={soldDate}
                  max={todayIso()}
                  disabled={!head}
                  onChange={(e) => setSoldDate(e.target.value)}
                />
                {!head && <span className="text-[11px] text-[#667085]">Managers can record an earlier date.</span>}
              </label>
            </div>
          </section>

          {/* Items */}
          <section aria-labelledby="items-heading" className={CARD}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="items-heading" className="text-sm font-bold text-[#1A1C21]">Items</h2>
            </div>
            <ProductSearch
              token={token}
              onPick={(p) =>
                addLine({
                  productId: p.id,
                  catalogue: toPaise(p.offer_price ?? p.price) ?? 0,
                  name: p.name,
                  quantity: "1",
                  unitPrice: fromPaise(toPaise(p.offer_price ?? p.price) ?? 0),
                  discount: "0",
                  reason: "",
                })
              }
              onCustom={(name) =>
                addLine({ productId: null, catalogue: null, name, quantity: "1", unitPrice: "", discount: "0", reason: "" })
              }
            />

            {lines.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-[#D0D5DD] p-4 text-center text-sm text-[#667085]">
                No items yet. Search for a product above, or type an item that is not in the catalogue.
              </p>
            ) : (
              // Phones: each item is a card with labelled fields. From md up: a table.
              <div className="mt-4">
                <table className="block w-full text-left text-sm md:table md:min-w-[640px]">
                  <thead className="hidden text-xs text-[#667085] md:table-header-group">
                    <tr>
                      <th className="py-2 pr-2 font-medium">Item</th>
                      <th className="py-2 pr-2 font-medium">Qty</th>
                      <th className="py-2 pr-2 font-medium">Unit price</th>
                      <th className="py-2 pr-2 font-medium">Discount</th>
                      <th className="py-2 pr-2 text-right font-medium">Line total</th>
                      <th className="py-2 font-medium"><span className="sr-only">Remove</span></th>
                    </tr>
                  </thead>
                  <tbody className="block space-y-3 md:table-row-group md:space-y-0">
                    {lines.map((line, index) => {
                      const priceChanged = line.catalogue !== null && toPaise(line.unitPrice) !== line.catalogue;
                      return (
                        <tr key={line.key} className="block rounded-lg border border-[#E5E7EA] p-3 align-top md:table-row md:rounded-none md:border-0 md:border-t md:border-[#EEF0F2] md:p-0">
                          <td data-label="Item" className="block py-2 pr-2 before:mb-1 before:block before:text-xs before:font-medium before:text-[#667085] before:content-[attr(data-label)] md:table-cell md:py-2 md:before:hidden">
                            {line.productId === null ? (
                              <input
                                aria-label={`Item ${index + 1} name`}
                                className={FIELD}
                                value={line.name}
                                placeholder="Item name"
                                onChange={(e) => updateLine(line.key, { name: e.target.value })}
                              />
                            ) : (
                              <span className="font-medium text-[#1A1C21]">{line.name}</span>
                            )}
                            {priceChanged && (
                              <input
                                aria-label={`Item ${index + 1} reason for price change`}
                                className={`${FIELD} mt-2`}
                                placeholder={`Reason for price change (catalogue ${fromPaise(line.catalogue ?? 0)})`}
                                value={line.reason}
                                onChange={(e) => updateLine(line.key, { reason: e.target.value })}
                              />
                            )}
                          </td>
                          <td data-label="Qty" className="block py-2 pr-2 before:mb-1 before:block before:text-xs before:font-medium before:text-[#667085] before:content-[attr(data-label)] md:table-cell md:before:hidden">
                            <input
                              aria-label={`Item ${index + 1} quantity`}
                              className={`${FIELD} md:w-20`}
                              inputMode="decimal"
                              value={line.quantity}
                              onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                            />
                          </td>
                          <td data-label="Unit price" className="block py-2 pr-2 before:mb-1 before:block before:text-xs before:font-medium before:text-[#667085] before:content-[attr(data-label)] md:table-cell md:before:hidden">
                            <input
                              aria-label={`Item ${index + 1} unit price`}
                              className={`${FIELD} md:w-28`}
                              inputMode="decimal"
                              value={line.unitPrice}
                              onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                            />
                          </td>
                          <td data-label="Discount" className="block py-2 pr-2 before:mb-1 before:block before:text-xs before:font-medium before:text-[#667085] before:content-[attr(data-label)] md:table-cell md:before:hidden">
                            <input
                              aria-label={`Item ${index + 1} discount`}
                              className={`${FIELD} md:w-24`}
                              inputMode="decimal"
                              value={line.discount}
                              onChange={(e) => updateLine(line.key, { discount: e.target.value })}
                            />
                          </td>
                          <td data-label="Line total" className="block py-2 pr-2 text-left font-semibold tabular-nums text-[#1A1C21] before:mb-1 before:block before:text-xs before:font-medium before:font-normal before:text-[#667085] before:content-[attr(data-label)] md:table-cell md:text-right md:before:hidden">
                            {formatRupees(fromPaise(calc[index]?.total ?? 0))}
                          </td>
                          <td className="block py-1 text-right md:table-cell md:py-2">
                            <button
                              type="button"
                              className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-[#B42318] hover:underline md:min-h-0 md:px-0"
                              onClick={() => removeLine(line.key)}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Totals, payment, save */}
        <aside className="min-w-0 space-y-4 xl:sticky xl:top-4 xl:self-start">
          <section aria-labelledby="totals-heading" className={CARD}>
            <h2 id="totals-heading" className="mb-3 text-sm font-bold text-[#1A1C21]">Totals</h2>
            <dl className="space-y-2 text-sm">
              <Row label="Subtotal" value={formatRupees(fromPaise(subtotal))} />
              <Row label="Discount" value={`− ${formatRupees(fromPaise(discountTotal))}`} />
              <Row label="Total" value={formatRupees(fromPaise(total))} strong />
            </dl>
          </section>

          <section aria-labelledby="payment-heading" className={CARD}>
            <h2 id="payment-heading" className="mb-3 text-sm font-bold text-[#1A1C21]">Payment</h2>
            <div className="space-y-3">
              <label className={LABEL}>
                Amount received (zero is allowed)
                <input
                  className={FIELD}
                  inputMode="decimal"
                  placeholder="0.00"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </label>
              <label className={LABEL}>
                Method
                <select className={FIELD} value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{PAYMENT_LABEL[m]}</option>
                  ))}
                </select>
              </label>
              {payMethod === "other" && (
                <label className={LABEL}>
                  <span>What was it?<span className="text-[#B42318]"> *</span></span>
                  <input className={FIELD} value={payOther} onChange={(e) => setPayOther(e.target.value)} maxLength={120} />
                </label>
              )}
              <label className={LABEL}>
                Reference (optional)
                <input className={FIELD} value={payRef} onChange={(e) => setPayRef(e.target.value)} maxLength={120} placeholder="UPI ref, cheque no." />
              </label>
              <dl className="space-y-1 rounded-lg bg-[#F4FBF7] p-3 text-sm">
                <Row label="Balance due" value={formatRupees(fromPaise(Math.max(remaining, 0)))} strong />
              </dl>
            </div>
          </section>

          <section aria-labelledby="notes-heading" className={CARD}>
            <h2 id="notes-heading" className="mb-3 text-sm font-bold text-[#1A1C21]">Notes</h2>
            <textarea
              aria-label="Notes"
              className="min-h-24 w-full rounded-lg border border-[#E5E7EA] bg-white p-3 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:text-sm"
              value={notes}
              maxLength={2000}
              onChange={(e) => setNotes(e.target.value)}
            />
          </section>

          {notice && <p role="status" className="rounded-lg bg-[#ECFDF3] px-3 py-2 text-sm text-[#067647]">{notice}</p>}
          {formError && <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{formError}</p>}
          {showProblems && (
            <ul role="alert" className="space-y-1 rounded-lg bg-[#FEF3F2] px-3 py-2">
              {problems.map((p) => (
                <li key={p} className={ERROR_TEXT}>{p}</li>
              ))}
            </ul>
          )}

          <button type="button" className={`${PRIMARY} w-full`} disabled={!canSave} onClick={save}>
            {saving ? "Saving…" : "Save sale"}
          </button>
          {deleted && !head && (
            <p className="text-center text-xs text-[#667085]">Sales for this customer are paused until a manager restores them.</p>
          )}
        </aside>
      </main>
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={strong ? "font-semibold text-[#1A1C21]" : "text-[#667085]"}>{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-base font-bold text-[#0E4D3A]" : "text-[#1A1C21]"}`}>{value}</dd>
    </div>
  );
}

function LookupPanel({
  status,
  error,
  result,
  head,
  restoring,
  onRestore,
}: {
  status: "idle" | "searching" | "error" | "done";
  error: string | null;
  result: CustomerLookup | null;
  head: boolean;
  restoring: boolean;
  onRestore: () => void;
}) {
  if (status === "idle") return <p className="text-xs text-[#667085]">Type the customer&apos;s phone number to find them.</p>;
  if (status === "searching") return <p className="text-xs text-[#667085]">Looking up this number…</p>;
  if (status === "error") return <p className={ERROR_TEXT}>{error}</p>;
  if (!result) return null;

  if (result.status === "contact") {
    const c = result.contact;
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-[#D1FADF] bg-[#F6FEF9] p-3 text-sm sm:grid-cols-4">
        <Field label="Branch" value={c.branch?.name ?? "—"} />
        <Field label="Owner" value={c.owner?.name ?? "—"} />
        <Field label="Last purchase" value={c.last_purchase_at ? formatDate(c.last_purchase_at) : "None yet"} />
        <Field label="Open balance" value={formatRupees(c.open_balance)} />
      </div>
    );
  }

  if (result.status === "lead") {
    return (
      <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] p-3 text-sm text-[#7A4B00]">
        <p className="font-semibold">This number is an existing lead. It will be converted to a customer when you save.</p>
        <p className="mt-1 text-xs">
          {result.lead.name ?? "Lead"} · status {result.lead.status} · owner {result.lead.owner?.name ?? "not assigned"}
        </p>
      </div>
    );
  }

  if (result.status === "deleted_contact") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] p-3 text-sm text-[#B42318]">
        <p className="font-semibold">
          {head ? "This customer was deleted. Restore them to continue." : "A manager must restore this customer."}
        </p>
        {head && (
          <button type="button" className={GHOST} disabled={restoring} onClick={onRestore}>
            {restoring ? "Restoring…" : `Restore ${result.contact.name ?? "customer"}`}
          </button>
        )}
      </div>
    );
  }

  return <p className="text-xs text-[#667085]">New customer. A consumer contact will be created in this branch when you save.</p>;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-medium text-[#667085]">{label}</dt>
      <dd className="font-semibold text-[#1A1C21]">{value}</dd>
    </div>
  );
}

function ProductSearch({
  token,
  onPick,
  onCustom,
}: {
  token: string | null;
  onPick: (product: ProductListItem) => void;
  onCustom: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ q: string; items: ProductListItem[] } | null>(null);
  const term = query.trim();

  useEffect(() => {
    if (!token || term === "") return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      listProducts(token, { q: term, active: true, limit: 8 })
        .then((res) => {
          if (!cancelled) setFound({ q: term, items: res.items });
        })
        .catch(() => {
          if (!cancelled) setFound({ q: term, items: [] });
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [token, term]);

  const current = term !== "" && found?.q === term ? found.items : [];
  const searching = term !== "" && found?.q !== term;

  return (
    <div className="relative">
      <label className={LABEL}>
        Add item
        <input
          className={FIELD}
          value={query}
          placeholder="Search products, or type a custom item"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && term && current.length === 0) {
              e.preventDefault();
              onCustom(term);
              setQuery("");
            }
          }}
        />
      </label>
      {term !== "" && (
        <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-[#E5E7EA] bg-white p-1 shadow-lg">
          {current.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-[#F4FBF7] focus-visible:outline-2 focus-visible:outline-[#0E4D3A] sm:min-h-0"
                onClick={() => {
                  onPick(p);
                  setQuery("");
                }}
              >
                <span className="font-medium text-[#1A1C21]">{p.name}</span>
                <span className="tabular-nums text-[#667085]">{formatRupees(p.offer_price ?? p.price)}</span>
              </button>
            </li>
          ))}
          {!searching && (
            <li>
              <button
                type="button"
                className="min-h-11 w-full rounded-md px-3 py-2 text-left text-sm text-[#0E4D3A] hover:bg-[#F4FBF7] focus-visible:outline-2 focus-visible:outline-[#0E4D3A] sm:min-h-0"
                onClick={() => {
                  onCustom(term);
                  setQuery("");
                }}
              >
                Add “{term}” as a custom item
              </button>
            </li>
          )}
          {searching && <li className="px-3 py-2 text-xs text-[#667085]">Searching…</li>}
        </ul>
      )}
    </div>
  );
}
