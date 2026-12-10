import { Suspense } from "react";
import ScorecardView from "@/features/performance-analytics/ScorecardView";

export const metadata = { title: "Scorecard — Ogera CRM" };

export default async function EmployeeScorecardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employeeId = Number(id);
  if (!Number.isInteger(employeeId) || employeeId <= 0) {
    return <p className="p-8 text-center text-sm text-[#6B7080]">That employee link is not valid.</p>;
  }
  return (
    <Suspense fallback={null}>
      <ScorecardView employeeId={employeeId} />
    </Suspense>
  );
}
