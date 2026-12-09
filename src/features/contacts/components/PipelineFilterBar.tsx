"use client";

import DateRangePicker from "@/components/DateRangePicker";
import { Button, Input, SelectMenu, UiIcon } from "@/components/ui";

export type FilterOption = { value: string; label: string };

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

const ALL = "__all__";

/** A dropdown filter: "All" clears it, the label shows as the placeholder until something is picked. */
function Pick({ label, value, onChange, options, className }: { label: string; value: string; onChange: (value: string) => void; options: FilterOption[]; className?: string }) {
  return (
    <SelectMenu
      aria-label={label}
      placeholder={label}
      value={value || undefined}
      onValueChange={(next) => onChange(next === ALL ? "" : next)}
      options={[{ value: ALL, label: `All ${label.toLowerCase()}s`.replace("branchs", "branches") }, ...options]}
      wrapperClassName={className}
    />
  );
}

/** Search, created-date range and source / branch / employee pickers for the deals board. Phones stack them; wider screens wrap them in one row. */
export default function PipelineFilterBar({ values, onChange, onClear, sourceOptions, branchOptions, employeeOptions, canAssign }: Props) {
  const hasActive = Object.values(values).some(Boolean);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <Input
        aria-label="Search contacts"
        type="search"
        value={values.search}
        onChange={(event) => onChange({ search: event.target.value })}
        placeholder="Search name or phone…"
        autoComplete="off"
        enterKeyHint="search"
        leading={<UiIcon name="search" className="size-4" />}
        wrapperClassName="w-full sm:w-60"
      />
      <DateRangePicker label="Created between" bare from={values.from} to={values.to} onChange={(from, to) => onChange({ from, to })} emptyLabel="Any date" className="w-full sm:w-auto" />
      <div className="grid grid-cols-2 gap-2 sm:contents">
        <Pick label="Lead source" value={values.source} onChange={(value) => onChange({ source: value })} options={sourceOptions} className="min-w-0 sm:w-44" />
        <Pick label="Branch" value={values.branch} onChange={(value) => onChange({ branch: value })} options={branchOptions} className="min-w-0 sm:w-40" />
        {canAssign && <Pick label="Employee" value={values.assignedTo} onChange={(value) => onChange({ assignedTo: value })} options={employeeOptions} className="col-span-2 min-w-0 sm:col-span-1 sm:w-44" />}
      </div>
      {hasActive && <Button variant="ghost" onClick={onClear}>Clear all</Button>}
    </div>
  );
}
