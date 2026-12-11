import LeadDetailView from "@/features/leads/LeadDetailView";

// Next 16: route params arrive as a Promise.
export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LeadDetailView leadIdParam={id} />;
}
