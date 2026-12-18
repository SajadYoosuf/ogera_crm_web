import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ShellPreview } from "./ShellPreview";

export const metadata: Metadata = { title: "Shell preview – Ogera CRM", robots: { index: false, follow: false } };

/** Development preview of the app shell (sidebar, top bar, page frame) without signing in. Absent in production. */
export default function ShellPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ShellPreview />;
}
