"use client";

import { useState } from "react";
import { Button, Input, Modal, Select, toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { createExpense, type ExpenseCategory } from "../api/expenses";

export type ExpenseDraft = { title?: string; category?: ExpenseCategory; amount?: string };

interface Props {
  /** Filled in when a rejected claim is sent again. */
  initial?: ExpenseDraft;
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

export default function NewExpenseModal({ initial, onClose, onCreated }: Props) {
  const { token } = useAuth();

  const [title, setTitle]       = useState(initial?.title ?? "");
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? "petrol");
  const [amount, setAmount]     = useState(initial?.amount ?? "");
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState("");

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
      toast.success("Claim submitted.");
      onCreated();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not submit the claim. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const canSubmit = title.trim().length > 0 && parseFloat(amount) > 0;

  return (
    <Modal
      open
      onClose={onClose}
      busy={saving}
      title="New expense claim"
      description="Your manager reviews it and you are told when it is approved or rejected."
      footer={<>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="primary" type="submit" form="new-expense-form" loading={saving} disabled={!canSubmit}>{saving ? "Submitting…" : "Submit claim"}</Button>
      </>}
    >
      <form id="new-expense-form" onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <Input
          id="exp-title" label="What is this for?" required data-autofocus
          maxLength={500} value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Petrol to Kottakkal site"
          hint={`${title.length}/500`}
        />
        <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
          <Select id="exp-category" label="Category" required value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
            {CATEGORIES.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </Select>
          <Input
            id="exp-amount" label="Amount" required type="number" inputMode="decimal" min="0.01" step="0.01"
            value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00"
            leading={<span className="text-sm font-medium">₹</span>} className="tabular-nums"
          />
        </div>
        {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700">{error}</p>}
      </form>
    </Modal>
  );
}
