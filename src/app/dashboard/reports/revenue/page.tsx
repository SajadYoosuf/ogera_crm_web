import { Suspense } from "react";
import RevenueReportView from "@/features/reports/RevenueReportView";

export const metadata = { title: "Revenue Report — Ogera CRM" };

// The filters live in the URL, which needs a Suspense boundary.
export default function SalesReportPage() {
  return (
    <Suspense fallback={null}>
      <RevenueReportView />
    </Suspense>
  );
}
