import { Suspense } from "react";
import PerformanceView from "@/features/performance/PerformanceView";

export const metadata = { title: "Performance — Ogera CRM" };

export default function PerformancePage() {
  return (
    <Suspense fallback={null}>
      <PerformanceView />
    </Suspense>
  );
}
