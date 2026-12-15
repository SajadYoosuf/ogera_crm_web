/**
 * QuotePDFDocument — the printable quotation.
 *
 * Layout mirrors the reference design:
 *   • Header: "QUOTATION" title on left, company name + logo box on right
 *   • Two-column "Quotation By" / "Quotation To" section
 *   • Place of Supply row
 *   • Line items table with brand-green header
 *   • Totals block: Sub Total → Discount → Grand Total
 *   • Amount in words
 *   • Terms & Conditions (from quote.notes)
 *   • Authorized Signature (blank box — variable coming later)
 *
 * Built-in Helvetica has no ₹ glyph; money uses "Rs." with Indian grouping.
 * Rendered server-side by /api/quotations/[id]/pdf with @react-pdf/renderer.
 */

import { Document, Image, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { QuotationResponse } from "../types";

/** Subset of the company profile passed from the PDF route. */
export type CompanyInfo = {
  company_name: string;
  company_logo_url?: string | null;
  company_signature_url?: string | null;
  address?: string | null;
  pan?: string | null;
  phone?: string | null;
  email?: string | null;
};

const GREEN = "#0E4D3A";
const GREEN_LIGHT = "#E6F2EC";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const WHITE = "#FFFFFF";

const s = StyleSheet.create({
  page: {
    paddingHorizontal: 36,
    paddingTop: 36,
    paddingBottom: 48,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: INK,
    backgroundColor: WHITE,
  },

  /* ── Header ── */
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  titleBlock: { flexDirection: "column" },
  titleText: {
    fontSize: 26,
    fontFamily: "Helvetica-Bold",
    color: GREEN,
    letterSpacing: 1,
  },
  quoteNoText: { fontSize: 10, color: MUTED, marginTop: 3 },
  dateText: { fontSize: 9, color: MUTED, marginTop: 2 },

  /* Company block (right of header) */
  companyBlock: { alignItems: "flex-end" },
  companyName: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: INK,
    marginBottom: 6,
  },
  /* Actual logo image */
  logoImage: { width: 80, height: 48, objectFit: "contain" },
  /* Fallback placeholder when no logo is set */
  logoBox: {
    width: 80,
    height: 48,
    borderWidth: 1,
    borderColor: RULE,
    borderRadius: 4,
    backgroundColor: GREEN_LIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  logoPlaceholder: { fontSize: 7, color: MUTED },

  /* ── Address grid ── */
  addressRow: {
    flexDirection: "row",
    marginBottom: 14,
    gap: 16,
  },
  addressCol: {
    flex: 1,
    padding: 10,
    borderWidth: 1,
    borderColor: RULE,
    borderRadius: 4,
    backgroundColor: GREEN_LIGHT,
  },
  addressLabel: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: GREEN,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  addressName: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: INK,
    marginBottom: 3,
  },
  addressDetail: { fontSize: 8.5, color: MUTED, marginBottom: 2 },

  /* ── Supply info row ── */
  supplyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: RULE,
    borderRadius: 4,
    backgroundColor: "#F9FAFB",
    marginBottom: 14,
  },
  supplyLabel: { fontSize: 8, color: MUTED },
  supplyValue: { fontSize: 8, fontFamily: "Helvetica-Bold", color: INK },

  /* ── Items table ── */
  tableHeader: {
    flexDirection: "row",
    backgroundColor: GREEN,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 3,
    marginBottom: 0,
  },
  tableHeaderText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: WHITE,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: RULE,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  tableRowAlt: { backgroundColor: "#F9FAFB" },

  colNo: { width: 24 },
  colProduct: { flex: 1 },
  colQty: { width: 36, textAlign: "right" },
  colRate: { width: 72, textAlign: "right" },
  colDiscount: { width: 60, textAlign: "right" },
  colAmount: { width: 72, textAlign: "right" },

  cellText: { fontSize: 9, color: INK },
  cellMuted: { fontSize: 9, color: MUTED },

  /* ── Totals ── */
  totalsSection: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 10,
    marginBottom: 10,
  },
  totalsBox: { width: 220 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  totalLabel: { fontSize: 9, color: MUTED },
  totalValue: { fontSize: 9, color: INK },
  discountValue: { fontSize: 9, color: "#B42323" },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
    paddingVertical: 7,
    paddingHorizontal: 8,
    backgroundColor: GREEN,
    borderRadius: 4,
  },
  grandLabel: { fontSize: 10, fontFamily: "Helvetica-Bold", color: WHITE },
  grandValue: { fontSize: 10, fontFamily: "Helvetica-Bold", color: WHITE },

  /* ── Words ── */
  amountWords: {
    fontSize: 8.5,
    color: MUTED,
    marginBottom: 14,
    textAlign: "right",
  },

  /* ── Terms ── */
  termsSection: { marginTop: 14, marginBottom: 14 },
  termsTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: INK,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: RULE,
    paddingBottom: 4,
  },
  termsText: { fontSize: 8.5, color: MUTED, lineHeight: 1.5 },

  /* ── Signature ── */
  signatureSection: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 20,
  },
  signatureBox: {
    width: 180,
    borderTopWidth: 1,
    borderTopColor: INK,
    paddingTop: 6,
    alignItems: "center",
  },
  signatureLabel: {
    fontSize: 8.5,
    color: MUTED,
    fontFamily: "Helvetica-Bold",
  },
  signatureSpace: {
    height: 48,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  signatureImage: { width: 160, height: 44, objectFit: "contain" },

  /* ── Footer ── */
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    fontSize: 7.5,
    color: MUTED,
    textAlign: "center",
    borderTopWidth: 1,
    borderTopColor: RULE,
    paddingTop: 6,
  },
});

