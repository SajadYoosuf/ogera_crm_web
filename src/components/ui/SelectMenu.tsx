"use client";

import { Select as R } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "./cn";
import { CONTROL_BASE, Field, controlState, useFieldIds } from "./Field";
import { UiIcon } from "./icons";

export type SelectOption = { value: string; label: ReactNode; description?: ReactNode; disabled?: boolean };

/** Items may not use "" as a value; use `placeholder` for the empty state and `clearable` to offer a reset in the parent. */
export type SelectMenuProps = {
  value?: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  wrapperClassName?: string;
  className?: string;
  "aria-label"?: string;
};

/**
 * A styled dropdown for lists that need rich rows (descriptions, avatars, status) or type-ahead.
 * Prefer the native `Select` for plain short lists on phones. Keyboard: arrows, Home/End, type to jump.
 */
export function SelectMenu({ value, onValueChange, options, placeholder = "Select", label, hint, error, required, disabled, id, name, wrapperClassName, className, ...rest }: SelectMenuProps) {
  const ids = useFieldIds(id);
  const control = (
    <R.Root value={value ?? ""} onValueChange={onValueChange} disabled={disabled} name={name} required={required}>
      <R.Trigger
        id={ids.id}
        aria-label={rest["aria-label"]}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? ids.errorId : hint ? ids.hintId : undefined}
        className={cn(CONTROL_BASE, controlState(Boolean(error)), "flex min-h-11 items-center justify-between gap-2 px-3 text-left sm:min-h-9 data-[placeholder]:text-navy-500", className)}
      >
        <span className="min-w-0 truncate"><R.Value placeholder={placeholder} /></span>
        <R.Icon asChild><UiIcon name="chevron" className="text-navy-500" /></R.Icon>
      </R.Trigger>
      <R.Portal>
        <R.Content position="popper" sideOffset={6} collisionPadding={12} className="z-[1150] max-h-[min(20rem,var(--radix-select-content-available-height))] w-max min-w-[max(10rem,var(--radix-select-trigger-width))] max-w-[min(22rem,calc(100vw-24px))] overflow-hidden rounded-card border border-navy-200 bg-white shadow-lg motion-safe:animate-fade-in">
          <R.Viewport className="p-1">
            {options.map((option) => (
              <R.Item key={option.value} value={option.value} disabled={option.disabled} className="tap relative flex min-h-10 cursor-pointer select-none items-center gap-2 rounded-md py-2 pl-8 pr-3 text-sm text-navy-800 outline-none data-[disabled]:cursor-not-allowed data-[disabled]:text-navy-400 data-[highlighted]:bg-brand-50 data-[state=checked]:font-medium">
                <R.ItemIndicator className="absolute left-2.5"><UiIcon name="check" className="text-brand-600" /></R.ItemIndicator>
                <div className="min-w-0">
                  <R.ItemText>{option.label}</R.ItemText>
                  {option.description && <p className="truncate text-[13px] font-normal text-navy-500">{option.description}</p>}
                </div>
              </R.Item>
            ))}
          </R.Viewport>
        </R.Content>
      </R.Portal>
    </R.Root>
  );
  if (!label) return <div className={wrapperClassName}>{control}</div>;
  return (
    <Field label={label} htmlFor={ids.id} hintId={ids.hintId} errorId={ids.errorId} hint={hint} error={error} required={required} className={wrapperClassName}>
      {control}
    </Field>
  );
}
