"use client";

export type PipelineTab = "consumer" | "partner" | "dealer";

interface Props {
  active: PipelineTab;
  onChange: (tab: PipelineTab) => void;
}

const TABS: { value: PipelineTab; label: string }[] = [
  { value: "consumer", label: "Consumer" },
  { value: "partner", label: "Partner" },
  { value: "dealer", label: "Dealer" },
];

export default function PipelineTabBar({ active, onChange }: Props) {
  return (
    <div role="group" aria-label="Pipeline type" className="flex gap-1 rounded-xl bg-gray-100 p-1">
      {TABS.map((tab) => {
        const isActive = tab.value === active;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(tab.value)}
            className={`flex-1 min-h-11 rounded-lg px-3 text-sm font-medium transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none sm:min-h-0 sm:py-1.5 sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] ${
              isActive
                ? "bg-white text-[#0E4D3A] shadow-sm"
                : "text-[#6B7080] hover:text-[#1A1C21]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
