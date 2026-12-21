import { Suspense } from "react";
import InvoicesView from "@/features/invoices/InvoicesView";

// The list reads its filters from the URL, which needs a Suspense boundary.
export default function InvoicesPage() {
  return (
    <Suspense fallback={null}>
      <InvoicesView />
    </Suspense>
  );
}
