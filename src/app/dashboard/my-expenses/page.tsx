"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { listExpenses, type Expense, type ExpenseStatus } from "@/features/expenses/api/expenses";
import NewExpenseModal from "@/features/expenses/components/NewExpenseModal";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState, ErrorState, SegmentedControl, Skeleton, StatusPill, type StatusTone } from "@/components/ui";

const STATUS_TABS: { key: ExpenseStatus | "all"; label: string }[] = [
  { key: "all",      label: "All" },
  { key: "pending",  label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const STATUS_TONE: Record<ExpenseStatus, StatusTone> = {
  pending:  "warning",
  approved: "success",
  rejected: "danger",
};

const PLUS_ICON = <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;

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
    if (!authLoading && user && isLeadHead(user)) {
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
    <div className="flex min-h-full flex-col">
      {showModal && <NewExpenseModal onClose={() => setShowModal(false)} onCreated={handleCreated} />}

      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">My expenses</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-navy-500">
            {pendingCount > 0
              ? <><span className="font-medium text-navy-800">{pendingCount}</span> claim{pendingCount !== 1 ? "s" : ""} awaiting review</>
              : "Fuel, food and other costs you paid for work."}
          </p>
          <Button variant="primary" onClick={() => setShowModal(true)} leadingIcon={PLUS_ICON}>New claim</Button>
        </div>

        <SegmentedControl
          label="Filter by status"
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as ExpenseStatus | "all")}
          options={STATUS_TABS.map((tab) => ({ value: tab.key, label: tab.label }))}
          className="sm:w-fit"
        />

        {error ? (
          <ErrorState title="Couldn't load your claims" description={error} onRetry={() => void fetchExpenses()} />
        ) : loading && expenses.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            {Array.from({ length: 3 }, (_, i) => <Card key={i}><Skeleton className="h-4 w-40" /><Skeleton className="mt-3 h-3.5 w-28" /><Skeleton className="mt-4 h-7 w-24" /></Card>)}
          </div>
        ) : expenses.length === 0 ? (
          <Card padded={false}>
            <EmptyState
              title={activeTab === "all" ? "No expense claims yet" : `No ${activeTab} claims`}
              description={activeTab === "all" ? "Submit your first claim and your manager will review it." : "Switch to All to see your other claims."}
              action={activeTab === "all" ? <Button variant="primary" onClick={() => setShowModal(true)} leadingIcon={PLUS_ICON}>Submit a claim</Button> : undefined}
            />
          </Card>
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {expenses.map((exp) => <ExpenseCard key={exp.id} expense={exp} />)}
            </ul>
            {total > expenses.length && (
              <p className="pt-1 text-center text-[13px] text-navy-500">Showing {expenses.length} of {total} claims</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ExpenseCard({ expense }: { expense: Expense }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
      <div className="flex-1 p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 break-words text-[15px] font-medium leading-snug text-navy-900">{expense.title}</p>
          <StatusPill tone={STATUS_TONE[expense.status]} className="shrink-0 capitalize">{expense.status}</StatusPill>
        </div>
        <p className="mt-1.5 text-[13px] text-navy-500">{CATEGORY_LABELS[expense.category] ?? expense.category} · {formatDate(expense.created_at)}</p>
        <p className="mt-3 text-[22px] font-semibold tabular-nums tracking-[-0.02em] text-navy-900">{formatAmount(expense.amount)}</p>
      </div>

      {expense.status === "rejected" && expense.rejection_reason && (
        <div className="border-t border-danger-200 bg-danger-50 px-4 py-3">
          <p className="text-xs font-medium text-danger-700">Rejection note</p>
          <p className="mt-0.5 text-[13px] text-danger-700">{expense.rejection_reason}</p>
          {expense.reviewed_by_name && <p className="mt-1 text-xs text-danger-600">by {expense.reviewed_by_name}</p>}
        </div>
      )}

      {expense.status === "approved" && expense.reviewed_by_name && (
        <div className="border-t border-success-200 bg-success-50 px-4 py-2.5">
          <p className="text-xs text-success-600">
            Approved by <span className="font-medium">{expense.reviewed_by_name}</span>
            {expense.reviewed_at && <> · {formatDate(expense.reviewed_at)}</>}
          </p>
        </div>
      )}
    </li>
  );
}
