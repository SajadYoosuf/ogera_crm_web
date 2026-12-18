import { Suspense } from "react";
import SalesReportView from "@/features/reports/SalesReportView";

export const metadata = { title: "Sales Report — Ogera CRM" };

// The filters live in the URL, which needs a Suspense boundary.
export default function SalesReportPage() {
  return (
    <Suspense fallback={null}>
      <SalesReportView />
    </Suspense>
  );
}
