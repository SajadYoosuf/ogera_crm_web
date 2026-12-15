"use client";

import { use } from "react";
import ProductFormView from "@/features/products/ProductFormView";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ProductFormView key={id} id={Number(id)} />;
}
