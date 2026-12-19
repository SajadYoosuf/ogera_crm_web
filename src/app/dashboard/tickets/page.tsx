import { Suspense } from "react";
import TicketsView from "@/features/tickets/TicketsView";

export const metadata = { title: "Support Tickets – Ogera CRM" };

export default function TicketsPage() {
  return (
    <Suspense fallback={null}>
      <TicketsView />
    </Suspense>
  );
}
