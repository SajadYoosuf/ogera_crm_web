import { Suspense } from "react";
import ProductReportView from "@/features/reports/ProductReportView";

export const metadata = { title: "Product Report — Ogera CRM" };

// The filters live in the URL, which needs a Suspense boundary.
export default function SalesReportPage() {
  return (
    <Suspense fallback={null}>
      <ProductReportView />
    </Suspense>
  );
}
