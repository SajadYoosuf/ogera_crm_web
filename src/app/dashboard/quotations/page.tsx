import { Suspense } from "react";
import QuotationsView from "@/features/quotations/QuotationsView";

export default function QuotationsPage() {
  return (
    <Suspense fallback={null}>
      <QuotationsView />
    </Suspense>
  );
}
