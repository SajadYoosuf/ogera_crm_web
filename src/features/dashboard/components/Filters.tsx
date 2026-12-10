"use client";

import DateRangePicker from "@/components/DateRangePicker";
import { shiftDate } from "@/components/DatePicker";
import { Button, SegmentedControl, SelectMenu, Tooltip, UiIcon } from "@/components/ui";
import type { DashboardPeriodKey, DashboardSummary } from "../api/dashboard";
import { shortDay } from "../format";

const UPDATED = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

export type FiltersProps = {
  head: boolean;
  data: DashboardSummary | null | undefined;
  isLoading: boolean;
  today: string;
  period: DashboardPeriodKey;
  onPeriod: (period: DashboardPeriodKey) => void;
  range: { from: string; to: string };
  onRange: (range: { from: string; to: string }) => void;
  employee: number | null;
  onEmployee: (employee: number | null) => void;
  onRefresh: () => void;
  /** When the numbers on screen were loaded. */
  updatedAt?: Date | null;
};

/**
 * The dashboard's filter bar. Dates on the left as a segmented control (every choice visible, one tap),
 * with the exact range written beside it; on the right the employee picker (admin and manager) and Refresh.
 * On a phone the two groups stack and the picker takes the full row.
 */
export default function Filters({ head, data, isLoading, today, period, onPeriod, range, onRange, employee, onEmployee, onRefresh, updatedAt }: FiltersProps) {
  return (
        <div role="group" aria-label="Filters" className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <SegmentedControl
              label="Dates"
              value={period}
              onValueChange={(value) => onPeriod(value as DashboardPeriodKey)}
              options={[{ value: "today", label: "Today" }, { value: "7d", label: "7 days" }, { value: "30d", label: "30 days" }, { value: "custom", label: "Custom" }]}
            />
            {period === "custom" && (
              <DateRangePicker
                label="Range" from={range.from} to={range.to} onChange={(from, to) => onRange({ from, to })}
                className="w-full sm:w-72" clearable={false} defaultOpen={!range.from} emptyLabel="Choose dates"
                presets={[
                  { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
                  { label: "Last 90 days", from: shiftDate(today, -89), to: today },
                ]}
              />
            )}
            {data && period !== "custom" && (
              <p className="text-[13px] tabular-nums text-navy-500">
                {data.period.date_from === data.period.date_to ? shortDay(data.period.date_from) : `${shortDay(data.period.date_from)} – ${shortDay(data.period.date_to)}`}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {head && (
              <SelectMenu
                aria-label="Employee"
                wrapperClassName="min-w-0 flex-1 lg:w-60 lg:flex-none"
                value={employee === null ? "all" : String(employee)}
                onValueChange={(value) => onEmployee(value === "all" ? null : Number(value))}
                options={[{ value: "all", label: "All employees" }, ...(data?.employees ?? []).map((e) => ({ value: String(e.id), label: e.name }))]}
              />
            )}
            {updatedAt && (
              <span className="hidden whitespace-nowrap text-[13px] tabular-nums text-navy-500 sm:inline" title={updatedAt.toLocaleString("en-IN")}>
                Updated {UPDATED.format(updatedAt).toLowerCase()}
              </span>
            )}
            {/* The circular arrow is the universal refresh sign, so no word is needed; the tooltip, the name for screen readers and the "Updated" time beside it say what it does. */}
            <Tooltip label="Refresh the numbers" side="bottom">
              <Button onClick={onRefresh} loading={isLoading} aria-label="Refresh the numbers" leadingIcon={<UiIcon name="refresh" />} className="px-0! size-11 sm:size-9" />
            </Tooltip>
          </div>
        </div>
  );
}
