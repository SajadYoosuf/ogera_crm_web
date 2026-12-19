"use client";

/** Segment-button period picker, shared by Dashboard and Performance. */

export type PeriodOption<K extends string> = { key: K; label: string };

interface Props<K extends string> {
  options: PeriodOption<K>[];
  value: K;
  onChange: (key: K) => void;
  disabled?: boolean;
}

export default function PeriodSelector<K extends string>({ options, value, onChange, disabled }: Props<K>) {
  return (
    <div
      role="group"
      aria-label="Time period"
      className="flex items-center rounded-lg bg-[#F0F0F3] p-0.5 gap-0.5"
    >
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            disabled={disabled}
            aria-pressed={active}
            className={`rounded-[6px] px-3 py-1.5 text-[11.5px] font-semibold leading-none transition-colors duration-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0E4D3A] ${
              active
                ? "bg-white text-[#1A1C21] shadow-[0_1px_3px_rgba(0,0,0,0.09)]"
                : "text-[#8A8F9C] hover:text-[#4B5060]"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
