import ContactDetailView from "@/features/contacts/ContactDetailView";

// Next 16: route params arrive as a Promise.
export default async function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ContactDetailView contactIdParam={id} />;
}
