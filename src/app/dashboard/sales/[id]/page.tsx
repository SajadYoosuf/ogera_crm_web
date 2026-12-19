import SaleDetailView from "@/features/sales/SaleDetailView";

// Next 16: route params arrive as a Promise.
export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SaleDetailView saleIdParam={id} />;
}
