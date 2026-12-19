"use client";

import { Children, isValidElement, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";
import { CONTROL_BASE, Field, controlState, useFieldIds } from "./Field";
import { SelectMenu, type SelectOption } from "./SelectMenu";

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
        className={cn(CONTROL_BASE, controlState(Boolean(error)), "min-h-11 px-3 sm:min-h-9", Boolean(leading) && (textLeading ? "pl-12" : "pl-10"), Boolean(trailing) && "pr-10", className)}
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

/** Radix cannot use "" as an item value, so an empty option is carried as this token and mapped back. */
const EMPTY_OPTION = "__empty__";

/** Reads <option> children into the custom dropdown's list, so existing markup keeps working. */
function optionsFrom(children: ReactNode): SelectOption[] {
  const out: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child) || child.type !== "option") return;
    const props = child.props as { value?: string | number; children?: ReactNode; disabled?: boolean };
    const raw = props.value !== undefined ? String(props.value) : typeof props.children === "string" ? props.children : "";
    out.push({ value: raw === "" ? EMPTY_OPTION : raw, label: props.children, disabled: props.disabled });
  });
  return out;
}

export type SelectProps = Shared &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className" | "defaultValue"> & {
    className?: string;
    defaultValue?: string | number;
    /** Shown while no option matches the value. */
    placeholder?: string;
  };

/**
 * The app's dropdown: a themed list that opens on the page, not the browser's own popup.
 * Takes the same <option> children and onChange(event) as a native select, so call sites stay the same.
 */
export function Select({ label, hint, error, wrapperClassName, id, className, required, disabled, name, children, value, defaultValue, onChange, placeholder, "aria-label": ariaLabel }: SelectProps) {
  const [inner, setInner] = useState(defaultValue !== undefined ? String(defaultValue) : "");
  const controlled = value !== undefined;
  const current = controlled ? String(value ?? "") : inner;
  const options = optionsFrom(children);

  const pick = (next: string) => {
    const real = next === EMPTY_OPTION ? "" : next;
    if (!controlled) setInner(real);
    onChange?.({ target: { value: real, name }, currentTarget: { value: real, name } } as unknown as ChangeEvent<HTMLSelectElement>);
  };

  return (
    <SelectMenu
      value={current === "" ? EMPTY_OPTION : current}
      onValueChange={pick}
      options={options}
      label={label}
      hint={hint}
      error={error}
      required={required}
      disabled={disabled}
      id={id}
      name={name}
      placeholder={placeholder}
      wrapperClassName={wrapperClassName}
      className={className}
      aria-label={ariaLabel}
    />
  );
}
