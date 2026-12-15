import { createElement, type ReactElement } from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import { InvoiceDocument } from "@/features/invoices/pdf/InvoiceDocument";
import { amountInWords, gstRateLabel, halfRateLabel, invoicePdfFileName, invoiceTitle, pdfMoney } from "@/features/invoices/pdf/invoicePdf";
import type { InvoiceDetail } from "@/features/invoices/types";
import { base } from "./fixture";

describe("invoice PDF helpers", () => {
  it("titles the document by its type", () => {
    expect(invoiceTitle({ document_type: "tax_invoice" })).toBe("TAX INVOICE");
    expect(invoiceTitle({ document_type: "invoice" })).toBe("INVOICE");
  });

  it("makes a safe file name from the invoice number", () => {
    expect(invoicePdfFileName("INV/26-27/00007")).toBe("invoice-INV-26-27-00007.pdf");
  });

  it("writes money and GST rates", () => {
    expect(pdfMoney("118000.5")).toBe("Rs. 1,18,000.50");
    expect(pdfMoney(null)).toBe("Rs. 0.00");
    expect(gstRateLabel("18.00")).toBe("18%");
    expect(gstRateLabel(null)).toBe("—");
    expect(halfRateLabel("18.00")).toBe("9%");
    expect(halfRateLabel("5.00")).toBe("2.5%");
  });

  it("writes the amount in words, Indian style", () => {
    expect(amountInWords("1180.00")).toBe("One Thousand One Hundred Eighty Rupees Only");
    expect(amountInWords("1250000.50")).toBe("Twelve Lakh Fifty Thousand Rupees and Fifty Paise Only");
    expect(amountInWords("0")).toBe("Zero Rupees Only");
  });
});

describe("InvoiceDocument", () => {
  const render = (invoice: InvoiceDetail) =>
    renderToBuffer(createElement(InvoiceDocument, { invoice, logoSrc: null, signatureSrc: null }) as ReactElement<DocumentProps>);

  it("renders a tax invoice to a PDF", async () => {
    const pdf = await render(base);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  }, 20_000);

  it("renders a plain, voided invoice with notes and a payment", async () => {
    const pdf = await render({
      ...base,
      document_type: "invoice",
      gst: null,
      status: "void",
      void_reason: "Wrong customer",
      notes: "Thank you for your business.",
      paid_amount: "500.00",
      balance_due: "680.00",
      payment_status: "partial",
    });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  }, 20_000);
});
