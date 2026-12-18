"use client";

/**
 * /dashboard/my-expenses — a field person's own claims, read like a statement: what is still waiting, what was
 * decided, and month by month what they claimed. A rejected claim can be sent again with its details filled in.
 */

import { BedDouble, Fuel, Plus, Receipt, ReceiptText, Utensils, Wrench, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState, ErrorState, Pager, SegmentedControl, Skeleton, StatusPill, buttonClass, cn, type StatusTone } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { parseApiDate } from "@/lib/date-time";
import { isLeadHead } from "@/lib/shared/roles";
import { listExpenses, type Expense, type ExpenseCategory, type ExpenseListResponse, type ExpenseStatus } from "./api/expenses";
import { MyExpenseSummary } from "./components/MyExpenseSummary";
import NewExpenseModal, { type ExpenseDraft } from "./components/NewExpenseModal";

const PAGE_SIZE = 20;

const CATEGORY: Record<ExpenseCategory, { label: string; icon: LucideIcon }> = {
  petrol: { label: "Petrol / Fuel", icon: Fuel },
  food: { label: "Food / Meals", icon: Utensils },
  maintenance: { label: "Maintenance", icon: Wrench },
  accommodation: { label: "Accommodation", icon: BedDouble },
  other: { label: "Other", icon: Receipt },
};

