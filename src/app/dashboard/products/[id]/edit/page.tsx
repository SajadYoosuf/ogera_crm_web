"use client";

import FreshForm from "@/components/FreshForm";
import { use } from "react";
import ProductFormView from "@/features/products/ProductFormView";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <FreshForm><ProductFormView key={id} id={Number(id)} /></FreshForm>;
}
