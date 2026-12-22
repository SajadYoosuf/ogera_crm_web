// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import InstallPrompt from "@/components/InstallPrompt";

const KEY = "ogera.install.hint.v1";

/** Pretend to be a device: which media queries match, and the user agent. */
function setDevice(opts: { touch?: boolean; narrow?: boolean; standalone?: boolean; ios?: boolean }) {
  const { touch = true, narrow = true, standalone = false, ios = false } = opts;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches:
      (query.includes("pointer: coarse") && touch) ||
      (query.includes("max-width: 1023px") && narrow) ||
      (query.includes("display-mode: standalone") && standalone),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  }));
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: ios ? "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/605.1.15" : "Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36",
  });
}

function installEvent(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome });
  return event;
}

const wait = () => act(async () => { await vi.advanceTimersByTimeAsync(4100); });

describe("InstallPrompt", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    window.localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("stays quiet for the first few seconds", async () => {
    setDevice({});
    render(<InstallPrompt />);
    act(() => { window.dispatchEvent(installEvent()); });
    expect(screen.queryByRole("complementary")).toBeNull();
    await wait();
    expect(screen.getByRole("complementary", { name: "Install Ogera CRM" })).toBeTruthy();
  });

  it("on Android, Install opens the browser's own dialog and is remembered when accepted", async () => {
    setDevice({});
    render(<InstallPrompt />);
    const event = installEvent("accepted");
    act(() => { window.dispatchEvent(event); });
    await wait();
    expect(event.defaultPrevented).toBe(true);
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("button", { name: "Install" }));
    expect(event.prompt).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("complementary")).toBeNull());
    expect(window.localStorage.getItem(KEY)).toBe("installed");
  });

  it("shows the two taps on an iPhone, which has no install button for a website", async () => {
    setDevice({ ios: true });
    render(<InstallPrompt />);
    await wait();
    expect(screen.getByText("Add to Home Screen")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Install" })).toBeNull();
  });

  it("Not now hides it for a month", async () => {
    setDevice({ ios: true });
    const { unmount } = render(<InstallPrompt />);
    await wait();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("complementary")).toBeNull();
    const until = (JSON.parse(window.localStorage.getItem(KEY)!) as { until: number }).until;
    expect(until - Date.now()).toBeGreaterThan(29 * 24 * 3600 * 1000);
    unmount();
    render(<InstallPrompt />);
    await wait();
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it.each([
    ["the app is already installed", { standalone: true }],
    ["it is a computer with a mouse", { touch: false }],
    ["the window is wide", { narrow: false }],
  ])("is not shown when %s", async (_name, device) => {
    setDevice({ ios: true, ...device });
    render(<InstallPrompt />);
    await wait();
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("is not shown on a phone that cannot install (no install event, not an iPhone)", async () => {
    setDevice({});
    render(<InstallPrompt />);
    await wait();
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("appears when the browser's install event arrives after the wait", async () => {
    setDevice({});
    render(<InstallPrompt />);
    await wait();
    act(() => { window.dispatchEvent(installEvent()); });
    expect(screen.getByRole("button", { name: "Install" })).toBeTruthy();
  });
});
