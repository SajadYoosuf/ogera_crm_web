"use client";

import { useId, type ReactNode } from "react";
import { cn } from "./cn";
import { UiIcon } from "./icons";

/** ids that tie a control to its hint and error text, so screen readers read them with the field. */
export function useFieldIds(id?: string) {
  const generated = useId();
  const base = id ?? generated;
  return { id: base, hintId: `${base}-hint`, errorId: `${base}-error` };
}

/** Classes shared by Input, Select and Textarea. Errors use a red border and ring, never colour alone: the message sits under the field. */
export const CONTROL_BASE =
  "tap w-full rounded-control border bg-white text-sm text-navy-800 shadow-xs outline-none " +
  "transition-[border-color,box-shadow] duration-150 placeholder:text-navy-500 " +
  "disabled:cursor-not-allowed disabled:bg-navy-50 disabled:text-navy-500 disabled:shadow-none";

export function controlState(invalid: boolean): string {
  return invalid
    ? "border-danger-600 focus:border-danger-600 focus:ring-[3px] focus:ring-danger-600/20"
    : "border-navy-200 hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20";
}

export type FieldProps = {
  label: ReactNode;
  htmlFor: string;
  hintId: string;
  errorId: string;
  hint?: ReactNode;
  /** The message to show when the value is not valid. Say what to do: "Enter a 10-digit phone number". */
  error?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
};

/** Label, control and help text in one place. Used by Input, Select and Textarea; use it directly for custom controls. */
export function Field({ label, htmlFor, hintId, errorId, hint, error, required, className, children }: FieldProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium leading-5 text-navy-700">
        {label}
        {required && <span className="ml-0.5 text-danger-600" aria-hidden="true">*</span>}
      </label>
      {children}
      {error ? (
        <p id={errorId} aria-live="polite" className="flex items-start gap-1.5 text-[13px] leading-5 text-danger-600">
          <UiIcon name="alert" className="mt-0.5 size-3.5" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[13px] leading-5 text-navy-500">{hint}</p>
      ) : null}
    </div>
  );
}
