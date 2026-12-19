import { Suspense } from "react";
import type { Metadata } from "next";
import WhatsAppInboxView from "@/features/whatsapp-inbox/WhatsAppInboxView";

export const metadata: Metadata = { title: "WhatsApp" };

export default function WhatsAppInboxPage() {
  // WhatsAppInboxView reads ?lead= (notification deep link), which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <WhatsAppInboxView />
    </Suspense>
  );
}
