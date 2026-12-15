"use client";

/**
 * Expense claims review page (manager and admin).
 *
 * WHAT IT SHOWS:
 *   One table of field-staff expense claims (petrol, food and so on), with three filters:
 *   - status tabs at the top: All / Pending / Approved / Rejected
 *   - an employee dropdown
 *   - a "from" and "to" date range
 *
 * HOW THE DATA FLOWS:
 *   Every filter and page change calls GET /expenses with query parameters.
 *   The server does the filtering and paging, so this page only holds one page of rows.
 *
 * ACTIONS:
 *   - Approve: saves the decision and updates the list. No extra confirmation.
 *   - Reject: opens a modal. A rejection note is required, and the server saves it and
 *     sends the employee a push notification with that note.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError, type Employee } from "@/lib/api/auth";
import { listAllEmployees } from "@/lib/api/employees";
import { isHeadRole } from "@/lib/shared/roles";
import {
  approveExpense,
  listExpenses,
  rejectExpense,
  type Expense,
  type ExpenseCategory,
  type ExpenseStatus,
} from "@/features/expenses/api/expenses";
import NavbarUserSection from "@/components/NavbarUserSection";
import { ExpenseSummaryStrip } from "@/features/expenses/components/ExpenseSummaryStrip";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, DateField, EmptyState, ErrorState, Modal, Pager, SegmentedControl, Select, Skeleton, StatusPill, Table, TableWrap, Td, Textarea, Th, THead, Tr, toast, type StatusTone } from "@/components/ui";

const PAGE_SIZE = 10;

const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  petrol: "Petrol / Fuel",
  food: "Food / Meals",
  maintenance: "Maintenance",
  accommodation: "Accommodation",
  other: "Other",
};

const STATUS_TONE: Record<ExpenseStatus, StatusTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

/** The claim's state, the rejection note and who reviewed it: shared by the table and the phone cards. */
function ClaimStatus({ expense }: { expense: Expense }) {
  return (
    <>
      <StatusPill tone={STATUS_TONE[expense.status]} className="capitalize">{expense.status}</StatusPill>
      {expense.status === "rejected" && expense.rejection_reason && (
        <p className="mt-1 max-w-[260px] truncate text-xs text-danger-600" title={expense.rejection_reason}>Note: {expense.rejection_reason}</p>
      )}
      {expense.status !== "pending" && expense.reviewed_by_name && (
        <p className="mt-0.5 text-xs text-navy-500">by {expense.reviewed_by_name}</p>
      )}
    </>
  );
}