/** Decimal string or number → "Rs. 1,23,456.00" (Indian grouping). */
function money(v: string | number | null | undefined): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "Rs. 0.00";
  return `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** YYYY-MM-DD or ISO datetime → "14 Jan 2026". */
function formatDate(v: string | null | undefined): string {
  if (!v) return "—";
  const d = v.includes("T") ? new Date(v) : new Date(`${v}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Convert a number to words (Indian system, up to crores).
 * Returns e.g. "Ninety-Five Thousand Nine Hundred Fifty Only".
 */
function amountInWords(amount: string | number | null | undefined): string {
  const n = Math.round(Number(amount ?? 0) * 100) / 100;
  if (!Number.isFinite(n) || n <= 0) return "Zero Rupees Only";

  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function twoDigits(n: number): string {
    if (n < 20) return ones[n] ?? "";
    return `${tens[Math.floor(n / 10)]}${n % 10 !== 0 ? `-${ones[n % 10]}` : ""}`;
  }

  function threeDigits(n: number): string {
    if (n >= 100) {
      const h = Math.floor(n / 100);
      const r = n % 100;
      return `${ones[h]} Hundred${r > 0 ? ` ${twoDigits(r)}` : ""}`;
    }
    return twoDigits(n);
  }

  const rupees = Math.floor(n);
  const paise = Math.round((n - rupees) * 100);

  let parts: string[] = [];
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const rem = rupees % 1000;

  if (crore > 0) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${threeDigits(thousand)} Thousand`);
  if (rem > 0) parts.push(threeDigits(rem));

  let result = parts.join(" ");
  if (!result) result = "Zero";
  result += ` Rupees`;
  if (paise > 0) result += ` and ${twoDigits(paise)} Paise`;
  result += " Only";
  return result;
}

type Props = {
  quote: QuotationResponse;
  company?: CompanyInfo | null;
  /** Base64 data URI for the company logo, resolved by the PDF route. */
  logoSrc?: string | null;
  /** Base64 data URI for the authorized signature, resolved by the PDF route. */
  signatureSrc?: string | null;
};

export function QuotePDFDocument({ quote, company, logoSrc, signatureSrc }: Props) {
  const discountTotal = Number(quote.discount_total ?? 0);
  const companyName = company?.company_name ?? "Ogera";

  return (
    <Document title={`Quotation ${quote.quote_no}`} author="Ogera CRM">
      <Page size="A4" style={s.page}>

        {/* ── Header ── */}
        <View style={s.header}>
          <View style={s.titleBlock}>
            <Text style={s.titleText}>QUOTATION</Text>
            <Text style={s.quoteNoText}>Quotation# {quote.quote_no}</Text>
            <Text style={s.dateText}>Date: {formatDate(quote.created_at)}</Text>
          </View>
          <View style={s.companyBlock}>
            <Text style={s.companyName}>{companyName}</Text>
            {logoSrc ? (
              <Image src={logoSrc} style={s.logoImage} />
            ) : (
              <View style={s.logoBox}>
                <Text style={s.logoPlaceholder}>Company Logo</Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Address grid ── */}
        <View style={s.addressRow}>
          <View style={s.addressCol}>
            <Text style={s.addressLabel}>Quotation By</Text>
            <Text style={s.addressName}>{companyName}</Text>
            {company?.address ? <Text style={s.addressDetail}>{company.address}</Text> : null}
            {quote.gst ? <Text style={s.addressDetail}>GSTIN: {quote.gst.gstin}</Text> : null}
            {company?.pan ? <Text style={s.addressDetail}>PAN: {company.pan}</Text> : null}
            {company?.phone ? <Text style={s.addressDetail}>{company.phone}</Text> : null}
            {company?.email ? <Text style={s.addressDetail}>{company.email}</Text> : null}
          </View>
          <View style={s.addressCol}>
            <Text style={s.addressLabel}>Quotation To</Text>
            <Text style={s.addressName}>{quote.contact_name}</Text>
            {quote.valid_until ? (
              <Text style={s.addressDetail}>Valid until: {formatDate(quote.valid_until)}</Text>
            ) : null}
          </View>
        </View>

        {/* ── Supply row ── */}
        <View style={s.supplyRow}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Text style={s.supplyLabel}>Prepared by: </Text>
            <Text style={s.supplyValue}>{quote.created_by_name}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Text style={s.supplyLabel}>Status: </Text>
            <Text style={s.supplyValue}>{quote.status.charAt(0).toUpperCase() + quote.status.slice(1)}</Text>
          </View>
        </View>

        {/* ── Items table ── */}
        <View style={s.tableHeader}>
          <Text style={[s.colNo, s.tableHeaderText]}>#</Text>
          <Text style={[s.colProduct, s.tableHeaderText]}>Item Description</Text>
          <Text style={[s.colQty, s.tableHeaderText]}>Qty</Text>
          <Text style={[s.colRate, s.tableHeaderText]}>Rate</Text>
          <Text style={[s.colDiscount, s.tableHeaderText]}>Discount</Text>
          <Text style={[s.colAmount, s.tableHeaderText]}>Amount</Text>
        </View>

        {quote.items.map((item, idx) => (
          <View key={item.id} style={[s.tableRow, idx % 2 === 1 ? s.tableRowAlt : {}]} wrap={false}>
            <Text style={[s.colNo, s.cellMuted]}>{idx + 1}.</Text>
            <Text style={[s.colProduct, s.cellText]}>
              {item.product_name}
              {quote.gst && item.gst_rate ? `\n${item.hsn_code ? `HSN ${item.hsn_code} · ` : ""}GST ${Number(item.gst_rate)}%` : ""}
            </Text>
            <Text style={[s.colQty, s.cellText]}>{String(item.quantity)}</Text>
            <Text style={[s.colRate, s.cellText]}>{money(item.unit_price)}</Text>
            <Text style={[s.colDiscount, s.cellMuted]}>
              {Number(item.discount) > 0 ? `- ${money(item.discount)}` : "—"}
            </Text>
            <Text style={[s.colAmount, s.cellText]}>{money(item.line_total)}</Text>
          </View>
        ))}

        {/* ── Totals ── */}
        <View style={s.totalsSection}>
          <View style={s.totalsBox}>
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Sub Total</Text>
              <Text style={s.totalValue}>{money(quote.subtotal)}</Text>
            </View>
            {discountTotal > 0 && (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Discount</Text>
                <Text style={s.discountValue}>- {money(quote.discount_total)}</Text>
              </View>
            )}
            {quote.gst ? (
              <>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>Taxable value</Text>
                  <Text style={s.totalValue}>{money(quote.gst.taxable_total)}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>CGST (included)</Text>
                  <Text style={s.totalValue}>{money(quote.gst.cgst_total)}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>SGST (included)</Text>
                  <Text style={s.totalValue}>{money(quote.gst.sgst_total)}</Text>
                </View>
              </>
            ) : null}
            <View style={s.grandRow}>
              <Text style={s.grandLabel}>Total</Text>
              <Text style={s.grandValue}>{money(quote.total_amount)}</Text>
            </View>
          </View>
        </View>

        {/* ── Amount in words ── */}
        <Text style={s.amountWords}>
          Total in words: {amountInWords(quote.total_amount)}
        </Text>

        {quote.gst ? (
          <Text style={s.amountWords}>
            Prices include GST ({quote.gst.rates.map((r) => `${Number(r.rate)}%`).join(", ")}). Supply within the state (CGST + SGST).
          </Text>
        ) : null}

        {/* ── Terms & Conditions ── */}
        {quote.notes ? (
          <View style={s.termsSection}>
            <Text style={s.termsTitle}>Terms &amp; Conditions</Text>
            <Text style={s.termsText}>{quote.notes}</Text>
          </View>
        ) : null}

        {/* ── Authorized Signature ── */}
        <View style={s.signatureSection}>
          <View style={s.signatureBox}>
            <View style={s.signatureSpace}>
              {signatureSrc ? (
                <Image src={signatureSrc} style={s.signatureImage} />
              ) : null}
            </View>
            <Text style={s.signatureLabel}>Authorized Signature</Text>
          </View>
        </View>

        {/* ── Footer ── */}
        <Text style={s.footer} fixed>
          {quote.quote_no}
          {company?.phone ? ` · ${company.phone}` : ""}
          {company?.email ? ` · ${company.email}` : ""}
          {!company?.phone && !company?.email ? " · Generated by Ogera CRM" : ""}
        </Text>
      </Page>
    </Document>
  );
}
