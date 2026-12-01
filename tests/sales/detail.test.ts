import { describe, expect, it } from "vitest";
import { formatDateTimeIst, historyLine, paymentFormError } from "@/features/sales/detail";

const cash = { amount: "100", method: "cash" as const, otherNote: "" };

describe("payment form checks", () => {
  it("accepts an amount up to the balance", () => {
    expect(paymentFormError({ ...cash, amount: "1450" }, "1450.00")).toBeNull();
    expect(paymentFormError({ ...cash, amount: "1450.01" }, "1450.00")).toContain("1450.00");
  });

  it("refuses zero, blank and junk amounts", () => {
    expect(paymentFormError({ ...cash, amount: "0" }, "10.00")).not.toBeNull();
    expect(paymentFormError({ ...cash, amount: "" }, "10.00")).not.toBeNull();
    expect(paymentFormError({ ...cash, amount: "abc" }, "10.00")).not.toBeNull();
  });

  it("needs a note for 'other'", () => {
    expect(paymentFormError({ amount: "5", method: "other", otherNote: "  " }, "10.00")).toContain("other");
    expect(paymentFormError({ amount: "5", method: "other", otherNote: "Cheque" }, "10.00")).toBeNull();
  });
});

describe("history wording", () => {
  it("reads status and item changes", () => {
    expect(historyLine({ id: 1, entity_type: "sale", action: "status_changed", actor: null, old_value: "placed", new_value: "confirmed", created_at: "" }))
      .toBe("Status changed: placed → confirmed");
    expect(historyLine({ id: 2, entity_type: "sale", action: "items_changed", actor: null, old_value: "1950.00", new_value: "790.00", created_at: "" }))
      .toBe("Items changed: total ₹1950.00 → ₹790.00");
  });

  it("reads payments", () => {
    expect(historyLine({ id: 3, entity_type: "sale_payment", action: "created", actor: null, old_value: null, new_value: "500.00", created_at: "" }))
      .toBe("Payment of ₹500.00 recorded");
  });
});

describe("dates", () => {
  it("shows missing dates as a dash", () => {
    expect(formatDateTimeIst(null)).toBe("—");
  });
});
