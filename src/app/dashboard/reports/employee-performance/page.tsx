import { Suspense } from "react";
import EmployeePerformanceReportView from "@/features/reports/EmployeePerformanceReportView";

export const metadata = { title: "Employee Performance Report — Ogera CRM" };

// The filters live in the URL, which needs a Suspense boundary.
export default function SalesReportPage() {
  return (
    <Suspense fallback={null}>
      <EmployeePerformanceReportView />
    </Suspense>
  );
}
