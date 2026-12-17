// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MessageMedia from "@/features/whatsapp-inbox/MessageMedia";
import type { ChatMessage } from "@/features/whatsapp-inbox/api";

const fetchMedia = vi.fn();
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/features/whatsapp-inbox/api", () => ({ fetchMessageMedia: (...a: unknown[]) => fetchMedia(...a) }));

const msg = (over: Partial<ChatMessage>): ChatMessage => ({
  id: 5, conversation_id: 2, content_type: "image", body: "[image]", has_media: true, media_filename: null, ...over,
} as ChatMessage);

describe("MessageMedia", () => {
  beforeEach(() => {
    fetchMedia.mockReset();
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(cleanup);

  it("shows a photo once the file arrives", async () => {
    fetchMedia.mockResolvedValue(new Blob(["x"]));
    render(<MessageMedia message={msg({})} />);
    expect((await screen.findByRole("img")).getAttribute("src")).toBe("blob:x");
    expect(fetchMedia).toHaveBeenCalledWith("t", 2, 5);
  });

  it("shows a document as a download link with its name", async () => {
    fetchMedia.mockResolvedValue(new Blob(["x"]));
    render(<MessageMedia message={msg({ content_type: "document", media_filename: "price-list.pdf", body: null })} />);
    expect(await screen.findByText("price-list.pdf")).toBeTruthy();
  });

  it("offers Try again when the file cannot load", async () => {
    fetchMedia.mockRejectedValueOnce(new Error("no")).mockResolvedValue(new Blob(["x"]));
    render(<MessageMedia message={msg({})} />);
    fireEvent.click(await screen.findByRole("button", { name: /Try again/ }));
    await waitFor(() => expect(screen.getByRole("img")).toBeTruthy());
  });
});
