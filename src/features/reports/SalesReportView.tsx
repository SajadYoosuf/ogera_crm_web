"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchEmployees, selectEmployees, selectEmployeesStatus } from "@/store/lookupsSlice";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import DateRangePicker from "@/components/DateRangePicker";
import FilterSelect from "@/components/FilterSelect";
import ErrorPopup from "@/components/ErrorPopup";
import ReportFilterBar from "./components/ReportFilterBar";
import { EmptyState, ErrorBanner, Pager, ResultsHeader, RowSkeleton } from "./components/ReportFeedback";
import { useSalesReport } from "./sales/hooks/useSalesReport";
import { useSalesReportPdf } from "./sales/hooks/useSalesReportPdf";
import { defaultRange } from "./query";
import { DEAL_STATUS_LABEL, DEAL_STATUSES, SALES_PAGE_SIZE, toSalesFilters } from "./sales/query";
import SalesSummary, { SalesHero } from "./sales/components/SalesSummary";
import SalesTable from "./sales/components/SalesTable";
import type { DealStatus } from "./sales/types";

export default function SalesReportView() {
  const { token, user } = useAuth();
  const head = isLeadHead(user);
  const dispatch = useAppDispatch();
  const employees = useAppSelector(selectEmployees);
  const employeesStatus = useAppSelector(selectEmployeesStatus);
  const { state, update, data, error, loading, reload, pages } = useSalesReport();

  useEffect(() => {
    if (head && token && employeesStatus === "idle") void dispatch(fetchEmployees(token));
  }, [head, token, employeesStatus, dispatch]);

  const employeeOptions = useMemo(
    () => [{ value: "", label: "All employees" }, ...employees.filter((e) => e.is_active).map((e) => ({ value: String(e.id), label: e.name }))],
    [employees],
  );
  const statusOptions = useMemo(
    () => [{ value: "", label: "All statuses" }, ...DEAL_STATUSES.map((status) => ({ value: status, label: DEAL_STATUS_LABEL[status] }))],
    [],
  );

  const employeeLabel = state.employee != null ? (employees.find((e) => e.id === state.employee)?.name ?? "Selected employee") : "All employees";
  const statusLabel = state.status ? (statusOptions.find((s) => s.value === state.status)?.label ?? state.status) : "All statuses";
  const pdf = useSalesReportPdf({ employee: employeeLabel, status: statusLabel });

  const defaults = defaultRange();
  const filtered = state.employee != null || !!state.status || state.from !== defaults.from || state.to !== defaults.to;
  const total = data?.total ?? 0;
  const rows = data?.items ?? [];
  const firstShown = total === 0 ? 0 : (state.page - 1) * SALES_PAGE_SIZE + 1;
  const lastShown = Math.min(state.page * SALES_PAGE_SIZE, total);

  return (
    <div className="relative flex flex-1 flex-col bg-[#F2F7F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2">
            <Link href="/dashboard/reports" className="hidden text-[13px] font-semibold text-[#8A8F9C] hover:text-[#0E4D3A] sm:inline">Reports</Link>
            <span className="hidden text-[#C2C6CE] sm:inline" aria-hidden="true">/</span>
            <h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Sales Report</h1>
          </nav>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <SalesHero summary={data?.summary ?? null} loading={loading} />

      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] shrink-0 flex-col gap-5 px-4 pb-8 sm:px-7">
        <ReportFilterBar
          filtered={filtered}
          onReset={() => update({ ...defaults, employee: undefined, status: undefined })}
          pdfBusy={pdf.busy}
          pdfDisabled={pdf.busy || loading || !data || total === 0}
          onPdf={() => void pdf.download(toSalesFilters(state))}
        >
        <DateRangePicker
          label="Period"
          from={state.from ?? ""}
          to={state.to ?? ""}
          clearable={false}
          className="w-full lg:w-72"
          onChange={(from, to) => update({ from: from || defaults.from, to: to || defaults.to })}
        />
        {head ? (
          <FilterSelect
            label="Employee"
            value={state.employee != null ? String(state.employee) : ""}
            options={employeeOptions}
            className="w-full lg:w-60"
            onChange={(value) => update({ employee: value ? Number(value) : undefined })}
          />
        ) : null}
        <FilterSelect
          label="Status"
          value={state.status ?? ""}
          options={statusOptions}
          className="w-full lg:w-56"
          onChange={(value) => update({ status: (value || undefined) as DealStatus | undefined })}
        />
        </ReportFilterBar>

        {error ? <ErrorBanner message={error.message} onRetry={error.kind !== "forbidden" && error.retryable ? reload : undefined} /> : null}

        <SalesSummary summary={data?.summary ?? null} loading={loading} />

        <section aria-label="Deals" className="space-y-3">
          <ResultsHeader title="All deals" first={firstShown} last={lastShown} total={data ? total : 0} />
          {loading && !data ? <RowSkeleton /> : null}
          {!error && data && total === 0 ? (
            <EmptyState title="No deals for these filters" hint="Try a wider date range, another employee or another status." onReset={filtered ? () => update({ ...defaults, employee: undefined, status: undefined }) : undefined} />
          ) : null}
          {data && total > 0 ? <SalesTable rows={rows} loading={loading} /> : null}
          <Pager page={state.page} pages={pages} onPage={(page) => update({ page })} />
        </section>
      </div>

      {pdf.error ? <ErrorPopup message={pdf.error} onDismiss={pdf.clearError} /> : null}
    </div>
  );
}
