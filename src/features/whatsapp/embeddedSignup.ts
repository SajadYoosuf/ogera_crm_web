/**
 * Embedded Signup — opens Meta's pop-up so a company can connect its own WhatsApp number.
 *
 * Meta's script (the Facebook JS SDK) opens the pop-up. When the person finishes, two things arrive:
 *   - a `message` event with the new WhatsApp Business Account id and phone number id (event "FINISH"), and
 *   - the FB.login callback with a short-lived `code`.
 * They can arrive in either order, so we wait for both. The code goes to our server, which swaps it for a
 * token; the app secret never reaches the browser.
 */

export type SignupResult = { code: string; waba_id: string; phone_number_id: string; business_id: string | null };

type FbLoginResponse = { authResponse?: { code?: string } | null };
type FbSdk = {
  init: (options: { appId: string; autoLogAppEvents: boolean; xfbml: boolean; version: string }) => void;
  login: (callback: (response: FbLoginResponse) => void, options: Record<string, unknown>) => void;
};
declare global {
  interface Window { FB?: FbSdk; fbAsyncInit?: () => void }
}

const SDK_URL = "https://connect.facebook.net/en_US/sdk.js";
// A new client may need a while: creating a business, waiting for the SMS or call code, display name. Meta's
// code is only handed out at the very end (and then lives about 5 minutes), so a long wait here is safe.
const WAIT_MS = 30 * 60 * 1000;

/** What a Meta `message` event says about the sign-up, or null when it is not about this. */
export function readSignupMessage(event: { origin: string; data: unknown }):
  | { kind: "finish"; waba_id: string; phone_number_id: string; business_id: string | null }
  | { kind: "cancel" }
  | { kind: "error"; message: string }
  | null {
  if (!/^https:\/\/([a-z0-9-]+\.)*facebook\.com$/.test(event.origin)) return null;
  let data: unknown = event.data;
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (!data || typeof data !== "object") return null;
  const body = data as { type?: string; event?: string; data?: Record<string, unknown> };
  if (body.type !== "WA_EMBEDDED_SIGNUP") return null;
  if (body.event === "FINISH" || body.event === "FINISH_ONLY_WABA") {
    const waba = String(body.data?.waba_id ?? "");
    const phone = String(body.data?.phone_number_id ?? "");
    if (!waba || !phone) return { kind: "error", message: "Meta did not return a phone number. Please try again." };
    return { kind: "finish", waba_id: waba, phone_number_id: phone, business_id: body.data?.business_id ? String(body.data.business_id) : null };
  }
  if (body.event === "CANCEL") return { kind: "cancel" };
  if (body.event === "ERROR") return { kind: "error", message: String(body.data?.error_message ?? "Meta reported a problem. Please try again.") };
  return null;
}

let sdkLoading: Promise<FbSdk> | null = null;

function loadSdk(appId: string, version: string): Promise<FbSdk> {
  if (sdkLoading) return sdkLoading;
  sdkLoading = new Promise<FbSdk>((resolve, reject) => {
    const ready = () => {
      if (!window.FB) { sdkLoading = null; reject(new Error("Meta's sign-up could not start.")); return; }
      window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version });
      resolve(window.FB);
    };
    window.fbAsyncInit = ready;
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => { sdkLoading = null; reject(new Error("Meta's sign-up could not load. Check your internet and try again.")); };
    document.body.appendChild(script);
  });
  return sdkLoading;
}

/** Loads Meta's script ahead of time (while the "before you connect" guide is read), so the pop-up opens at once on the click. */
export function preloadSignupSdk(appId: string, version: string): void {
  loadSdk(appId, version).catch(() => { /* the real click tries again and shows the message */ });
}

/** Opens the pop-up. Call it straight from a button click so the browser does not block the pop-up. */
export async function startEmbeddedSignup(options: { appId: string; configId: string; version: string }): Promise<SignupResult> {
  const fb = await loadSdk(options.appId, options.version);
  return new Promise<SignupResult>((resolve, reject) => {
    let finished: { waba_id: string; phone_number_id: string; business_id: string | null } | null = null;
    let code: string | null = null;
    const done = () => {
      if (finished && code) { cleanup(); resolve({ code, ...finished }); }
    };
    const fail = (message: string) => { cleanup(); reject(new Error(message)); };
    const onMessage = (event: MessageEvent) => {
      const read = readSignupMessage(event);
      if (!read) return;
      if (read.kind === "finish") { finished = read; done(); }
      else if (read.kind === "cancel") fail("The sign-up was cancelled.");
      else fail(read.message);
    };
    const timer = window.setTimeout(() => fail("The sign-up took too long. Please try again."), WAIT_MS);
    function cleanup() { window.removeEventListener("message", onMessage); window.clearTimeout(timer); }
    window.addEventListener("message", onMessage);
    fb.login(
      (response) => {
        const got = response.authResponse?.code;
        if (!got) { fail("The sign-up was not finished."); return; }
        code = got;
        done();
      },
      { config_id: options.configId, response_type: "code", override_default_response_type: true, extras: { setup: {} } },
    );
  });
}
