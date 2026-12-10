import { Suspense } from "react";
import ScorecardView from "@/features/performance-analytics/ScorecardView";

export const metadata = { title: "My Performance — Ogera CRM" };

export default function MyPerformancePage() {
  return (
    <Suspense fallback={null}>
      <ScorecardView employeeId="me" />
    </Suspense>
  );
}
