"use client";

import DateRangePicker from "@/components/DateRangePicker";
import FilterSelect, { type FilterOption } from "@/components/FilterSelect";

export type PipelineFilterValues = {
  search: string;
  source: string;
  assignedTo: string;
  branch: string;
  from: string;
  to: string;
};

export const NO_PIPELINE_FILTERS: PipelineFilterValues = { search: "", source: "", assignedTo: "", branch: "", from: "", to: "" };

interface Props {
  values: PipelineFilterValues;
  onChange: (patch: Partial<PipelineFilterValues>) => void;
  onClear: () => void;
  sourceOptions: FilterOption[];
  branchOptions: FilterOption[];
  employeeOptions: FilterOption[];
  /** Employee filter is for admins and managers only, like on the contacts list. */
  canAssign: boolean;
}

/**
 * Search (name or phone), created-date range, and lead source / branch / employee pickers for the pipeline board.
 * Phones: search and date take a full row, the pickers share two columns. From sm up they sit in one wrapping row.
 */
export default function PipelineFilterBar({ values, onChange, onClear, sourceOptions, branchOptions, employeeOptions, canAssign }: Props) {
  const hasActive = Object.values(values).some(Boolean);

  return (
    <div className="flex shrink-0 flex-col gap-2 border-b border-gray-100 bg-white px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-6">
      <div className="relative w-full sm:w-[260px]">
        <label className="sr-only" htmlFor="pipeline-search">Search contacts</label>
        <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8F9C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.75" cy="10.75" r="6.25" /><path d="m16 16 4.25 4.25" /></svg>
        <input
          id="pipeline-search"
          type="search"
          value={values.search}
          onChange={(event) => onChange({ search: event.target.value })}
          placeholder="Search name or phone…"
          autoComplete="off"
          enterKeyHint="search"
          className={`h-11 w-full rounded-[8px] border border-[#E1E1E6] bg-white pl-9 text-base text-[#1A1C21] outline-none focus:outline-2 focus:outline-[#7EE2A8] sm:h-[38px] sm:text-sm ${values.search ? "pr-9" : "pr-3"}`}
        />
        {values.search && (
          <button type="button" onClick={() => onChange({ search: "" })} aria-label="Clear search" className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-[#8A8F9C] hover:text-[#1A1C21]">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:contents">
        <DateRangePicker
          plain
          label="Created between"
          from={values.from}
          to={values.to}
          onChange={(from, to) => onChange({ from, to })}
          emptyLabel="Any date"
          className="col-span-2 sm:w-[280px]"
        />

        <FilterSelect plain clearable label="Lead source" value={values.source} onChange={(value) => onChange({ source: value })} options={sourceOptions} className="min-w-0 sm:w-[190px]" />
        <FilterSelect plain clearable label="Branch" value={values.branch} onChange={(value) => onChange({ branch: value })} options={branchOptions} className="min-w-0 sm:w-[170px]" />
        {canAssign && (
          <FilterSelect plain clearable label="Employee" value={values.assignedTo} onChange={(value) => onChange({ assignedTo: value })} options={employeeOptions} className="col-span-2 min-w-0 sm:col-span-1 sm:w-[190px]" />
        )}

        {hasActive && (
          <button type="button" onClick={onClear} className="col-span-2 h-11 text-sm font-medium text-[#6B7080] transition-colors hover:text-[#1A1C21] sm:col-span-1 sm:h-auto sm:px-2">
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}
