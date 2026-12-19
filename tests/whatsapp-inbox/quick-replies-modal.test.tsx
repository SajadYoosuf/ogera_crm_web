// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuickRepliesModal from "@/features/whatsapp-inbox/QuickRepliesModal";

const create = vi.fn();
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/features/whatsapp-inbox/api", () => ({
  createQuickReply: (...a: unknown[]) => create(...a),
  updateQuickReply: vi.fn(),
  deleteQuickReply: vi.fn(),
}));

describe("QuickRepliesModal", () => {
  afterEach(cleanup);
  beforeEach(() => create.mockReset().mockResolvedValue({}));

  it("says when there are no saved replies", () => {
    render(<QuickRepliesModal open onClose={() => {}} replies={[]} onChanged={() => {}} />);
    expect(screen.getByText("No saved replies yet")).toBeTruthy();
  });

  it("creates a reply with a clean shortcut", async () => {
    const changed = vi.fn();
    render(<QuickRepliesModal open onClose={() => {}} replies={[]} onChanged={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "New saved reply" }));
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: "Greeting" } });
    fireEvent.change(screen.getByLabelText(/Shortcut/), { target: { value: "/Hello" } });
    fireEvent.change(screen.getByLabelText(/Message/), { target: { value: "Hi there" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith("t", { title: "Greeting", shortcut: "hello", body: "Hi there" }));
    await waitFor(() => expect(changed).toHaveBeenCalled());
  });
});
