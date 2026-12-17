import { Suspense } from "react";
import BroadcastsView from "@/features/whatsapp-broadcast/BroadcastsView";

export default function WhatsAppBroadcastsPage() {
  return (
    <Suspense>
      <BroadcastsView />
    </Suspense>
  );
}
