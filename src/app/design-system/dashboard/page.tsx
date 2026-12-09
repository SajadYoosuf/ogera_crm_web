import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DashboardPreview } from "./DashboardPreview";

export const metadata: Metadata = { title: "Dashboard preview – Ogera CRM", robots: { index: false, follow: false } };

/** Development preview of the dashboard views with sample data, so the layout can be checked without signing in. */
export default function DashboardPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DashboardPreview />;
}
