"use client";

import { use } from "react";
import SettingsSectionView from "@/components/settings/SettingsSectionView";

export default function SettingsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = use(params);
  return <SettingsSectionView key={section} slug={section} />;
}
