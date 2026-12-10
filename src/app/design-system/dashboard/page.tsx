import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DashboardPreview } from "./DashboardPreview";

export const metadata: Metadata = { title: "Dashboard preview – Ogera CRM", robots: { index: false, follow: false } };

/** Development preview of the dashboard views with sample data, so the layout can be checked without signing in. */
export default async function DashboardPreviewPage({ searchParams }: { searchParams: Promise<{ queue?: string; skeleton?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  // ?queue=1 shows a short follow-up list; ?skeleton=1 shows the loading placeholders.
  const { queue, skeleton } = await searchParams;
  return <DashboardPreview queueLength={Number(queue) || 4} skeleton={skeleton === "1"} />;
}
