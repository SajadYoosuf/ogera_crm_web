import { API_BASE_URL } from "@/lib/api/auth";

/**
 * Live inbox updates over server-sent events (GET /whatsapp/conversations/stream).
 *
 * The server pushes `event: conversation` with {id, unread_count, updated_at} whenever a chat the user may
 * see changes: a new message, a delivery or read tick, an assignment. `onChange` gets that conversation id.
 * `onConnected` runs on every (re)connect, so anything missed while disconnected is picked up.
 * The server closes the stream after about 4 minutes; we reconnect with backoff (1 s, doubling, capped at 30 s).
 *
 * Uses fetch rather than EventSource because EventSource cannot send the Authorization header.
 * Returns a function that stops the stream.
 */
export function subscribeInboxStream(
  token: string,
  onChange: (conversationId: number) => void,
  onConnected?: () => void,
): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retryTimer: number | undefined;
  let delay = 1000;

  function handle(block: string) {
    const lines = block.split("\n");
    if (!lines.includes("event: conversation")) return;
    const data = lines.find((line) => line.startsWith("data: "));
    if (!data) return;
    try {
      const parsed = JSON.parse(data.slice(6)) as { id?: unknown };
      if (typeof parsed.id === "number") onChange(parsed.id);
    } catch {
      // A broken event is ignored; the next one or the next reconnect catches up.
    }
  }

  async function connect() {
    if (stopped) return;
    controller = new AbortController();
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/conversations/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(`inbox stream ${res.status}`);
      delay = 1000;
      onConnected?.();
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!stopped) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let end = buffer.indexOf("\n\n");
        while (end !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          handle(block);
          end = buffer.indexOf("\n\n");
        }
      }
    } catch {
      // Network error, abort or non-OK response: fall through and reconnect.
    }
    if (stopped) return;
    retryTimer = window.setTimeout(() => { void connect(); }, delay);
    delay = Math.min(delay * 2, 30_000);
  }

  void connect();
  return () => {
    stopped = true;
    controller?.abort();
    if (retryTimer !== undefined) window.clearTimeout(retryTimer);
  };
}
