import FreshForm from "@/components/FreshForm";
import NewTicketPage from "@/features/tickets/NewTicketPage";

export const metadata = { title: "New ticket – Ogera CRM" };

export default function NewTicket() {
  return <FreshForm><NewTicketPage /></FreshForm>;
}
