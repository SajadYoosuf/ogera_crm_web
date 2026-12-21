// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MessageThread from "@/features/whatsapp-inbox/MessageThread";
import {
  addConversationNote,
  listConversationMessages,
  markConversationRead,
  sendConversationMessage,
  type ChatMessage,
  type ConversationSummary,
} from "@/features/whatsapp-inbox/api";
import LeadsMoreMenu from "@/features/leads/components/LeadsMoreMenu";
import LeadActionMenu from "@/features/leads/components/LeadActionMenu";
import { localDateTimeToIso } from "@/lib/api/interactions";
import { isAdminRole, isHeadRole } from "@/lib/shared/roles";
import { ApiError } from "@/lib/api/auth";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "tok", user: { id: 3, name: "Anu", role: "sales_executive" } }) }));
vi.mock("@/store/hooks", () => ({ useAppDispatch: () => vi.fn(), useAppSelector: () => [] }));

vi.mock("@/features/leads/api/leads", async (orig) => ({
  ...(await orig<typeof import("@/features/leads/api/leads")>()),
  listLeadStatuses: vi.fn().mockResolvedValue([{ value: "new", label: "New" }]),
  updateLead: vi.fn(),
}));

vi.mock("@/features/whatsapp/api/templates", async (orig) => ({
  ...(await orig<typeof import("@/features/whatsapp/api/templates")>()),
  listTemplates: vi.fn().mockResolvedValue({
    items: [{ id: 1, name: "welcome", language: "en", category: "UTILITY", body_text: "Hi {{1}}, {{2}} is ready", status: "APPROVED", footer_text: null }],
    total: 1,
  }),
}));

vi.mock("@/features/whatsapp-inbox/api", async (orig) => ({
  ...(await orig<typeof import("@/features/whatsapp-inbox/api")>()),
  markConversationRead: vi.fn().mockResolvedValue({ ok: true }),
  listConversationMessages: vi.fn(),
  sendConversationMessage: vi.fn(),
  addConversationNote: vi.fn(),
}));

const msg = (id: number, direction: "in" | "out", body: string, isRead = true): ChatMessage => ({
  id, conversation_id: 5, lead_id: 5, direction, wamid: null, content_type: "text", body, template_name: null,
  media_mime: null, media_filename: null, has_media: false, media_url: null, sent_by: null, status: "sent", is_read: isRead,
  error_code: null, error_message: null, created_at: "2026-11-24T05:00:00Z", sent_at: null, delivered_at: null, read_at: null,
  reply_to: null, reactions: [],
});

const chat = (over: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id: 5, wa_phone: "919900000000", name: "Asha", profile_name: null, lead_id: 5, contact_id: null, lead_status: "new",
  status: "open", unread_count: 0, last_message_text: "hi", last_message_at: "2026-11-24T05:00:00Z", last_inbound_at: null,
  window_open: true, window_expires_at: new Date(Date.now() + 3_600_000).toISOString(), owner_id: null, owner_name: null,
  updated_at: "2026-11-24T05:00:00Z", ...over,
});

const renderThread = (props: Partial<{ conversation: ConversationSummary; onRead: () => void; onSent: () => void }> = {}) =>
  render(
    <MessageThread
      conversation={chat()} conversationId={5} liveTick={0}
      onChanged={vi.fn()} detailsOpen
      onRead={vi.fn()} onSent={vi.fn()} {...props}
    />,
  );