const STATUS: Record<ExpenseStatus, { label: string; tone: StatusTone }> = {
  pending: { label: "Waiting", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

type Tab = ExpenseStatus | "all";
const TABS: { value: Tab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const rupees = (amount: number | string) =>
  `₹${(Number(amount) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const format = (value: string | null, options: Intl.DateTimeFormatOptions) => {
  const at = parseApiDate(value);
  return at ? at.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...options }) : "—";
};

/** Claims arrive newest first, so each month is one unbroken run. */
function byMonth(claims: Expense[]) {
  const months: { month: string; claims: Expense[] }[] = [];
  for (const claim of claims) {
    const month = format(claim.created_at, { month: "long", year: "numeric" });
    if (months.at(-1)?.month === month) months.at(-1)!.claims.push(claim);
    else months.push({ month, claims: [claim] });
  }
  return months;
}

function Claim({ claim, onResend }: { claim: Expense; onResend: (claim: Expense) => void }) {
  const category = CATEGORY[claim.category] ?? CATEGORY.other;
  const Icon = category.icon;
  const status = STATUS[claim.status];
  const reviewed = claim.status === "pending" || !claim.reviewed_by_name
    ? null
    : `${status.label} by ${claim.reviewed_by_name}${claim.reviewed_at ? ` on ${format(claim.reviewed_at, { day: "numeric", month: "short" })}` : ""}`;

  return (
    <li className="px-4 py-3.5 sm:px-5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-brand-50 text-brand-700 ring-1 ring-brand-100">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-[15px] font-medium leading-snug text-navy-900">{claim.title}</p>
          <p className="mt-0.5 text-[13px] text-navy-500">{category.label}, {format(claim.created_at, { day: "numeric", month: "short" })}</p>
          {reviewed && <p className="text-[13px] text-navy-500">{reviewed}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <p className={cn("text-[15px] font-semibold tabular-nums", claim.status === "rejected" ? "text-navy-400 line-through" : "text-navy-900")}>{rupees(claim.amount)}</p>
          <StatusPill tone={status.tone} size="sm">{status.label}</StatusPill>
        </div>
      </div>

      {claim.status === "rejected" && (
        <div className="mt-2.5 flex flex-col gap-2 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 sm:ml-[3.25rem] sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 break-words text-[13px] text-danger-700">{claim.rejection_reason || "No reason was given."}</p>
          <Button size="sm" className="tap shrink-0 self-start sm:self-auto" onClick={() => onResend(claim)}>Send again</Button>
        </div>
      )}

      {claim.bill_photo_url && /^https?:\/\//i.test(claim.bill_photo_url) && (
        <a href={claim.bill_photo_url} target="_blank" rel="noopener noreferrer" className={cn(buttonClass("ghost", "sm"), "tap mt-1 sm:ml-[2.6rem]")}>
          <ReceiptText aria-hidden="true" className="size-4" /> View bill
        </a>
      )}
    </li>
  );
}

export default function MyExpensesView() {
  const { token, user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const head = Boolean(user && isLeadHead(user));

  const [tab, setTab] = useState<Tab>("all");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ExpenseListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  /** Null while the form is closed; a draft (possibly empty) while it is open. */
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);

  // Heads review everyone's claims on their own page.
  useEffect(() => {
    if (!authLoading && head) router.replace("/dashboard/expenses");
  }, [authLoading, head, router]);

  useEffect(() => {
    if (!token || head) return;
    let cancelled = false;
    listExpenses(token, { status: tab === "all" ? undefined : tab, skip: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE })
      .then((data) => { if (!cancelled) { setResult(data); setError(null); } })
      .catch((caught) => {
        if (!cancelled) { setResult(null); setError(caught instanceof ApiError ? caught.message : "Could not load your claims."); }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, head, tab, page, reloadKey]);

  if (authLoading || head) return null;

  const show = (next: Tab) => { if (next !== tab) { setTab(next); setPage(1); setResult(null); setLoading(true); } };
  const reload = () => { setLoading(true); setReloadKey((key) => key + 1); };
  const claims = result?.items ?? [];
  const blank = () => setDraft({});

  return (
    <div className="flex min-h-full shrink-0 flex-col">
      {draft && <NewExpenseModal initial={draft} onClose={() => setDraft(null)} onCreated={() => { setDraft(null); setPage(1); reload(); }} />}

      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">My expenses</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <MyExpenseSummary reloadKey={reloadKey} pendingActive={tab === "pending"} onShowPending={() => show(tab === "pending" ? "all" : "pending")} />

        <Card padded={false} accent aria-label="My claims" className="flex min-w-0 flex-col">
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <SegmentedControl label="Filter by status" value={tab} onValueChange={(value) => show(value as Tab)} options={TABS} className="sm:w-fit" />
            <Button variant="primary" onClick={blank} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>New claim</Button>
          </div>

          {error ? (
            <div className="p-4"><ErrorState title="Couldn't load your claims" description={error} onRetry={reload} /></div>
          ) : loading && !result ? (
            <div aria-busy="true" aria-label="Loading your claims" className="divide-y divide-navy-100">
              {Array.from({ length: 4 }, (_, i) => <div key={i} className="px-5 py-4"><Skeleton className="h-4 w-40" /><Skeleton className="mt-2 h-3.5 w-28" /></div>)}
            </div>
          ) : claims.length === 0 ? (
            <EmptyState
              title={tab === "all" ? "No expense claims yet" : `No ${STATUS[tab].label.toLowerCase()} claims`}
              description={tab === "all" ? "Claim fuel, food and other costs you paid for work. Your manager reviews each one." : "Your other claims are under All."}
              action={tab === "all" ? <Button onClick={blank}>Submit a claim</Button> : <Button onClick={() => show("all")}>Show all</Button>}
            />
          ) : (
            byMonth(claims).map(({ month, claims: inMonth }) => (
              <section key={month} aria-label={month}>
                <h2 className="border-b border-navy-100 bg-navy-50/60 px-4 py-2 text-[13px] font-semibold text-navy-700 sm:px-5">{month}</h2>
                <ul className="divide-y divide-navy-100 border-b border-navy-100 last:border-b-0">
                  {inMonth.map((claim) => (
                    <Claim key={claim.id} claim={claim} onResend={(old) => setDraft({ title: old.title, category: old.category, amount: String(old.amount) })} />
                  ))}
                </ul>
              </section>
            ))
          )}

          {result && result.total > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={result.total} noun="claims" onPage={(next) => { setPage(next); setLoading(true); }} label="My claims pagination" />}
        </Card>
      </div>
    </div>
  );
}
