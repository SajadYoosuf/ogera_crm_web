import { Suspense } from "react";
import ProductsView from "@/features/products/ProductsView";

export default function ProductsPage() {
  // ProductsView keeps its search and filters in the URL, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <ProductsView />
    </Suspense>
  );
}
