import { describe, expect, it } from "vitest";
import { daysUntilDue, dueLabel, invoiceDisplayStatus, invoiceHistoryLine } from "@/features/invoices/status";

describe("invoice status", () => {
  it("shows one word for an invoice", () => {
    expect(invoiceDisplayStatus({ status: "draft", payment_status: "unpaid", is_overdue: false })).toBe("draft");
    expect(invoiceDisplayStatus({ status: "void", payment_status: "unpaid", is_overdue: false })).toBe("void");
    expect(invoiceDisplayStatus({ status: "issued", payment_status: "paid", is_overdue: true })).toBe("paid");
    expect(invoiceDisplayStatus({ status: "issued", payment_status: "partial", is_overdue: true })).toBe("overdue");
    expect(invoiceDisplayStatus({ status: "issued", payment_status: "partial", is_overdue: false })).toBe("partial");
    expect(invoiceDisplayStatus({ status: "issued", payment_status: "unpaid", is_overdue: false })).toBe("unpaid");
  });

  it("words the due date", () => {
    const today = new Date(2026, 11, 15, 22, 30);
    expect(daysUntilDue("2026-12-15", today)).toBe(0);
    expect(dueLabel("2026-12-15", true, today)).toBe("Due today");
    expect(dueLabel("2026-12-16", true, today)).toBe("Due in 1 day");
    expect(dueLabel("2026-12-20", true, today)).toBe("Due in 5 days");
    expect(dueLabel("2026-12-14", true, today)).toBe("1 day overdue");
    expect(dueLabel("2026-12-10", true, today)).toBe("5 days overdue");
    expect(dueLabel("2026-12-10", false, today)).toBe("");
    expect(dueLabel(null, true, today)).toBe("");
  });

  it("words the activity", () => {
    expect(invoiceHistoryLine({ entity_type: "invoice", action: "issued", old_value: null, new_value: "INV/26-27/00007" })).toBe("Issued as INV/26-27/00007");
    expect(invoiceHistoryLine({ entity_type: "invoice", action: "voided", old_value: "INV/26-27/00007", new_value: "Wrong customer" })).toBe("Voided: Wrong customer");
    expect(invoiceHistoryLine({ entity_type: "sale_payment", action: "created", old_value: null, new_value: "1450.00" })).toBe("Payment of ₹1,450 recorded");
  });
});
