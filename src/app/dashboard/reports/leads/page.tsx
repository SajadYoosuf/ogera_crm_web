import { Suspense } from "react";
import LeadReportView from "@/features/reports/LeadReportView";

export const metadata = { title: "Lead Report — Ogera CRM" };

// The filters live in the URL, which needs a Suspense boundary.
export default function LeadReportPage() {
  return (
    <Suspense fallback={null}>
      <LeadReportView />
    </Suspense>
  );
}
