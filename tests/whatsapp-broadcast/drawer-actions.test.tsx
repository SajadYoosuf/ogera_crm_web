// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Broadcast } from "@/features/whatsapp-broadcast/api";

const get = vi.fn();
const people = vi.fn();
const retry = vi.fn();
const cancel = vi.fn();

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/features/whatsapp-broadcast/api", async (orig) => ({
  ...(await orig<typeof import("@/features/whatsapp-broadcast/api")>()),
  getBroadcast: (...a: unknown[]) => get(...a),
  listBroadcastPeople: (...a: unknown[]) => people(...a),
  retryBroadcast: (...a: unknown[]) => retry(...a),
  cancelBroadcast: (...a: unknown[]) => cancel(...a),
}));

import BroadcastDrawer from "@/features/whatsapp-broadcast/BroadcastDrawer";

const bc = (over: Partial<Broadcast>): Broadcast => ({
  id: 3, name: "Offer", status: "failed", template_id: 7, template_name: "diwali", template_text: null, values: {}, audience: "numbers",
  total_count: 4, queued_count: 0, sent_count: 1, delivered_count: 0, read_count: 0, failed_count: 3, scheduled_at: null,
  created_by: 1, started_at: "2026-12-18T10:00:00Z", finished_at: null, created_at: "2026-12-18T10:00:00Z", ...over,
});

describe("Broadcast drawer actions", () => {
  beforeEach(() => { get.mockReset(); people.mockReset().mockResolvedValue({ items: [] }); retry.mockReset(); cancel.mockReset(); });
  afterEach(cleanup);

  it("offers to try the failed people again", async () => {
    get.mockResolvedValue(bc({}));
    retry.mockResolvedValue(bc({ status: "sending" }));
    render(<BroadcastDrawer broadcastId={3} onClose={vi.fn()} onChanged={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /try the 3 failed again/i }));
    await waitFor(() => expect(retry).toHaveBeenCalledWith("t", 3));
  });

  it("lets a scheduled broadcast be cancelled, with no retry button", async () => {
    get.mockResolvedValue(bc({ status: "scheduled", failed_count: 0, sent_count: 0, scheduled_at: "2099-01-01T10:00:00Z" }));
    cancel.mockResolvedValue(bc({ status: "cancelled" }));
    render(<BroadcastDrawer broadcastId={3} onClose={vi.fn()} onChanged={vi.fn()} />);
    expect(await screen.findByText(/starts by itself/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /try the/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /cancel this broadcast/i }));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith("t", 3));
  });
});
