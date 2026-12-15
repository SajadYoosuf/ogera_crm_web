"use client";

import { use } from "react";
import TicketPage from "@/features/tickets/TicketPage";

export default function Ticket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TicketPage key={id} id={Number(id)} />;
}
