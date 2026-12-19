import { describe, expect, it } from "vitest";
import { readSignupMessage } from "@/features/whatsapp/embeddedSignup";

const meta = (data: unknown, origin = "https://www.facebook.com") => ({ origin, data: typeof data === "string" ? data : JSON.stringify(data) });

describe("readSignupMessage", () => {
  it("reads the new account and number when Meta says the sign-up finished", () => {
    const r = readSignupMessage(meta({ type: "WA_EMBEDDED_SIGNUP", event: "FINISH", data: { waba_id: "111", phone_number_id: "222", business_id: "333" } }));
    expect(r).toEqual({ kind: "finish", waba_id: "111", phone_number_id: "222", business_id: "333" });
  });
  it("reports a cancel and an error", () => {
    expect(readSignupMessage(meta({ type: "WA_EMBEDDED_SIGNUP", event: "CANCEL", data: {} }))).toEqual({ kind: "cancel" });
    expect(readSignupMessage(meta({ type: "WA_EMBEDDED_SIGNUP", event: "ERROR", data: { error_message: "Bad" } }))).toEqual({ kind: "error", message: "Bad" });
  });
  it("ignores messages from other sites and other kinds", () => {
    expect(readSignupMessage(meta({ type: "WA_EMBEDDED_SIGNUP", event: "FINISH", data: { waba_id: "1", phone_number_id: "2" } }, "https://evil.example.com"))).toBeNull();
    expect(readSignupMessage(meta({ type: "WA_EMBEDDED_SIGNUP", event: "FINISH", data: { waba_id: "1", phone_number_id: "2" } }, "https://facebook.com.evil.example"))).toBeNull();
    expect(readSignupMessage(meta({ type: "OTHER" }))).toBeNull();
    expect(readSignupMessage(meta("not json"))).toBeNull();
  });
  it("asks to try again when the finish message has no number", () => {
    expect(readSignupMessage(meta({ type: "WA_EMBEDDED_SIGNUP", event: "FINISH", data: { waba_id: "1" } }))?.kind).toBe("error");
  });
});
