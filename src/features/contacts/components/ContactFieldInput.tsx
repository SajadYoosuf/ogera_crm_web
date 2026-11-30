"use client";

import SelectField from "@/components/SelectField";

export type ContactFieldKind = "text" | "number" | "dropdown" | "boolean";

const INPUT_CLS = "h-[42px] w-full rounded-[8px] border border-[#DEE1E5] bg-white px-3 text-[14px] text-[#1A1C21] placeholder:text-[#B4B8C2] outline-none transition-colors focus:border-[#0E7A4F] focus:ring-[3px] focus:ring-[rgba(14,122,79,0.12)]";

const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

/** Stored values for Yes / No fields. Older records may hold "true" / "false"; both read as Yes / No. */
export function normalizeBooleanValue(value: string): string {
  if (value === "true") return "yes";
  if (value === "false") return "no";
  return value;
}

const titleCase = (value: string) => value.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

/**
 * Shared input for a field defined in contact_field_definitions.
 *  - boolean  → Yes / No select (never a checkbox)
 *  - dropdown → select with the field's options
 *  - number   → number input
 *  - text     → text input
 * Values are strings; the caller maps them into the form.
 */
export default function ContactFieldInput({ label, kind, value, options = [], onChange }: {
  label: string;
  kind: ContactFieldKind;
  value: string;
  options?: string[];
  onChange: (value: string) => void;
}) {
  if (kind === "boolean") {
    const current = normalizeBooleanValue(value);
    return (
      <SelectField
        label={label}
        value={current}
        onChange={onChange}
        placeholder="Not recorded"
        options={[{ value: "", label: "Not recorded" }, ...YES_NO_OPTIONS]}
      />
    );
  }

  if (kind === "dropdown") {
    return (
      <SelectField
        label={label}
        value={value}
        onChange={onChange}
        placeholder="Not recorded"
        options={[
          { value: "", label: "Not recorded" },
          // Keep a saved value that is no longer in the option list visible, so it is not silently dropped.
          ...(value && !options.includes(value) ? [{ value, label: value }] : []),
          ...options.map((option) => ({ value: option, label: titleCase(option) })),
        ]}
      />
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-semibold text-[#3A3F46]">{label}</label>
      <input
        type={kind === "number" ? "number" : "text"}
        min={kind === "number" ? "0" : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT_CLS}
      />
    </div>
  );
}
