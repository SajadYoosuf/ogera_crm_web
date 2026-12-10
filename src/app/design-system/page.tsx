import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DesignSystemView } from "./DesignSystemView";

export const metadata: Metadata = { title: "Design system – Ogera CRM", robots: { index: false, follow: false } };

/** Development preview of the shared components and tokens. It does not exist in production builds. */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DesignSystemView />;
}
