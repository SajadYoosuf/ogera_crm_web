// @vitest-environment jsdom
/**
 * Support: the ticket queue and the ticket page.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TicketPage from "@/features/tickets/TicketPage";
import TicketsView from "@/features/tickets/TicketsView";
import { addTicketComment, assignTicket, getTicket, getTicketStats, listTickets, updateTicket, type Ticket } from "@/features/tickets/api/tickets";

const auth = vi.hoisted(() => ({ user: { id: 3, name: "Anu", role: "sales_executive" } }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "tok", user: auth.user }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/dashboard/tickets" }));
vi.mock("@/components/NavbarUserSection", () => ({ default: () => null }));
vi.mock("@/lib/api/employees", () => ({ listAllEmployees: vi.fn().mockResolvedValue({ employees: [], total: 0 }) }));
vi.mock("@/features/tickets/api/tickets", () => ({
  listTickets: vi.fn(), getTicket: vi.fn(), getTicketStats: vi.fn(), updateTicket: vi.fn(), assignTicket: vi.fn(), addTicketComment: vi.fn(), createTicket: vi.fn(),
}));

const TICKET: Ticket = {
  id: 7, ticket_number: "TKT-0007", subject: "Water tank leaking", description: "Leaks at the joint", status: "open", priority: "high",
  category: "Technical", contact_id: 5, contact_name: "Ravi Kumar", contact_phone: "+919800000001", assignee_id: null, assignee_name: null,
  created_by: 1, created_by_name: "Ada", created_at: "2026-12-10T04:00:00Z", updated_at: "2026-12-10T04:00:00Z", resolved_at: null, sla_breach: true,
};

beforeEach(() => {
  vi.mocked(listTickets).mockResolvedValue({ items: [TICKET], total: 1, skip: 0, limit: 25 });
  vi.mocked(getTicketStats).mockResolvedValue({ open: 1, in_progress: 0, pending: 0, overdue: 1 });
  vi.mocked(getTicket).mockResolvedValue({ ...TICKET, comments: [] });
  vi.mocked(assignTicket).mockResolvedValue({ ...TICKET, status: "in_progress", assignee_id: 3, assignee_name: "Anu" });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Support queue", () => {
  it("links each ticket to its own page and marks a late one", async () => {
    render(<TicketsView />);
    const link = await screen.findByRole("link", { name: "Water tank leaking" });
    expect(link.getAttribute("href")).toBe("/dashboard/tickets/7");
    expect(screen.getByText("Past due", { selector: "span.text-xs" })).toBeTruthy();
  });

  it("lets anyone take an unassigned ticket from its row", async () => {
    render(<TicketsView />);
    fireEvent.click(await screen.findByRole("button", { name: "Take TKT-0007" }));
    await waitFor(() => expect(assignTicket).toHaveBeenCalledWith("tok", 7, { assignee_id: 3 }));
  });
});

describe("Ticket page", () => {
  it("shows the problem and the customer's number, and offers to take it", async () => {
    render(<TicketPage id={7} />);
    expect(await screen.findByText("Leaks at the joint")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Call \+919800000001/ }).getAttribute("href")).toBe("tel:+919800000001");
    fireEvent.click(screen.getByRole("button", { name: "Take this ticket" }));
    await waitFor(() => expect(assignTicket).toHaveBeenCalledWith("tok", 7, { assignee_id: 3 }));
    expect(await screen.findByRole("button", { name: "Mark resolved" })).toBeTruthy();
  });

  it("posts an internal note", async () => {
    vi.mocked(addTicketComment).mockResolvedValue({ id: 1, ticket_id: 7, author_id: 3, author_name: "Anu", body: "Called them", is_internal: true, created_at: "2026-12-11T04:00:00Z" });
    render(<TicketPage id={7} />);
    await screen.findByText("Leaks at the joint");
    fireEvent.click(screen.getByRole("radio", { name: "Internal note" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), { target: { value: "Called them" } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await waitFor(() => expect(addTicketComment).toHaveBeenCalledWith("tok", 7, { body: "Called them", is_internal: true }));
    expect(await screen.findByText("left an internal note")).toBeTruthy();
  });

  it("asks before closing, because a closed ticket is locked", async () => {
    vi.mocked(getTicket).mockResolvedValue({ ...TICKET, status: "resolved", comments: [] });
    vi.mocked(updateTicket).mockResolvedValue({ ...TICKET, status: "closed" });
    render(<TicketPage id={7} />);
    fireEvent.click(await screen.findByRole("button", { name: "Close ticket" }));
    expect(updateTicket).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close ticket" }));
    await waitFor(() => expect(updateTicket).toHaveBeenCalledWith("tok", 7, { status: "closed" }));
    expect(await screen.findByText(/This ticket is closed/)).toBeTruthy();
  });
});
