// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { subscribeInboxStream } from "@/features/whatsapp-inbox/stream";

function streamOf(chunks: string[]): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(enc.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

afterEach(() => { vi.restoreAllMocks(); });

describe("subscribeInboxStream", () => {
  it("calls onChange with the conversation id of each pushed event, even when an event arrives in pieces", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(streamOf([
      "retry: 3000\n\n",
      'event: conversation\ndata: {"id": 7, "unread',
      '_count": 1}\n\n',
      ": ping\n\n",
      'event: conversation\ndata: {"id": 9, "unread_count": 0}\n\n',
    ]));
    const seen: number[] = [];
    const onConnected = vi.fn();
    const stop = subscribeInboxStream("tok", (id) => seen.push(id), onConnected);
    await vi.waitFor(() => expect(seen).toEqual([7, 9]));
    expect(onConnected).toHaveBeenCalled();
    stop();
  });

  it("sends the token in the Authorization header", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(streamOf([]));
    const stop = subscribeInboxStream("secret-token", () => {});
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    const init = spy.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret-token");
    stop();
  });

  it("ignores a broken event and keeps going", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(streamOf([
      "event: conversation\ndata: {not json\n\n",
      'event: conversation\ndata: {"id": 3}\n\n',
    ]));
    const seen: number[] = [];
    const stop = subscribeInboxStream("tok", (id) => seen.push(id));
    await vi.waitFor(() => expect(seen).toEqual([3]));
    stop();
  });
});
