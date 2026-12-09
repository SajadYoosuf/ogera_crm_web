"use client";

import type { InputHTMLAttributes, ReactNode, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "./cn";
import { CONTROL_BASE, Field, controlState, useFieldIds } from "./Field";

type Shared = {
  /** Visible label. Omit only when the control is labelled another way (aria-label). */
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
};

function describedBy(error: unknown, hint: unknown, ids: { hintId: string; errorId: string }) {
  if (error) return ids.errorId;
  if (hint) return ids.hintId;
  return undefined;
}

export type InputProps = Shared &
  Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
    className?: string;
    /** An icon or short text inside the left edge, e.g. a search icon or "₹". */
    leading?: ReactNode;
    trailing?: ReactNode;
    ref?: Ref<HTMLInputElement>;
  };

export function Input({ label, hint, error, wrapperClassName, leading, trailing, id, className, required, ref, ...rest }: InputProps) {
  const ids = useFieldIds(id);
  // Short text such as "+91" needs more room than an icon does.
  const textLeading = typeof leading === "string";
  const control = (
    <div className="relative">
      {leading && <span className={cn("pointer-events-none absolute inset-y-0 left-0 flex items-center justify-center text-navy-500", textLeading ? "w-12 text-sm font-medium" : "w-10")}>{leading}</span>}
      <input
        ref={ref}
        id={ids.id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(error, hint, ids)}
        {...rest}
        className={cn(CONTROL_BASE, controlState(Boolean(error)), "min-h-11 px-3 sm:min-h-10", Boolean(leading) && (textLeading ? "pl-12" : "pl-10"), Boolean(trailing) && "pr-10", className)}
      />
      {trailing && <span className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-navy-500">{trailing}</span>}
    </div>
  );
  if (!label) return <div className={wrapperClassName}>{control}</div>;
  return (
    <Field label={label} htmlFor={ids.id} hintId={ids.hintId} errorId={ids.errorId} hint={hint} error={error} required={required} className={wrapperClassName}>
      {control}
    </Field>
  );
}

export type TextareaProps = Shared &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & { className?: string; ref?: Ref<HTMLTextAreaElement> };

export function Textarea({ label, hint, error, wrapperClassName, id, className, required, rows = 4, ref, ...rest }: TextareaProps) {
  const ids = useFieldIds(id);
  const control = (
    <textarea
      ref={ref}
      id={ids.id}
      rows={rows}
      required={required}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(error, hint, ids)}
      {...rest}
      className={cn(CONTROL_BASE, controlState(Boolean(error)), "min-h-24 resize-y px-3 py-2.5 leading-5", className)}
    />
  );
  if (!label) return <div className={wrapperClassName}>{control}</div>;
  return (
    <Field label={label} htmlFor={ids.id} hintId={ids.hintId} errorId={ids.errorId} hint={hint} error={error} required={required} className={wrapperClassName}>
      {control}
    </Field>
  );
}

export type SelectProps = Shared &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> & { className?: string; ref?: Ref<HTMLSelectElement> };

/** A native select (best on phones and for screen readers). The chevron and base look come from globals.css. */
export function Select({ label, hint, error, wrapperClassName, id, className, required, children, ref, ...rest }: SelectProps) {
  const ids = useFieldIds(id);
  const control = (
    <select
      ref={ref}
      id={ids.id}
      required={required}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(error, hint, ids)}
      {...rest}
      className={cn(CONTROL_BASE, controlState(Boolean(error)), "min-h-11 sm:min-h-10", className)}
    >
      {children}
    </select>
  );
  if (!label) return <div className={wrapperClassName}>{control}</div>;
  return (
    <Field label={label} htmlFor={ids.id} hintId={ids.hintId} errorId={ids.errorId} hint={hint} error={error} required={required} className={wrapperClassName}>
      {control}
    </Field>
  );
}
