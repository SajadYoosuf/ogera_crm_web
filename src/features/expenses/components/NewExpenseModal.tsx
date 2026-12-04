"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { createExpense, type ExpenseCategory } from "../api/expenses";

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "petrol",        label: "Petrol / Fuel" },
  { value: "food",          label: "Food / Meals" },
  { value: "maintenance",   label: "Maintenance" },
  { value: "accommodation", label: "Accommodation" },
  { value: "other",         label: "Other" },
];

export default function NewExpenseModal({ onClose, onCreated }: Props) {
  const { token } = useAuth();
  const backdropRef = useRef<HTMLDivElement>(null);

  const [title, setTitle]       = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("petrol");
  const [amount, setAmount]     = useState("");
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState("");

  // Escape closes unless a request is in flight.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape" && !saving) onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    const trimmedTitle = title.trim();
    const parsedAmount = parseFloat(amount);

    if (!trimmedTitle) { setError("Give the claim a title so the manager knows what it is."); return; }
    if (!parsedAmount || parsedAmount <= 0) { setError("Enter an amount greater than ₹0."); return; }

    setSaving(true);
    setError("");
    try {
      await createExpense(token, {
        title: trimmedTitle,
        category,
        amount: parsedAmount,
      });
      onCreated();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not submit the claim. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const canSubmit = title.trim().length > 0 && parseFloat(amount) > 0;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => { if (e.target === backdropRef.current && !saving) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-expense-title"
        className="flex w-full max-w-[480px] flex-col rounded-2xl bg-white shadow-[0_24px_64px_rgba(16,24,40,0.28)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EA] px-6 py-4">
          <h2 id="new-expense-title" className="font-[family-name:var(--font-sora,Sora)] text-[17px] font-bold tracking-tight text-[#0E4D3A]">
            New expense claim
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A8F9C] hover:bg-[#F3F4F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7A4F] disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <form id="new-expense-form" onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4 px-6 py-5">

          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="exp-title" className="text-xs font-semibold text-[#3A3E4A]">
              What is this for? <span className="text-red-500" aria-hidden>*</span>
            </label>
            <input
              id="exp-title"
              type="text"
              required
              maxLength={500}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Petrol to Kottakkal site"
              autoFocus
              className="crm-input"
            />
            <p className="text-right text-[11px] text-[#9AA0AC]">{title.length}/500</p>
          </div>

          {/* Category + Amount row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="exp-category" className="text-xs font-semibold text-[#3A3E4A]">
                Category <span className="text-red-500" aria-hidden>*</span>
              </label>
              <select
                id="exp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="crm-select"
              >
                {CATEGORIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="exp-amount" className="text-xs font-semibold text-[#3A3E4A]">
                Amount (₹) <span className="text-red-500" aria-hidden>*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-semibold text-[#8A8F9C]">₹</span>
                <input
                  id="exp-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="crm-input pl-7 tabular-nums"
                />
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#E5E7EA] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 rounded-lg border border-[#DEE1E5] bg-white px-4 text-sm font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7A4F]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="new-expense-form"
            disabled={saving || !canSubmit}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E7A4F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0E4D3A] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7A4F]"
          >
            {saving && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            )}
            {saving ? "Submitting…" : "Submit claim"}
          </button>
        </div>
      </section>
    </div>
  );
}
