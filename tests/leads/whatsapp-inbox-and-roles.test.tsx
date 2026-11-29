// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReplyBox from "@/features/whatsapp-inbox/ReplyBox";
import { toConversation, toMessage, byNewest, utc } from "@/features/whatsapp-inbox/components/adapt";
import type { ApiConversation, ApiMessage } from "@/features/whatsapp-inbox/api";
import LeadsMoreMenu from "@/features/leads/components/LeadsMoreMenu";
import LeadActionMenu from "@/features/leads/components/LeadActionMenu";
import { localDateTimeToIso } from "@/lib/api/interactions";
import { isAdminRole, isHeadRole } from "@/lib/shared/roles";
import { ApiError } from "@/lib/api/auth";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const apiConv = (over: Partial<ApiConversation> = {}): ApiConversation => ({
  id: 1, wa_phone: "919000000001", name: "Asha Nair", profile_name: null, lead_id: 5, contact_id: null,
  lead_status: "new", status: "open", unread_count: 1, last_message_text: "Hi", last_message_at: "2026-11-24T05:00:00",
  last_inbound_at: "2026-11-24T05:00:00", window_open: true, window_expires_at: null, owner_id: 3, owner_name: "Anu",
  updated_at: "2026-11-24T05:00:00", ...over,
});

const apiMsg = (over: Partial<ApiMessage> = {}): ApiMessage => ({
  id: 1, conversation_id: 1, lead_id: 5, direction: "in", wamid: "wamid.1", content_type: "text", body: "Hi",
  template_name: null, media_mime: null, media_filename: null, has_media: false, media_url: null, sent_by: null, status: "received",
  is_read: false, error_code: null, error_message: null, created_at: "2026-11-24T05:00:00", sent_at: null,
  delivered_at: null, read_at: null, reply_to: null, reactions: [], ...over,
});

describe("adapt (API rows -> wacrm component shapes)", () => {
  it("adds a UTC suffix to a timestamp with none, so browsers don't read it as local time", () => {
    expect(utc("2026-11-24T05:00:00")).toBe("2026-11-24T05:00:00Z");
    expect(utc("2026-11-24T05:00:00Z")).toBe("2026-11-24T05:00:00Z");
    expect(utc("2026-11-24T05:00:00+05:30")).toBe("2026-11-24T05:00:00+05:30");
    expect(utc(null)).toBeNull();
  });

  it("converts a conversation row, with its owner and links", () => {
    const c = toConversation(apiConv());
    expect(c).toMatchObject({
      id: "1", contact: { name: "Asha Nair", phone: "+919000000001" }, status: "open",
      assigned_agent_id: "3", owner_name: "Anu", lead_id: 5, contact_id: null,
    });
    expect(c.last_message_at).toBe("2026-11-24T05:00:00Z");
  });

  it("a conversation with no owner has a null assigned_agent_id, not the string 'null'", () => {
    expect(toConversation(apiConv({ owner_id: null })).assigned_agent_id).toBeNull();
  });

  it("converts an inbound message and a failed outbound one", () => {
    expect(toMessage(apiMsg()).sender_type).toBe("customer");
    const failed = toMessage(apiMsg({ direction: "out", status: "failed", error_code: "131047", error_message: "Outside the 24-hour window" }));
    expect(failed).toMatchObject({ sender_type: "agent", status: "failed", error_title: "Outside the 24-hour window" });
  });

  it("carries the quoted message and reactions", () => {
    const m = toMessage(apiMsg({
      reply_to: { id: 9, direction: "out", text: "price?" },
      reactions: [{ emoji: "👍", direction: "in", employee_id: null }],
    }));
    expect(m.reply).toEqual({ sender_type: "agent", preview: "price?" });
    expect(m.reactions).toEqual([{ emoji: "👍", actor_type: "customer" }]);
  });

  it("orders conversations by last message, newest first", () => {
    const a = toConversation(apiConv({ id: 1, last_message_at: "2026-11-24T05:00:00" }));
    const b = toConversation(apiConv({ id: 2, last_message_at: "2026-11-24T06:00:00" }));
    expect([a, b].sort(byNewest).map((c) => c.id)).toEqual(["2", "1"]);
  });
});

describe("ReplyBox", () => {
  it("sends a text message and clears the box", async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<ReplyBox windowOpen onSend={onSend} />);
    fireEvent.change(screen.getByLabelText("WhatsApp message"), { target: { value: " Thanks! " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith({ message: "Thanks!" }));
    await waitFor(() => expect((screen.getByLabelText("WhatsApp message") as HTMLTextAreaElement).value).toBe(""));
  });

  it("sends a template with comma-separated values", async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<ReplyBox windowOpen onSend={onSend} />);
    fireEvent.click(screen.getByRole("tab", { name: "Template" }));
    fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "welcome" } });
    fireEvent.change(screen.getByLabelText("Template values"), { target: { value: "Asha, 500L" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith({ template_name: "welcome", template_params: ["Asha", "500L"] }));
  });

  it("shows the server's error when sending fails, and keeps the typed text", async () => {
    const onSend = vi.fn().mockRejectedValue(new ApiError("server", "WhatsApp is not configured on this server", 503));
    render(<ReplyBox windowOpen onSend={onSend} />);
    fireEvent.change(screen.getByLabelText("WhatsApp message"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect((await screen.findByRole("alert")).textContent).toContain("not configured");
    expect((screen.getByLabelText("WhatsApp message") as HTMLTextAreaElement).value).toBe("x");
  });

  it("warns outside the 24-hour window but still allows a template", () => {
    render(<ReplyBox windowOpen={false} onSend={vi.fn()} />);
    expect(screen.getByText(/More than 24 hours/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Template" }));
    expect(screen.queryByText(/More than 24 hours/)).toBeNull();
  });

  it("disables Send with nothing typed", () => {
    render(<ReplyBox windowOpen onSend={vi.fn()} />);
    expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);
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
    fireEvent.click(screen.getByRole("button", { name: "Import or export leads" }));
    expect(screen.getByRole("menuitem", { name: "Import leads" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Export leads" })).toBeNull();
  });

  it("the row action menu has no Delete without onDelete", () => {
    const lead = { id: 1, first_name: "A", last_name: null, phone: null, email: null, source_id: null, source_name: null, status: "new", score: 0, tags: null, whatsapp_sent: false, assigned_to: 3, assigned_name: null, created_by: null, created_by_name: null, branch_id: null, branch_name: null, created_at: "", updated_at: "" };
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
