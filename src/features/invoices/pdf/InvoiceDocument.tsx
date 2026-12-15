/**
 * InvoiceDocument — the printable invoice, modelled on features/quotations/pdf/QuotePDFDocument.tsx.
 *
 *   • Header: INVOICE or TAX INVOICE, number, issue and due dates; company name and logo on the right
 *   • "Billed By" (company, GSTIN, PAN) and "Billed To" (customer, address, GSTIN) blocks
 *   • Reference row: sale number, branch, place of supply
 *   • Items table; a tax invoice adds HSN and GST rate columns
 *   • GST breakup by rate (taxable value, CGST, SGST) for a tax invoice
 *   • Totals, amount in words, paid and balance
 *   • Notes, authorised signature, and a VOID stamp when the invoice was voided
 *
 * Rendered server-side by /api/invoices/[id]/pdf with @react-pdf/renderer. Only issued and voided invoices get a PDF.
 */

import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { InvoiceDetail } from "../types";
import { amountInWords, gstRateLabel, halfRateLabel, invoiceTitle, pdfDate, pdfMoney } from "./invoicePdf";

const GREEN = "#0E4D3A";
const GREEN_LIGHT = "#E6F2EC";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const WHITE = "#FFFFFF";
const RED = "#B42323";

const s = StyleSheet.create({
  page: { paddingHorizontal: 36, paddingTop: 36, paddingBottom: 48, fontSize: 9, fontFamily: "Helvetica", color: INK, backgroundColor: WHITE },

  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  titleBlock: { flexDirection: "column" },
  titleText: { fontSize: 24, fontFamily: "Helvetica-Bold", color: GREEN, letterSpacing: 1 },
  metaText: { fontSize: 9, color: MUTED, marginTop: 2 },
  metaStrong: { fontSize: 10, color: INK, fontFamily: "Helvetica-Bold", marginTop: 4 },

  companyBlock: { alignItems: "flex-end", maxWidth: 220 },
  companyName: { fontSize: 14, fontFamily: "Helvetica-Bold", color: INK, marginBottom: 6, textAlign: "right" },
  logoImage: { width: 80, height: 48, objectFit: "contain" },

  addressRow: { flexDirection: "row", marginBottom: 14, gap: 16 },
  addressCol: { flex: 1, padding: 10, borderWidth: 1, borderColor: RULE, borderRadius: 4, backgroundColor: GREEN_LIGHT },
  addressLabel: { fontSize: 7, fontFamily: "Helvetica-Bold", color: GREEN, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 5 },
  addressName: { fontSize: 10, fontFamily: "Helvetica-Bold", color: INK, marginBottom: 3 },
  addressDetail: { fontSize: 8.5, color: MUTED, marginBottom: 2 },
  addressStrong: { fontSize: 8.5, color: INK, fontFamily: "Helvetica-Bold", marginBottom: 2 },

  refRow: {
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
  refLabel: { fontSize: 8, color: MUTED },
  refValue: { fontSize: 8, fontFamily: "Helvetica-Bold", color: INK },

  tableHeader: { flexDirection: "row", backgroundColor: GREEN, paddingVertical: 7, paddingHorizontal: 6, borderRadius: 3 },
  tableHeaderText: { fontFamily: "Helvetica-Bold", fontSize: 8, color: WHITE },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: RULE, paddingVertical: 6, paddingHorizontal: 6 },
  tableRowAlt: { backgroundColor: "#F9FAFB" },
  tableFootRow: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: INK },

  colNo: { width: 20 },
  colProduct: { flex: 1, paddingRight: 4 },
  colHsn: { width: 46 },
  colQty: { width: 32, textAlign: "right" },
  colRate: { width: 66, textAlign: "right" },
  colDiscount: { width: 56, textAlign: "right" },
  colGst: { width: 34, textAlign: "right" },
  colAmount: { width: 70, textAlign: "right" },

  colGstRate: { flex: 1 },
  colGstMoney: { width: 90, textAlign: "right" },

  cellText: { fontSize: 8.5, color: INK },
  cellMuted: { fontSize: 8.5, color: MUTED },
  cellBold: { fontSize: 8.5, color: INK, fontFamily: "Helvetica-Bold" },

  sectionTitle: { fontSize: 9, fontFamily: "Helvetica-Bold", color: INK, marginTop: 14, marginBottom: 6 },
  sectionHint: { fontSize: 7.5, color: MUTED, marginBottom: 6 },

  totalsSection: { flexDirection: "row", justifyContent: "flex-end", marginTop: 10, marginBottom: 6 },
  totalsBox: { width: 230 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingHorizontal: 8 },
  totalLabel: { fontSize: 9, color: MUTED },
  totalValue: { fontSize: 9, color: INK },
  discountValue: { fontSize: 9, color: RED },
  grandRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4, paddingVertical: 7, paddingHorizontal: 8, backgroundColor: GREEN, borderRadius: 4 },
  grandLabel: { fontSize: 10, fontFamily: "Helvetica-Bold", color: WHITE },
  grandValue: { fontSize: 10, fontFamily: "Helvetica-Bold", color: WHITE },
  balanceValue: { fontSize: 9.5, fontFamily: "Helvetica-Bold", color: RED },
  settledValue: { fontSize: 9.5, fontFamily: "Helvetica-Bold", color: GREEN },

  amountWords: { fontSize: 8.5, color: MUTED, marginBottom: 10, textAlign: "right" },

  notesSection: { marginTop: 10, marginBottom: 10 },
  notesTitle: { fontSize: 9, fontFamily: "Helvetica-Bold", color: INK, marginBottom: 6, borderBottomWidth: 1, borderBottomColor: RULE, paddingBottom: 4 },
  notesText: { fontSize: 8.5, color: MUTED, lineHeight: 1.5 },

  signatureSection: { flexDirection: "row", justifyContent: "flex-end", marginTop: 20 },
  signatureBox: { width: 180, borderTopWidth: 1, borderTopColor: INK, paddingTop: 6, alignItems: "center" },
  signatureFor: { fontSize: 8, color: MUTED, marginBottom: 2 },
  signatureLabel: { fontSize: 8.5, color: MUTED, fontFamily: "Helvetica-Bold" },
  signatureSpace: { height: 48, width: "100%", justifyContent: "center", alignItems: "center" },
  signatureImage: { width: 160, height: 44, objectFit: "contain" },

  voidStamp: {
    position: "absolute",
    top: 300,
    left: 120,
    fontSize: 96,
    fontFamily: "Helvetica-Bold",
    color: RED,
    opacity: 0.18,
    transform: "rotate(-30deg)",
  },
  voidNote: { fontSize: 9, color: RED, fontFamily: "Helvetica-Bold", marginBottom: 10 },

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

