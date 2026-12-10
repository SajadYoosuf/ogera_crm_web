"use client";

import { SelectMenu } from "@/components/ui";

export type SelectOption = { value: string; label: string };

// The shared dropdown cannot hold an empty-string item, so "no choice" travels as this token.
const NONE = "__none__";

/** Form-field dropdown: label above, themed list, keyboard and type-ahead. A thin wrapper over the shared SelectMenu so every form looks the same. */
export default function SelectField({ label, value, onChange, options, placeholder = "Select" }: {
  label: string; value: string; onChange: (value: string) => void; options: SelectOption[]; placeholder?: string;
}) {
  const mapped = options.map((option) => ({ value: option.value === "" ? NONE : option.value, label: option.label }));
  const hasValue = options.some((option) => option.value === value);
  return (
    <SelectMenu
      label={label}
      value={hasValue ? (value === "" ? NONE : value) : undefined}
      onValueChange={(next) => onChange(next === NONE ? "" : next)}
      options={mapped}
      placeholder={placeholder}
    />
  );
}