const STATUS_TABS: { value: ExpenseStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

/** Money in Indian rupees, e.g. ₹850.00. The API sends amounts as strings or numbers. */
function formatInr(amount: number | string): string {
  const value = typeof amount === "number" ? amount : Number.parseFloat(amount) || 0;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

/** Short date for a row, shown in IST so it matches the staff's day. */
function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(date);
}

export default function ExpensesPage() {
  const { token, user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  // Route guard: staff employees cannot reach this page.
  useEffect(() => {
    if (!authLoading && user && !isHeadRole(user.role)) {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  // Filters. Each change goes back to page 1.
  const [statusFilter, setStatusFilter] = useState<ExpenseStatus | "all">("all");
  const [employeeId, setEmployeeId] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  // Data for the table.
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Bumped after an approve or reject so the list fetches the new state.
  const [reloadKey, setReloadKey] = useState<number>(0);
  const latestRequest = useRef<number>(0);

  // Approve and reject state.
  const [actingId, setActingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Expense | null>(null);
  const [rejectNote, setRejectNote] = useState<string>("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState<boolean>(false);

  // Fetch one page whenever a filter, the page number or the reload counter changes.
  // A request number guards against an old, slower response overwriting a newer one.
  const load = useCallback(() => {
    if (authLoading) return;
    if (!token) {
      setLoadError("Sign in to see expense claims.");
      setIsLoading(false);
      return;
    }
    const requestId = ++latestRequest.current;
    setIsLoading(true);
    setLoadError(null);
    listExpenses(token, {
      status: statusFilter === "all" ? undefined : statusFilter,
      employee_id: employeeId ? Number(employeeId) : undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    })
      .then((result) => {
        if (requestId !== latestRequest.current) return;
        setExpenses(result.items);
        setTotal(result.total);
      })
      .catch((caught: unknown) => {
        if (requestId !== latestRequest.current) return;
        setExpenses([]);
        setTotal(0);
        setLoadError(caught instanceof ApiError ? caught.message : "Could not load expense claims. Please try again.");
      })
      .finally(() => {
        if (requestId === latestRequest.current) setIsLoading(false);
      });
  }, [token, authLoading, statusFilter, employeeId, dateFrom, dateTo, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadKey]);

  // The employee dropdown is filled once. The team is small, so all employees fit in one list.
  useEffect(() => {
    if (!token) return;
    listAllEmployees(token)
      .then((result) => setEmployees(result.employees))
      .catch(() => setEmployees([]));
  }, [token]);

  /** Approve saves the decision right away. The row is refreshed, and no notification is sent. */
  async function handleApprove(expense: Expense) {
    if (!token) {
      setActionError("Sign in again to approve this claim.");
      return;
    }
    setActingId(expense.id);
    setActionError(null);
    try {
      await approveExpense(token, expense.id);
      toast.success(`Approved ₹${Number(expense.amount).toLocaleString("en-IN")}${expense.employee_name ? ` for ${expense.employee_name}` : ""}.`);
      setReloadKey((key) => key + 1);
    } catch (caught: unknown) {
      setActionError(caught instanceof ApiError ? caught.message : "Could not approve this claim. Please try again.");
    } finally {
      setActingId(null);
    }
  }

  function openReject(expense: Expense) {
    setRejectTarget(expense);
    setRejectNote("");
    setRejectError(null);
  }

  /** Reject needs a note. The server saves it and the employee gets it as a push notification. */
  async function handleConfirmReject() {
    if (!rejectTarget) return;
    const note = rejectNote.trim();
    if (!note) {
      setRejectError("Write a reason so the employee knows what to fix.");
      return;
    }
    if (!token) {
      setRejectError("Sign in again to reject this claim.");
      return;
    }
    setIsRejecting(true);
    setRejectError(null);
    try {
      await rejectExpense(token, rejectTarget.id, note);
      toast.success(`Rejected the claim. ${rejectTarget.employee_name ?? "The employee"} will get your note.`);
      setRejectTarget(null);
      setReloadKey((key) => key + 1);
    } catch (caught: unknown) {
      setRejectError(caught instanceof ApiError ? caught.message : "Could not reject this claim. Please try again.");
    } finally {
      setIsRejecting(false);
    }
  }

  function clearFilters() {
    setStatusFilter("all");
    setEmployeeId("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  const hasFilters = statusFilter !== "all" || employeeId !== "" || dateFrom !== "" || dateTo !== "";

  const actionsFor = (expense: Expense, full = false) => {
    const isActing = actingId === expense.id;
    if (expense.status !== "pending") return <span className="text-[13px] text-navy-500">Reviewed</span>;
    return (
      <div className={full ? "grid grid-cols-2 gap-2 sm:ml-auto sm:max-w-xs" : "flex justify-end gap-2"}>
        <Button variant="primary" size={full ? "md" : "sm"} onClick={() => void handleApprove(expense)} disabled={isActing}>{isActing ? "Saving…" : "Approve"}</Button>
        <Button variant="danger" size={full ? "md" : "sm"} onClick={() => openReject(expense)} disabled={isActing}>Reject</Button>
      </div>
    );
  };

  return (
    <div className="flex min-h-full shrink-0 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Expense claims</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <p className="text-sm text-navy-500">
          Fuel and other expenses submitted by field staff.<span className="max-sm:hidden"> Approve a claim, or reject it with a note the employee will receive.</span>
        </p>

        <ExpenseSummaryStrip
          reloadKey={reloadKey}
          pendingActive={statusFilter === "pending"}
          onShowPending={() => { setStatusFilter(statusFilter === "pending" ? "all" : "pending"); setPage(1); }}
        />

        <Card padded={false} accent aria-label="Expense claims" className="flex min-w-0 flex-col">
          {/* Status on the left, filters on the right: one row on wide screens, wrapping as space runs out. */}
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
            <SegmentedControl
              label="Filter by status"
              value={statusFilter}
              onValueChange={(value) => { setStatusFilter(value as ExpenseStatus | "all"); setPage(1); }}
              options={STATUS_TABS}
              className="sm:w-fit"
            />
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Select aria-label="Employee" value={employeeId} onChange={(event) => { setEmployeeId(event.target.value); setPage(1); }} wrapperClassName="col-span-2 sm:w-56">
                <option value="">All employees</option>
                {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
              </Select>
              <DateField aria-label="From" placeholder="From date" value={dateFrom} max={dateTo || undefined} onChange={(next) => { setDateFrom(next); setPage(1); }} wrapperClassName="min-w-0 sm:w-40" />
              <DateField aria-label="To" placeholder="To date" value={dateTo} min={dateFrom || undefined} onChange={(next) => { setDateTo(next); setPage(1); }} wrapperClassName="min-w-0 sm:w-40" />
              {hasFilters && <Button variant="ghost" onClick={clearFilters} className="col-span-2 sm:col-span-1">Clear filters</Button>}
            </div>
          </div>

          {actionError && <p role="alert" className="border-b border-danger-200 bg-danger-50 px-4 py-2.5 text-sm text-danger-700">{actionError}</p>}

          {loadError && expenses.length === 0 && !isLoading ? (
            <div className="p-4"><ErrorState title="Couldn't load expense claims" description={loadError} onRetry={() => setReloadKey((key) => key + 1)} /></div>
          ) : !isLoading && expenses.length === 0 ? (
            <EmptyState
              title={hasFilters ? "No expense claims match these filters." : "No expense claims yet."}
              description={hasFilters ? "Try another status, employee or date range." : "Claims appear here when field staff submit them from the app."}
              action={hasFilters ? <Button onClick={clearFilters}>Clear filters</Button> : undefined}
            />
          ) : (
            <>
              {/* Phones and tablets: one card per claim with full-width Approve and Reject */}
              <ul className="divide-y divide-navy-100 xl:hidden" aria-busy={isLoading}>
                {isLoading && expenses.length === 0
                  ? Array.from({ length: 3 }, (_, i) => <li key={i} className="space-y-2.5 px-4 py-4"><Skeleton className="h-4 w-36" /><Skeleton className="h-3.5 w-48" /><Skeleton className="h-10 w-full" /></li>)
                  : expenses.map((expense) => (
                    <li key={expense.id} className="space-y-3 px-4 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-medium text-navy-900">{expense.employee_name ?? "Unknown employee"}</p>
                          <p className="truncate text-[13px] text-navy-500" title={expense.title}>{expense.title}</p>
                        </div>
                        <p className="shrink-0 text-[15px] font-semibold tabular-nums text-navy-900">{formatInr(expense.amount)}</p>
                      </div>
                      <p className="text-[13px] text-navy-600">{CATEGORY_LABEL[expense.category] ?? expense.category} · {formatDate(expense.created_at)}</p>
                      <div><ClaimStatus expense={expense} /></div>
                      {expense.status === "pending" && actionsFor(expense, true)}
                    </li>
                  ))}
              </ul>

              {/* 1280px and up: the table. It needs ~920px of content width, which tablets (and 1024px screens with the sidebar) lack. */}
              <TableWrap className="hidden xl:block">
                <Table className="min-w-[760px]" aria-busy={isLoading}>
                  <THead>
                    <tr>
                      <Th>Name</Th>
                      <Th>Category</Th>
                      <Th align="right">Amount</Th>
                      <Th>Submitted</Th>
                      <Th>Status</Th>
                      <Th align="right">Action</Th>
                    </tr>
                  </THead>
                  <tbody>
                    {isLoading && expenses.length === 0
                      ? Array.from({ length: 4 }, (_, i) => <Tr key={i}><Td colSpan={6}><Skeleton className="h-8" /></Td></Tr>)
                      : expenses.map((expense) => (
                        <Tr key={expense.id} className="align-top">
                          <Td>
                            <div className="font-medium text-navy-900">{expense.employee_name ?? "Unknown employee"}</div>
                            <div className="max-w-[240px] truncate text-xs text-navy-500" title={expense.title}>{expense.title}</div>
                          </Td>
                          <Td className="whitespace-nowrap">{CATEGORY_LABEL[expense.category] ?? expense.category}</Td>
                          <Td align="right" className="whitespace-nowrap font-medium tabular-nums text-navy-900">{formatInr(expense.amount)}</Td>
                          <Td className="whitespace-nowrap text-navy-500">{formatDate(expense.created_at)}</Td>
                          <Td><ClaimStatus expense={expense} /></Td>
                          <Td align="right" className="whitespace-nowrap">{actionsFor(expense)}</Td>
                        </Tr>
                      ))}
                  </tbody>
                </Table>
              </TableWrap>
              {loadError && expenses.length > 0 && <p role="alert" className="px-4 py-3 text-center text-sm text-danger-700">{loadError}</p>}
            </>
          )}

          {total > 0 && <Pager page={page} pageSize={PAGE_SIZE} total={total} noun="claims" onPage={setPage} label="Expense claims pagination" />}
        </Card>
      </div>

      {/* Reject: the note is required and is sent to the employee. */}
      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        busy={isRejecting}
        size="sm"
        title="Reject claim"
        description={rejectTarget ? `${rejectTarget.title} · ${formatInr(rejectTarget.amount)} · ${rejectTarget.employee_name ?? "Employee"}` : undefined}
        footer={<>
          <Button onClick={() => setRejectTarget(null)} disabled={isRejecting}>Cancel</Button>
          <Button variant="destructive" onClick={() => void handleConfirmReject()} disabled={isRejecting}>{isRejecting ? "Rejecting…" : "Reject claim"}</Button>
        </>}
      >
        <Textarea
          id="reject-note"
          label="Rejection note"
          required
          data-autofocus
          value={rejectNote}
          onChange={(event) => setRejectNote(event.target.value)}
          maxLength={500}
          rows={4}
          placeholder="For example: bill photo is unreadable, or the claim is over the daily limit."
          hint={`${rejectNote.length}/500. The employee receives this note.`}
          aria-invalid={rejectError ? true : undefined}
        />
        {rejectError && <p role="alert" className="mt-3 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700">{rejectError}</p>}
      </Modal>
    </div>
  );
}
