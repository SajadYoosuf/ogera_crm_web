import { Suspense } from "react";
import NewSaleView from "@/features/sales/NewSaleView";

// The form reads ?phone= from the URL (prefill from a contact or lead), which needs a Suspense boundary.
export default function NewSalePage() {
  return (
    <Suspense fallback={null}>
      <NewSaleView />
    </Suspense>
  );
}
