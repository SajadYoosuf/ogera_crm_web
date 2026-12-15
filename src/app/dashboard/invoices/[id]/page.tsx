import InvoiceDetailView from "@/features/invoices/InvoiceDetailView";

// Next 16: route params arrive as a Promise.
export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceDetailView invoiceIdParam={id} />;
}