type Props = {
  invoice: InvoiceDetail;
  /** Base64 data URI for the company logo, resolved by the PDF route. */
  logoSrc?: string | null;
  /** Base64 data URI for the authorised signature, resolved by the PDF route. */
  signatureSrc?: string | null;
};

export function InvoiceDocument({ invoice, logoSrc, signatureSrc }: Props) {
  const isTax = invoice.document_type === "tax_invoice";
  const title = invoiceTitle(invoice);
  const number = invoice.invoice_no ?? "Draft";
  const company = invoice.company;
  const discountTotal = Number(invoice.discount_total ?? 0);
  const paid = Number(invoice.paid_amount ?? 0);
  const balance = Number(invoice.balance_due ?? 0);
  const isVoid = invoice.status === "void";

  return (
    <Document title={`${title} ${number}`} author={company.name || "Ogera CRM"}>
      <Page size="A4" style={s.page}>
        {isVoid ? <Text style={s.voidStamp} fixed>VOID</Text> : null}

        {/* ── Header ── */}
        <View style={s.header}>
          <View style={s.titleBlock}>
            <Text style={s.titleText}>{title}</Text>
            <Text style={s.metaStrong}>Invoice# {number}</Text>
            <Text style={s.metaText}>Invoice date: {pdfDate(invoice.issue_date)}</Text>
            {invoice.due_date ? <Text style={s.metaText}>Due date: {pdfDate(invoice.due_date)}</Text> : null}
          </View>
          <View style={s.companyBlock}>
            <Text style={s.companyName}>{company.name}</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
            {logoSrc ? <Image src={logoSrc} style={s.logoImage} /> : null}
          </View>
        </View>

        {isVoid ? (
          <Text style={s.voidNote}>This invoice has been voided{invoice.void_reason ? `: ${invoice.void_reason}` : "."}</Text>
        ) : null}

        {/* ── Billed by / billed to ── */}
        <View style={s.addressRow}>
          <View style={s.addressCol}>
            <Text style={s.addressLabel}>Billed By</Text>
            <Text style={s.addressName}>{company.name}</Text>
            {company.address ? <Text style={s.addressDetail}>{company.address}</Text> : null}
            {company.gstin ? <Text style={s.addressStrong}>GSTIN: {company.gstin}</Text> : null}
            {company.pan ? <Text style={s.addressDetail}>PAN: {company.pan}</Text> : null}
            {company.phone ? <Text style={s.addressDetail}>{company.phone}</Text> : null}
            {company.email ? <Text style={s.addressDetail}>{company.email}</Text> : null}
          </View>
          <View style={s.addressCol}>
            <Text style={s.addressLabel}>Billed To</Text>
            <Text style={s.addressName}>{invoice.customer.name ?? "Customer"}</Text>
            {invoice.customer.address ? <Text style={s.addressDetail}>{invoice.customer.address}</Text> : null}
            {invoice.customer.phone ? <Text style={s.addressDetail}>{invoice.customer.phone}</Text> : null}
            {invoice.customer_gstin ? <Text style={s.addressStrong}>GSTIN: {invoice.customer_gstin}</Text> : null}
          </View>
        </View>

        {/* ── Reference row ── */}
        <View style={s.refRow}>
          <View style={{ flexDirection: "row", gap: 4 }}>
            <Text style={s.refLabel}>Sale no.:</Text>
            <Text style={s.refValue}>{invoice.sale.sale_no}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 4 }}>
            <Text style={s.refLabel}>Branch:</Text>
            <Text style={s.refValue}>{invoice.branch.name ?? "—"}</Text>
          </View>
          {isTax ? (
            <View style={{ flexDirection: "row", gap: 4 }}>
              <Text style={s.refLabel}>Supply:</Text>
              <Text style={s.refValue}>{invoice.gst?.supply === "inter_state" ? "Inter-state" : "Intra-state"}</Text>
            </View>
          ) : null}
        </View>

        {/* ── Items ── */}
        <View style={s.tableHeader}>
          <Text style={[s.colNo, s.tableHeaderText]}>#</Text>
          <Text style={[s.colProduct, s.tableHeaderText]}>Item Description</Text>
          {isTax ? <Text style={[s.colHsn, s.tableHeaderText]}>HSN</Text> : null}
          <Text style={[s.colQty, s.tableHeaderText]}>Qty</Text>
          <Text style={[s.colRate, s.tableHeaderText]}>Rate</Text>
          <Text style={[s.colDiscount, s.tableHeaderText]}>Discount</Text>
          {isTax ? <Text style={[s.colGst, s.tableHeaderText]}>GST</Text> : null}
          <Text style={[s.colAmount, s.tableHeaderText]}>Amount</Text>
        </View>
        {invoice.items.map((item, idx) => (
          <View key={item.id} style={[s.tableRow, idx % 2 === 1 ? s.tableRowAlt : {}]} wrap={false}>
            <Text style={[s.colNo, s.cellMuted]}>{idx + 1}.</Text>
            <Text style={[s.colProduct, s.cellText]}>{item.product_name}</Text>
            {isTax ? <Text style={[s.colHsn, s.cellMuted]}>{item.hsn_code ?? "—"}</Text> : null}
            <Text style={[s.colQty, s.cellText]}>{String(Number(item.quantity))}</Text>
            <Text style={[s.colRate, s.cellText]}>{pdfMoney(item.unit_price)}</Text>
            <Text style={[s.colDiscount, s.cellMuted]}>{Number(item.discount) > 0 ? `- ${pdfMoney(item.discount)}` : "—"}</Text>
            {isTax ? <Text style={[s.colGst, s.cellMuted]}>{gstRateLabel(item.gst_rate)}</Text> : null}
            <Text style={[s.colAmount, s.cellText]}>{pdfMoney(item.line_total)}</Text>
          </View>
        ))}

        {/* ── GST breakup ── */}
        {isTax && invoice.gst ? (
          <View wrap={false}>
            <Text style={s.sectionTitle}>GST Summary</Text>
            <Text style={s.sectionHint}>Prices include GST. Tax is split equally into CGST and SGST.</Text>
            <View style={s.tableHeader}>
              <Text style={[s.colGstRate, s.tableHeaderText]}>GST rate</Text>
              <Text style={[s.colGstMoney, s.tableHeaderText]}>Taxable value</Text>
              <Text style={[s.colGstMoney, s.tableHeaderText]}>CGST</Text>
              <Text style={[s.colGstMoney, s.tableHeaderText]}>SGST</Text>
            </View>
            {invoice.gst.rates.map((row) => (
              <View key={row.rate} style={s.tableRow}>
                <Text style={[s.colGstRate, s.cellText]}>{gstRateLabel(row.rate)}</Text>
                <Text style={[s.colGstMoney, s.cellText]}>{pdfMoney(row.taxable_value)}</Text>
                <Text style={[s.colGstMoney, s.cellText]}>{`${pdfMoney(row.cgst)} (${halfRateLabel(row.rate)})`}</Text>
                <Text style={[s.colGstMoney, s.cellText]}>{`${pdfMoney(row.sgst)} (${halfRateLabel(row.rate)})`}</Text>
              </View>
            ))}
            <View style={s.tableFootRow}>
              <Text style={[s.colGstRate, s.cellBold]}>Total</Text>
              <Text style={[s.colGstMoney, s.cellBold]}>{pdfMoney(invoice.gst.taxable_total)}</Text>
              <Text style={[s.colGstMoney, s.cellBold]}>{pdfMoney(invoice.gst.cgst_total)}</Text>
              <Text style={[s.colGstMoney, s.cellBold]}>{pdfMoney(invoice.gst.sgst_total)}</Text>
            </View>
          </View>
        ) : null}

        {/* ── Totals ── */}
        <View style={s.totalsSection} wrap={false}>
          <View style={s.totalsBox}>
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Sub Total</Text>
              <Text style={s.totalValue}>{pdfMoney(invoice.subtotal)}</Text>
            </View>
            {discountTotal > 0 ? (
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Discount</Text>
                <Text style={s.discountValue}>- {pdfMoney(invoice.discount_total)}</Text>
              </View>
            ) : null}
            {isTax && invoice.gst ? (
              <>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>Taxable value</Text>
                  <Text style={s.totalValue}>{pdfMoney(invoice.gst.taxable_total)}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>CGST</Text>
                  <Text style={s.totalValue}>{pdfMoney(invoice.gst.cgst_total)}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>SGST</Text>
                  <Text style={s.totalValue}>{pdfMoney(invoice.gst.sgst_total)}</Text>
                </View>
              </>
            ) : null}
            <View style={s.grandRow}>
              <Text style={s.grandLabel}>Total</Text>
              <Text style={s.grandValue}>{pdfMoney(invoice.total_amount)}</Text>
            </View>
            {!isVoid ? (
              <>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>Paid</Text>
                  <Text style={s.totalValue}>{pdfMoney(paid)}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>{balance > 0 ? "Balance due" : "Balance"}</Text>
                  <Text style={balance > 0 ? s.balanceValue : s.settledValue}>{balance > 0 ? pdfMoney(balance) : "Paid in full"}</Text>
                </View>
              </>
            ) : null}
          </View>
        </View>

        <Text style={s.amountWords}>Total in words: {amountInWords(invoice.total_amount)}</Text>

        {/* ── Notes ── */}
        {invoice.notes ? (
          <View style={s.notesSection}>
            <Text style={s.notesTitle}>Notes</Text>
            <Text style={s.notesText}>{invoice.notes}</Text>
          </View>
        ) : null}

        {/* ── Authorised signature ── */}
        <View style={s.signatureSection} wrap={false}>
          <View style={{ alignItems: "center" }}>
            <Text style={s.signatureFor}>For {company.name}</Text>
            <View style={s.signatureSpace}>
              {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
              {signatureSrc ? <Image src={signatureSrc} style={s.signatureImage} /> : null}
            </View>
            <View style={s.signatureBox}>
              <Text style={s.signatureLabel}>Authorised Signatory</Text>
            </View>
          </View>
        </View>

        {/* ── Footer ── */}
        <Text style={s.footer} fixed>
          {title} {number}
          {company.phone ? ` · ${company.phone}` : ""}
          {company.email ? ` · ${company.email}` : ""}
          {!company.phone && !company.email ? " · Generated by Ogera CRM" : ""}
        </Text>
      </Page>
    </Document>
  );
}
