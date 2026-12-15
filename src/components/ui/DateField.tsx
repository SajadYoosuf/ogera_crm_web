"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Popover as P } from "radix-ui";
import { Button } from "./Button";
import { Calendar, formatDateKey, todayIst } from "./Calendar";
import { cn } from "./cn";
import { CONTROL_BASE, Field, controlState, useFieldIds } from "./Field";
import { Modal } from "./Modal";

// Phones, and any touch screen (tablets too): the calendar opens in a sheet with 44px days, not a small popover.
const SHEET = "(max-width: 639px), (pointer: coarse)";
const canMatch = () => typeof window !== "undefined" && typeof window.matchMedia === "function";
function subscribe(callback: () => void) {
  if (!canMatch()) return () => {};
  const query = window.matchMedia(SHEET);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
/** True on phones and touch screens, where the calendar opens in a sheet with 44px days instead of a popover. */
function useIsPhone() {
  return useSyncExternalStore(subscribe, () => canMatch() && window.matchMedia(SHEET).matches, () => false);
}

const CalendarIcon = () => (
  <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M8 3v4M16 3v4M3.5 10h17" />
  </svg>
);

export type DateFieldProps = {
  /** `YYYY-MM-DD`, or "" for no date. */
  value: string;
  onChange: (value: string) => void;
  label?: ReactNode;
  /** Names the field when there is no visible label. */
  "aria-label"?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  /** Show a clear (×) button. Defaults to true unless the field is required. */
  clearable?: boolean;
  /** Show the weekday in the field: "Thu, 10 Dec 2026". */
  withWeekday?: boolean;
  id?: string;
  wrapperClassName?: string;
  className?: string;
};

/**
 * The app's date input. Looks like the other fields; opens a calendar in a popover (a bottom sheet on phones)
 * with Today and Clear. Replaces <input type="date">, whose browser calendar does not match the theme.
 */
export function DateField({ value, onChange, label, hint, error, required, disabled, min, max, placeholder = "Pick a date", clearable, withWeekday = false, id, wrapperClassName, className, ...rest }: DateFieldProps) {
  const ids = useFieldIds(id);
  const isPhone = useIsPhone();
  const [open, setOpen] = useState(false);
  const today = todayIst();
  const canClear = (clearable ?? !required) && !!value && !disabled;
  const todayAllowed = !(min && today < min) && !(max && today > max);
  // The visible label alone ("From") would hide the picked date from screen readers, so the name carries both.
  const accessibleName = rest["aria-label"] ?? (typeof label === "string" ? label : undefined);

  function pick(key: string) {
    onChange(key);
    setOpen(false);
  }

  const trigger = (
    <button
      type="button"
      id={ids.id}
      disabled={disabled}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-describedby={error ? ids.errorId : hint ? ids.hintId : undefined}
      aria-label={accessibleName ? `${accessibleName}: ${value ? formatDateKey(value, true) : placeholder}` : undefined}
      onClick={() => isPhone && setOpen(true)}
      className={cn(CONTROL_BASE, controlState(Boolean(error)), "flex min-h-11 items-center gap-2 px-3 text-left sm:min-h-9", canClear && "pr-10",
        open && !error && "border-brand-600 ring-[3px] ring-brand-600/20", className)}
    >
      <span className={cn("text-navy-500", value && "text-brand-700")}><CalendarIcon /></span>
      <span className={cn("min-w-0 flex-1 truncate tabular-nums", value ? "font-medium text-navy-900" : "text-navy-500")}>
        {value ? formatDateKey(value, withWeekday) : placeholder}
      </span>
    </button>
  );

  const footer = (
    <div className="flex items-center justify-between gap-2">
      <Button size="sm" variant="ghost" onClick={() => pick("")} disabled={!value || required}>Clear</Button>
      <Button size="sm" onClick={() => pick(today)} disabled={!todayAllowed}>Today</Button>
    </div>
  );

  const calendarLabel = typeof label === "string" ? label : accessibleName ?? "Choose a date";

  const control = (
    <div className="relative">
      {isPhone ? (
        <>
          {trigger}
          <Modal open={open} onClose={() => setOpen(false)} size="sm" title={calendarLabel} footer={footer}>
            <Calendar value={value} onSelect={pick} min={min} max={max} size="lg" label={calendarLabel} autoFocus />
          </Modal>
        </>
      ) : (
        <P.Root open={open} onOpenChange={setOpen}>
          <P.Trigger asChild>{trigger}</P.Trigger>
          <P.Portal>
            <P.Content align="start" sideOffset={6} collisionPadding={12}
              onOpenAutoFocus={(event) => event.preventDefault() /* the calendar focuses its day itself */}
              aria-label={calendarLabel}
              className="z-[1150] w-[19rem] rounded-card border border-navy-200 bg-white p-3 shadow-lg outline-none motion-safe:animate-fade-in">
              <Calendar value={value} onSelect={pick} min={min} max={max} label={calendarLabel} autoFocus />
              <div className="mt-3 border-t border-navy-100 pt-3">{footer}</div>
            </P.Content>
          </P.Portal>
        </P.Root>
      )}
      {canClear && (
        <button type="button" onClick={() => onChange("")} aria-label={`Clear ${calendarLabel.toLowerCase()}`}
          className="tap-square absolute inset-y-0 right-0 my-auto mr-1 grid size-9 place-items-center rounded-control text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:size-7">
          <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      )}
    </div>
  );

  if (!label) return <div className={wrapperClassName}>{control}</div>;
  return (
    <Field label={label} htmlFor={ids.id} hintId={ids.hintId} errorId={ids.errorId} hint={hint} error={error} required={required} className={wrapperClassName}>
      {control}
    </Field>
  );
}
