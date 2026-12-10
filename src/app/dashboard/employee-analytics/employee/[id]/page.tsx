import { Suspense } from "react";
import EmployeeView from "@/features/employee-analytics/EmployeeView";

export const metadata = { title: "Employee analytics — Ogera CRM" };

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employeeId = Number(id);
  if (!Number.isInteger(employeeId) || employeeId <= 0) {
    return <p className="p-8 text-center text-sm text-[#6B7080]">That employee link is not valid.</p>;
  }
  return (
    <Suspense fallback={null}>
      <EmployeeView employeeId={employeeId} />
    </Suspense>
  );
}
