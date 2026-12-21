// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ConversationList from "@/features/whatsapp-inbox/ConversationList";
import type { ConversationSummary } from "@/features/whatsapp-inbox/api";

const row = (over: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id: 1,
  wa_phone: "919000000001",
  name: "Asha Nair",
  profile_name: null,
  lead_id: 1,
  contact_id: null,
  lead_status: "new",
  status: "open",
  unread_count: 2,
  last_message_text: "What is the price?",
  last_message_at: "2026-11-24T05:00:00Z",
  last_inbound_at: "2026-11-24T05:00:00Z",
  window_open: true,
  window_expires_at: null,
  owner_id: null,
  owner_name: null,
  updated_at: "2026-11-24T05:00:00Z",
  ...over,
});

const base = { selectedId: null, onSelect: vi.fn(), search: "", onSearchChange: vi.fn(), loading: false, error: "", onRetry: vi.fn() };

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("ConversationList", () => {
  it("shows name, preview and unread badge, and selects on click", () => {
    const onSelect = vi.fn();
    render(<ConversationList {...base} conversations={[row()]} onSelect={onSelect} />);
    expect(screen.getByText("Asha Nair")).toBeTruthy();
    expect(screen.getByText("What is the price?")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    fireEvent.click(screen.getByText("Asha Nair"));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it("shows a chat with someone who is not a lead, by their WhatsApp name or number", () => {
    render(<ConversationList {...base} conversations={[
      row({ id: 2, lead_id: null, lead_status: null, name: "Meera", unread_count: 0 }),
      row({ id: 3, lead_id: null, lead_status: null, name: "+919000000003", unread_count: 0 }),
    ]} />);
    expect(screen.getByText("Meera")).toBeTruthy();
    expect(screen.getByText("+919000000003")).toBeTruthy();
  });

  it("shows the assignee when there is one", () => {
    render(<ConversationList {...base} conversations={[row({ owner_name: "Anu Sales" })]} />);
    expect(screen.getByText("Anu Sales")).toBeTruthy();
  });

  it("says Unassigned when nobody owns the chat, and marks a closed 24-hour window", () => {
    render(<ConversationList {...base} conversations={[row({ owner_name: null, window_open: false })]} />);
    expect(screen.getAllByText("Unassigned").length).toBe(2); // the filter option and this chat's chip
    expect(screen.getByLabelText("24-hour window closed")).toBeTruthy();
  });

  it("shows how many chats are unread on the Unread filter", () => {
    render(<ConversationList {...base} conversations={[row({ id: 1, unread_count: 2 }), row({ id: 2, unread_count: 0 })]} />);
    expect(screen.getByRole("radio", { name: "Unread · 1" })).toBeTruthy();
  });

  it("shows an empty state, and a different one while searching", () => {
    const { rerender } = render(<ConversationList {...base} conversations={[]} />);
    expect(screen.getByText("No WhatsApp conversations yet.")).toBeTruthy();
    rerender(<ConversationList {...base} conversations={[]} search="zzz" />);
    expect(screen.getByText("No conversations match your search.")).toBeTruthy();
  });

  it("shows a retryable error", () => {
    const onRetry = vi.fn();
    render(<ConversationList {...base} conversations={[]} error="Could not load conversations." onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toContain("Could not load conversations.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("reports typing in the search box", () => {
    const onSearchChange = vi.fn();
    render(<ConversationList {...base} conversations={[]} onSearchChange={onSearchChange} />);
    fireEvent.change(screen.getByLabelText("Search conversations"), { target: { value: "asha" } });
    expect(onSearchChange).toHaveBeenCalledWith("asha");
  });
});
