// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversationList } from "@/features/whatsapp-inbox/components/conversation-list";
import type { Conversation } from "@/features/whatsapp-inbox/components/types";

const row = (over: Partial<Conversation> = {}): Conversation => ({
  id: "1",
  contact: { name: "Asha Nair", phone: "+919000000001" },
  status: "open",
  unread_count: 2,
  last_message_text: "What is the price?",
  last_message_at: "2026-11-24T05:00:00Z",
  last_inbound_at: "2026-11-24T05:00:00Z",
  assigned_agent_id: null,
  owner_name: null,
  lead_id: 1,
  contact_id: null,
  ...over,
});

const base = { activeConversationId: null, onSelect: vi.fn(), loading: false, error: "", onRetry: vi.fn() };

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("ConversationList", () => {
  it("shows name, preview and unread badge, and selects on click", () => {
    const onSelect = vi.fn();
    const conv = row();
    render(<ConversationList {...base} conversations={[conv]} onSelect={onSelect} />);
    expect(screen.getByText("Asha Nair")).toBeTruthy();
    expect(screen.getByText("What is the price?")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    fireEvent.click(screen.getByText("Asha Nair"));
    expect(onSelect).toHaveBeenCalledWith(conv);
  });

  it("marks the active conversation", () => {
    const conv = row();
    render(<ConversationList {...base} activeConversationId="1" conversations={[conv]} />);
    expect(screen.getByRole("button", { name: /Asha Nair/ }).getAttribute("aria-current")).toBe("true");
  });

  it("shows an empty state", () => {
    render(<ConversationList {...base} conversations={[]} />);
    expect(screen.getByText("No WhatsApp conversations yet.")).toBeTruthy();
  });

  it("filters by search text across name, phone and last message", () => {
    render(<ConversationList {...base} conversations={[
      row({ id: "1", contact: { name: "Asha Nair", phone: "+919000000001" } }),
      row({ id: "2", contact: { name: "Ravi Plumber", phone: "+919000000002" }, last_message_text: "price list please" }),
    ]} />);
    fireEvent.change(screen.getByPlaceholderText("Search conversations..."), { target: { value: "ravi" } });
    expect(screen.queryByText("Asha Nair")).toBeNull();
    expect(screen.getByText("Ravi Plumber")).toBeTruthy();
  });

  it("shows a loading state", () => {
    render(<ConversationList {...base} conversations={[]} loading />);
    expect(screen.getByRole("status", { name: "Loading conversations" })).toBeTruthy();
  });

  it("shows a retryable error", () => {
    const onRetry = vi.fn();
    render(<ConversationList {...base} conversations={[]} error="Could not load conversations." onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toContain("Could not load conversations.");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("the unread filter shows only unread conversations", () => {
    render(<ConversationList {...base} conversations={[
      row({ id: "1", contact: { name: "Asha Nair", phone: "+919000000001" }, unread_count: 2 }),
      row({ id: "2", contact: { name: "Ravi Plumber", phone: "+919000000002" }, unread_count: 0 }),
    ]} />);
    fireEvent.click(screen.getByText("All"));
    fireEvent.click(screen.getByText("Unread"));
    expect(screen.getByText("Asha Nair")).toBeTruthy();
    expect(screen.queryByText("Ravi Plumber")).toBeNull();
  });
});
