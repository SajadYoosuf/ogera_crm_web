"use client";

import { Checkbox as C, Switch as S, Tabs as TB } from "radix-ui";
import { useId, type ReactNode } from "react";
import { cn } from "./cn";
import { UiIcon } from "./icons";

/* ---------- Tabs ---------- */

export type TabItem = { value: string; label: ReactNode; count?: number; content: ReactNode };

/** Switches panels on one page. Arrow keys move between tabs. Use for views of the same record, not for navigation between pages. */
export function Tabs({ items, value, onValueChange, defaultValue, className }: { items: TabItem[]; value?: string; onValueChange?: (value: string) => void; defaultValue?: string; className?: string }) {
  return (
    <TB.Root value={value} onValueChange={onValueChange} defaultValue={defaultValue ?? items[0]?.value} className={className}>
      <TB.List className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-navy-200)]">
        {items.map((item) => (
          <TB.Trigger
            key={item.value}
            value={item.value}
            className="relative flex min-h-11 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium text-navy-500 outline-none transition-colors hover:text-navy-800 focus-visible:rounded-t-md focus-visible:ring-[3px] focus-visible:ring-brand-600/35 data-[state=active]:border-brand-600 data-[state=active]:text-navy-900 sm:min-h-10"
          >
            {item.label}
            {item.count !== undefined && <span className="rounded-full bg-navy-100 px-1.5 text-xs tabular-nums text-navy-600">{item.count}</span>}
          </TB.Trigger>
        ))}
      </TB.List>
      {items.map((item) => (
        <TB.Content key={item.value} value={item.value} className="pt-5 outline-none">
          {item.content}
        </TB.Content>
      ))}
    </TB.Root>
  );
}

/* ---------- Checkbox ---------- */

export function Checkbox({ label, description, checked, onCheckedChange, disabled, id, className }: { label: ReactNode; description?: ReactNode; checked: boolean | "indeterminate"; onCheckedChange: (checked: boolean) => void; disabled?: boolean; id?: string; className?: string }) {
  const generated = useId();
  const cid = id ?? generated;
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <C.Root
        id={cid}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => onCheckedChange(next === true)}
        className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border border-navy-300 bg-white shadow-xs outline-none transition-colors hover:border-navy-400 focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:cursor-not-allowed disabled:bg-navy-50 data-[state=checked]:border-brand-700 data-[state=checked]:bg-brand-600 data-[state=indeterminate]:border-brand-700 data-[state=indeterminate]:bg-brand-600"
      >
        <C.Indicator className="text-white">
          {checked === "indeterminate" ? <span className="block h-0.5 w-2 rounded bg-white" /> : <UiIcon name="check" className="size-3.5" />}
        </C.Indicator>
      </C.Root>
      <label htmlFor={cid} className={cn("min-w-0 cursor-pointer text-sm leading-5 text-navy-800", disabled && "cursor-not-allowed text-navy-500")}>
        {label}
        {description && <span className="block text-[13px] text-navy-500">{description}</span>}
      </label>
    </div>
  );
}

/* ---------- Switch ---------- */

/** For a setting that takes effect at once ("Email me about new leads"). Use a Checkbox when a Save button applies the change. */
export function Switch({ label, description, checked, onCheckedChange, disabled, id, className }: { label: ReactNode; description?: ReactNode; checked: boolean; onCheckedChange: (checked: boolean) => void; disabled?: boolean; id?: string; className?: string }) {
  const generated = useId();
  const sid = id ?? generated;
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <label htmlFor={sid} className={cn("min-w-0 cursor-pointer text-sm leading-5 text-navy-800", disabled && "cursor-not-allowed text-navy-500")}>
        {label}
        {description && <span className="block text-[13px] text-navy-500">{description}</span>}
      </label>
      <S.Root id={sid} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} className="relative mt-0.5 h-6 w-10 shrink-0 rounded-full bg-navy-300 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-brand-600/35 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-brand-600">
        <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[18px]" />
      </S.Root>
    </div>
  );
}
