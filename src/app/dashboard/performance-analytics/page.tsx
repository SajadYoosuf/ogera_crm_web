import { Suspense } from "react";
import RequireHead from "@/components/access/RequireHead";
import OverviewView from "@/features/performance-analytics/OverviewView";

export const metadata = { title: "Performance Analytics — Ogera CRM" };

export default function PerformanceAnalyticsPage() {
  return (
    <RequireHead title="Performance Analytics">
      <Suspense fallback={null}>
        <OverviewView />
      </Suspense>
    </RequireHead>
  );
}