beforeEach(() => {
  vi.mocked(listConversationMessages).mockResolvedValue({ items: [msg(1, "in", "Hi, price?"), msg(2, "out", "Sending details")], has_more: false });
  vi.mocked(sendConversationMessage).mockResolvedValue(msg(3, "out", "Thanks!"));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("MessageThread", () => {
  it("shows the conversation", async () => {
    renderThread();
    expect(await screen.findByText("Hi, price?")).toBeTruthy();
    expect(screen.getByText("Sending details")).toBeTruthy();
  });

  it("marks unread inbound messages as read and tells the parent", async () => {
    vi.mocked(listConversationMessages).mockResolvedValue({ items: [msg(1, "in", "Hi, price?", false)], has_more: false });
    const onRead = vi.fn();
    renderThread({ onRead });
    await screen.findByText("Hi, price?");
    await waitFor(() => expect(markConversationRead).toHaveBeenCalledWith("tok", 5));
    await waitFor(() => expect(onRead).toHaveBeenCalled());
  });

  it("does not call mark-read when everything is already read", async () => {
    renderThread();
    await screen.findByText("Hi, price?");
    expect(markConversationRead).not.toHaveBeenCalled();
  });

  it("reloads the messages when the server says this chat changed", async () => {
    const { rerender } = renderThread();
    await screen.findByText("Hi, price?");
    const calls = vi.mocked(listConversationMessages).mock.calls.length;
    rerender(<MessageThread conversation={chat()} conversationId={5} liveTick={1} onChanged={vi.fn()} detailsOpen onRead={vi.fn()} onSent={vi.fn()} />);
    await waitFor(() => expect(vi.mocked(listConversationMessages).mock.calls.length).toBeGreaterThan(calls));
  });

  it("replaces the reply box with a template button when the window has closed", async () => {
    renderThread({ conversation: chat({ window_open: false, window_expires_at: new Date(Date.now() - 3_600_000).toISOString() }) });
    await screen.findByText("Hi, price?");
    expect(await screen.findByText(/More than 24 hours/)).toBeTruthy();
    expect(screen.queryByLabelText("WhatsApp message")).toBeNull();
    expect(screen.getByRole("button", { name: "Use a template" })).toBeTruthy();
  });

  it("hides the 24-hour hint and shows the time left when the customer wrote recently", async () => {
    renderThread();
    await screen.findByText("Hi, price?");
    expect(screen.queryByText(/More than 24 hours/)).toBeNull();
    expect(screen.getByText(/Open · /)).toBeTruthy();
  });

  it("shows why a message failed", async () => {
    const failed = { ...msg(2, "out", "Sending details"), status: "failed", error_message: "Business Account locked" };
    vi.mocked(listConversationMessages).mockResolvedValue({ items: [failed], has_more: false });
    renderThread();
    expect((await screen.findByRole("alert")).textContent).toContain("Business Account locked");
  });

  it("shows a private note apart from the chat, with who wrote it", async () => {
    const note = { ...msg(9, "out", "Wants 10% off"), direction: "note" as const, sent_by_name: "Anu" };
    vi.mocked(listConversationMessages).mockResolvedValue({ items: [msg(1, "in", "Hi, price?"), note], has_more: false });
    renderThread();
    expect(await screen.findByText("Wants 10% off")).toBeTruthy();
    expect(screen.getByText(/Private note · Anu/)).toBeTruthy();
  });

  it("adds a private note even when the 24-hour window has closed, and sends nothing to the customer", async () => {
    vi.mocked(addConversationNote).mockResolvedValue({ ...msg(10, "out", "Call after 5"), direction: "note", sent_by_name: "Anu" });
    renderThread({ conversation: chat({ window_open: false, window_expires_at: new Date(Date.now() - 3_600_000).toISOString() }) });
    await screen.findByText("Hi, price?");
    fireEvent.click(screen.getByRole("radio", { name: "Private note" }));
    fireEvent.change(screen.getByLabelText("Private note"), { target: { value: " Call after 5 " } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    await waitFor(() => expect(addConversationNote).toHaveBeenCalledWith("tok", 5, "Call after 5"));
    expect(await screen.findByText("Call after 5")).toBeTruthy();
    expect(sendConversationMessage).not.toHaveBeenCalled();
  });

  it("sends a text reply and appends it", async () => {
    const onSent = vi.fn();
    renderThread({ onSent });
    await screen.findByText("Hi, price?");
    fireEvent.change(screen.getByLabelText("WhatsApp message"), { target: { value: " Thanks! " } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(sendConversationMessage).toHaveBeenCalledWith("tok", 5, { message: "Thanks!" }));
    expect(await screen.findByText("Thanks!")).toBeTruthy();
    expect(onSent).toHaveBeenCalled();
  });

  it("sends an approved template picked from the modal, with its variable values", async () => {
    renderThread();
    await screen.findByText("Hi, price?");
    fireEvent.click(screen.getByRole("button", { name: "Send a template" }));
    fireEvent.click(await screen.findByRole("button", { name: /welcome/ }));
    fireEvent.change(screen.getByLabelText("Value for {{1}}"), { target: { value: "Asha" } });
    fireEvent.change(screen.getByLabelText("Value for {{2}}"), { target: { value: "500L" } });
    fireEvent.click(screen.getByRole("button", { name: "Send template" }));
    await waitFor(() => expect(sendConversationMessage).toHaveBeenCalledWith("tok", 5, { template_name: "welcome", template_params: ["Asha", "500L"] }));
  });

  it("shows the server's error when sending fails", async () => {
    vi.mocked(sendConversationMessage).mockRejectedValueOnce(new ApiError("server", "WhatsApp is not configured on this server", 503));
    renderThread();
    await screen.findByText("Hi, price?");
    fireEvent.change(screen.getByLabelText("WhatsApp message"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect((await screen.findByRole("alert")).textContent).toContain("not configured");
  });

  it("works for a chat that is not a lead yet: no lead status, no assignee control", async () => {
    renderThread({ conversation: chat({ lead_id: null, lead_status: null }) });
    await screen.findByText("Hi, price?");
    expect(screen.queryByLabelText("Lead status")).toBeNull();
  });
});

describe("role helpers and hidden controls", () => {
  it("heads are admin and manager", () => {
    expect(isHeadRole("admin")).toBe(true);
    expect(isHeadRole("manager")).toBe(true);
    expect(isHeadRole("sales_executive")).toBe(false);
    expect(isHeadRole(undefined)).toBe(false);
    expect(isAdminRole("manager")).toBe(false);
  });

  it("the import/export menu has no Export item without onExport", () => {
    render(<LeadsMoreMenu onImport={vi.fn()} />);
    // Radix menus open from the keyboard in jsdom (pointer events are not simulated).
    fireEvent.keyDown(screen.getByRole("button", { name: "More lead actions" }), { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: "Import leads" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Export leads" })).toBeNull();
  });

  it("the row action menu has no Delete without onDelete", () => {
    const lead = { id: 1, first_name: "A", last_name: null, phone: null, email: null, source_id: null, source_name: null, status: "new", tags: null, whatsapp_sent: false, assigned_to: 3, assigned_name: null, created_by: null, created_by_name: null, branch_id: null, branch_name: null, created_at: "", updated_at: "" };
    render(<LeadActionMenu lead={lead} onEdit={vi.fn()} onActivityLog={vi.fn()} onFollowup={vi.fn()} onConvert={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Lead actions" }));
    expect(screen.getByText("Follow-up")).toBeTruthy();
    expect(screen.queryByText("Delete")).toBeNull();
  });
});

describe("localDateTimeToIso", () => {
  it("applies the browser timezone and defaults to 09:00", () => {
    expect(localDateTimeToIso("2026-12-05", "14:30")).toBe(new Date("2026-12-05T14:30:00").toISOString());
    expect(localDateTimeToIso("2026-12-05")).toBe(new Date("2026-12-05T09:00:00").toISOString());
    expect(localDateTimeToIso("2026-12-05").endsWith("Z")).toBe(true);
  });
});
