import { Suspense } from "react";
import SalesView from "@/features/sales/SalesView";

// The list reads its filters from the URL, which needs a Suspense boundary.
export default function SalesPage() {
  return (
    <Suspense fallback={null}>
      <SalesView />
    </Suspense>
  );
}
