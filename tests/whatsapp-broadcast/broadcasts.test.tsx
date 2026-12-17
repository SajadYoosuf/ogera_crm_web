// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Broadcast } from "@/features/whatsapp-broadcast/api";
import { audienceLabel } from "@/features/whatsapp-broadcast/api";

const list = vi.fn();
const preview = vi.fn();
const create = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t", user: { role: "admin", permissions: [], dataScope: "all" } }) }));
vi.mock("@/components/NavbarUserSection", () => ({ default: () => null }));
vi.mock("@/components/access/RequireHead", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/features/whatsapp-broadcast/BroadcastDrawer", () => ({ default: () => null }));
vi.mock("@/features/whatsapp-broadcast/api", async (orig) => ({
  ...(await orig<typeof import("@/features/whatsapp-broadcast/api")>()),
  listBroadcasts: (...a: unknown[]) => list(...a),
  previewAudience: (...a: unknown[]) => preview(...a),
  createBroadcast: (...a: unknown[]) => create(...a),
}));
vi.mock("@/features/whatsapp/api/templates", async (orig) => ({
  ...(await orig<typeof import("@/features/whatsapp/api/templates")>()),
  listTemplates: vi.fn().mockResolvedValue({ items: [{ id: 7, name: "diwali", category: "MARKETING", language: "en_US", body_text: "{{1}}, our offer is live", footer_text: null, status: "APPROVED" }] }),
}));
vi.mock("@/features/leads/api/leads", () => ({ listLeadStatuses: vi.fn().mockResolvedValue([{ value: "new", label: "New" }]) }));

import BroadcastsView from "@/features/whatsapp-broadcast/BroadcastsView";

const row = (over: Partial<Broadcast> = {}): Broadcast => ({
  id: 1, name: "Diwali offer", status: "done", template_id: 7, template_name: "diwali", template_text: null, values: {}, audience: "all_leads",
  total_count: 10, queued_count: 0, sent_count: 10, delivered_count: 8, read_count: 3, failed_count: 1,
  created_by: 1, started_at: "2026-12-17T10:00:00Z", finished_at: null, created_at: "2026-12-17T10:00:00Z", ...over,
});

describe("Broadcasts", () => {
  beforeEach(() => { list.mockReset(); preview.mockReset().mockResolvedValue({ count: 12, skipped: { no_number: 1, duplicate: 0, opted_out: 2 }, sample: ["Asha"] }); create.mockReset(); });
  afterEach(cleanup);

  it("lists broadcasts with their counts", async () => {
    list.mockResolvedValue({ items: [row()], total: 1 });
    render(<BroadcastsView />);
    expect(await screen.findByText("Diwali offer")).toBeTruthy();
    expect(screen.getByText("Delivered 8")).toBeTruthy();
    expect(screen.getByText("Failed 1")).toBeTruthy();
    expect(screen.getByText("Done")).toBeTruthy();
  });

  it("invites the first broadcast when there are none", async () => {
    list.mockResolvedValue({ items: [], total: 0 });
    render(<BroadcastsView />);
    expect(await screen.findByText("No broadcasts yet")).toBeTruthy();
  });

  it("shows a retryable error", async () => {
    list.mockRejectedValue(new Error("x"));
    render(<BroadcastsView />);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("starts with the audience size and asks once more before sending", async () => {
    list.mockResolvedValue({ items: [], total: 0 });
    create.mockResolvedValue(row({ id: 9 }));
    render(<BroadcastsView />);
    fireEvent.click((await screen.findAllByRole("button", { name: /New broadcast/ }))[0]);
    fireEvent.change(await screen.findByLabelText(/Broadcast name/), { target: { value: "Diwali offer" } });
    fireEvent.click(screen.getByRole("combobox", { name: /Template/ }));
    fireEvent.click(await screen.findByRole("option", { name: /diwali/ }));
    fireEvent.change(await screen.findByLabelText(/Value for/), { target: { value: "Hi {first_name}" } });
    expect(await screen.findByText(/This reaches 12 people/)).toBeTruthy();
    expect(screen.getByText(/1 without a valid number, 2 who asked to stop/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Send to 12 people" }));
    expect(screen.getByText(/cannot be taken back/)).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Yes, send to 12 people now/ }));
    await waitFor(() => expect(create).toHaveBeenCalledWith("t", { name: "Diwali offer", template_id: 7, values: { "1": "Hi {first_name}" }, audience: "all_leads", status: null, lead_ids: [], contact_ids: [] }));
  });
});

describe("audienceLabel", () => {
  it("reads naturally", () => {
    expect(audienceLabel("all_contacts")).toBe("All contacts");
    expect(audienceLabel("leads_by_status:new", { new: "New" })).toBe("Leads: New");
  });
});
