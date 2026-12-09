"use client";

import { SegmentedControl } from "@/components/ui";

export type PipelineTab = "consumer" | "partner" | "dealer";

interface Props {
  active: PipelineTab;
  onChange: (tab: PipelineTab) => void;
}

const TABS = [
  { value: "consumer", label: "Consumer" },
  { value: "partner", label: "Partner" },
  { value: "dealer", label: "Dealer" },
];

export default function PipelineTabBar({ active, onChange }: Props) {
  return <SegmentedControl label="Deal type" value={active} onValueChange={(value) => onChange(value as PipelineTab)} options={TABS} />;
}
