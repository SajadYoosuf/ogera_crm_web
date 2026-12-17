import { Suspense } from "react";
import FreshForm from "@/components/FreshForm";
import NewSaleView from "@/features/sales/NewSaleView";

// The form reads ?phone= from the URL (prefill from a contact or lead), which needs a Suspense boundary.
export default function NewSalePage() {
  return (
    <FreshForm>
      <Suspense fallback={null}>
        <NewSaleView />
      </Suspense>
    </FreshForm>
  );
}
