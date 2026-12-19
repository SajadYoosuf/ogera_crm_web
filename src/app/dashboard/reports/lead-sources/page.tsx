import { Suspense } from "react";
import LeadSourceReportView from "@/features/reports/LeadSourceReportView";

export const metadata = { title: "Lead Source Report — Ogera CRM" };

// The filters live in the URL, which needs a Suspense boundary.
export default function SalesReportPage() {
  return (
    <Suspense fallback={null}>
      <LeadSourceReportView />
    </Suspense>
  );
}
