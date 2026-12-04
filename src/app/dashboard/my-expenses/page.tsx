"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { listExpenses, type Expense, type ExpenseStatus } from "@/features/expenses/api/expenses";
import NewExpenseModal from "@/features/expenses/components/NewExpenseModal";

const STATUS_TABS: { key: ExpenseStatus | "all"; label: string }[] = [
  { key: "all",      label: "All" },
  { key: "pending",  label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const STATUS_COLORS: Record<ExpenseStatus, string> = {
  pending:  "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  approved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  rejected: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
};

const CATEGORY_LABELS: Record<string, string> = {
  petrol:        "Petrol / Fuel",
  food:          "Food / Meals",
  maintenance:   "Maintenance",
  accommodation: "Accommodation",
  other:         "Other",
};

function formatAmount(amount: number | string): string {
  return "₹" + Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function MyExpensesPage() {
  const { token, user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab]     = useState<ExpenseStatus | "all">("all");
  const [expenses, setExpenses]       = useState<Expense[]>([]);
  const [total, setTotal]             = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState("");
  const [showModal, setShowModal]     = useState(false);

  // Head-office staff should use /dashboard/expenses, not this page.
  useEffect(() => {
    if (!authLoading && user && isLeadHead(user.role)) {
      router.replace("/dashboard/expenses");
    }
  }, [authLoading, user, router]);

  const fetchExpenses = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const data = await listExpenses(token, {
        status: activeTab === "all" ? undefined : activeTab,
        limit: 50,
      });
      setExpenses(data.items);
      setTotal(data.total);
      setPendingCount(data.pending_count);
    } catch {
      setError("Could not load your expense claims. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [token, activeTab]);

  useEffect(() => {
    void fetchExpenses();
  }, [fetchExpenses]);

  const handleCreated = () => {
    setShowModal(false);
    void fetchExpenses();
  };

  if (authLoading) return null;

  return (
    <div className="min-h-screen bg-[#F3F6F4]">
      {showModal && (
        <NewExpenseModal onClose={() => setShowModal(false)} onCreated={handleCreated} />
      )}

      {/* Page header */}
      <div className="border-b border-[#E0E5E2] bg-white px-4 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-sora,Sora)] text-[18px] font-bold text-[#0E4D3A]">
              My Expenses
            </h1>
            {pendingCount > 0 && (
              <p className="mt-0.5 text-[13px] text-[#6B7280]">
                {pendingCount} claim{pendingCount !== 1 ? "s" : ""} awaiting review
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E7A4F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0E4D3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7A4F]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New claim
          </button>
        </div>

        {/* Status tabs */}
        <div className="mt-4 flex gap-1 overflow-x-auto pb-px" role="tablist">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={[
                "h-9 flex-shrink-0 rounded-lg px-3.5 text-sm font-semibold transition-colors",
                activeTab === tab.key
                  ? "bg-[#0E7A4F] text-white"
                  : "text-[#6B7280] hover:bg-[#F0F0F0]",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="px-4 py-4 sm:px-6">
        {error && (
          <div role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <svg className="h-6 w-6 animate-spin text-[#0E7A4F]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-label="Loading">
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
            </svg>
          </div>
        ) : expenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F5EF]">
              <svg className="h-7 w-7 text-[#0E7A4F]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" />
              </svg>
            </div>
            <p className="text-[15px] font-semibold text-[#1A2B22]">
              {activeTab === "all" ? "No expense claims yet" : `No ${activeTab} claims`}
            </p>
            <p className="mt-1 text-[13px] text-[#6B7280]">
              {activeTab === "all"
                ? "Submit your first claim and your manager will review it."
                : `Switch to "All" to see your other claims.`}
            </p>
            {activeTab === "all" && (
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E7A4F] px-5 text-sm font-semibold text-white hover:bg-[#0E4D3A]"
              >
                Submit a claim
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {expenses.map((exp) => (
              <ExpenseCard key={exp.id} expense={exp} />
            ))}
            {total > expenses.length && (
              <p className="pt-2 text-center text-[13px] text-[#9AA0AC]">
                Showing {expenses.length} of {total} claims
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ExpenseCard({ expense }: { expense: Expense }) {
  return (
    <article className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(16,24,40,0.07)]">
      <div className="p-4">
        {/* Top row: title + status badge */}
        <div className="flex items-start justify-between gap-3">
          <p className="text-[14px] font-semibold leading-snug text-[#1A2B22]">{expense.title}</p>
          <span className={`flex-shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${STATUS_COLORS[expense.status]}`}>
            {expense.status}
          </span>
        </div>

        {/* Meta row */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#6B7280]">
          <span>{CATEGORY_LABELS[expense.category] ?? expense.category}</span>
          <span aria-hidden>·</span>
          <span>{formatDate(expense.created_at)}</span>
        </div>

        {/* Amount — the bold moment on this card */}
        <p className="mt-3 text-[22px] font-bold tabular-nums text-[#0E4D3A]">
          {formatAmount(expense.amount)}
        </p>
      </div>

      {/* Reviewer note for approved/rejected */}
      {expense.status === "rejected" && expense.rejection_reason && (
        <div className="rounded-b-2xl bg-rose-50 px-4 py-3">
          <p className="text-[12px] font-semibold text-rose-700">Rejection note</p>
          <p className="mt-0.5 text-[13px] text-rose-700">{expense.rejection_reason}</p>
          {expense.reviewed_by_name && (
            <p className="mt-1 text-[11px] text-rose-500">— {expense.reviewed_by_name}</p>
          )}
        </div>
      )}

      {expense.status === "approved" && expense.reviewed_by_name && (
        <div className="rounded-b-2xl bg-emerald-50 px-4 py-2.5">
          <p className="text-[12px] text-emerald-700">
            Approved by <span className="font-semibold">{expense.reviewed_by_name}</span>
            {expense.reviewed_at && <> · {formatDate(expense.reviewed_at)}</>}
          </p>
        </div>
      )}
    </article>
  );
}
