/**
 * SaleBillDocument — the printable bill for one sale.
 *
 * Two forms from the same data (decided by the server, see backend services/sale_bill_service.py):
 *   • "bill"         Plain bill / receipt: items, discount, total, payments, balance.
 *   • "tax_invoice"  Company has a GSTIN and the lines carry a GST rate. Adds HSN, taxable value,
 *                    CGST and SGST per line and a tax summary. Prices already include GST, so the
 *                    grand total is the same number staff saw on the sale.
 *
 * Built-in Helvetica has no rupee glyph, so money is "Rs." with Indian digit grouping.
 * Rendered server-side by /api/sales/[id]/pdf with @react-pdf/renderer.
 */

import { Document, Image, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { pdfAmount, pdfAmountInWords, pdfDate, pdfMoney } from "@/lib/pdf-format";
import type { SaleBill } from "../bill/types";

const GREEN = "#0E4D3A";
const GREEN_LIGHT = "#E6F2EC";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const WHITE = "#FFFFFF";
const DANGER = "#B42323";

const METHOD_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer", other: "Other" };
const STATUS_LABEL: Record<string, string> = { paid: "PAID", partial: "PART PAID", unpaid: "UNPAID" };

const s = StyleSheet.create({
  page: { paddingHorizontal: 36, paddingTop: 36, paddingBottom: 56, fontSize: 9, fontFamily: "Helvetica", color: INK, backgroundColor: WHITE },
  watermark: { position: "absolute", top: 330, left: 60, fontSize: 80, fontFamily: "Helvetica-Bold", color: "#F6E1E1", transform: "rotate(-28deg)" },

  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  title: { fontSize: 22, fontFamily: "Helvetica-Bold", color: GREEN, letterSpacing: 0.5 },
  meta: { fontSize: 9, color: MUTED, marginTop: 3 },
  companyBlock: { alignItems: "flex-end", maxWidth: 260 },
  companyName: { fontSize: 13, fontFamily: "Helvetica-Bold", marginBottom: 4, textAlign: "right" },
  companyLine: { fontSize: 8.5, color: MUTED, textAlign: "right", marginBottom: 1 },
  logo: { width: 80, height: 44, objectFit: "contain", marginBottom: 6 },

  partyRow: { flexDirection: "row", gap: 14, marginBottom: 12 },
  party: { flex: 1, padding: 10, borderWidth: 1, borderColor: RULE, borderRadius: 4, backgroundColor: GREEN_LIGHT },
  partyLabel: { fontSize: 7, fontFamily: "Helvetica-Bold", color: GREEN, marginBottom: 5 },
  partyName: { fontSize: 10, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  partyLine: { fontSize: 8.5, color: MUTED, marginBottom: 2 },

  tHead: { flexDirection: "row", backgroundColor: GREEN, paddingVertical: 6, paddingHorizontal: 5, borderRadius: 3 },
  tHeadText: { fontFamily: "Helvetica-Bold", fontSize: 7.5, color: WHITE },
  tRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: RULE, paddingVertical: 5, paddingHorizontal: 5 },
  tRowAlt: { backgroundColor: "#F9FAFB" },
  cell: { fontSize: 8.5, color: INK },
  cellMuted: { fontSize: 7.5, color: MUTED, marginTop: 1 },
  right: { textAlign: "right" },

  totalsWrap: { flexDirection: "row", justifyContent: "flex-end", marginTop: 10 },
  totals: { width: 230 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5, paddingHorizontal: 8 },
  totalLabel: { fontSize: 9, color: MUTED },
  totalValue: { fontSize: 9, color: INK },
  grand: { flexDirection: "row", justifyContent: "space-between", marginTop: 4, paddingVertical: 7, paddingHorizontal: 8, backgroundColor: GREEN, borderRadius: 4 },
  grandText: { fontSize: 10, fontFamily: "Helvetica-Bold", color: WHITE },
  words: { fontSize: 8.5, color: MUTED, textAlign: "right", marginTop: 6 },

  sectionTitle: { fontSize: 9, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 5, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: RULE },
  payRow: { flexDirection: "row", paddingVertical: 3, paddingHorizontal: 5 },
  stamp: { alignSelf: "flex-end", marginTop: 8, paddingVertical: 3, paddingHorizontal: 9, borderWidth: 1.5, borderRadius: 3, fontSize: 10, fontFamily: "Helvetica-Bold" },

  taxHead: { flexDirection: "row", backgroundColor: GREEN_LIGHT, paddingVertical: 4, paddingHorizontal: 5 },
  note: { fontSize: 8, color: MUTED, lineHeight: 1.5 },

  signRow: { flexDirection: "row", justifyContent: "flex-end", marginTop: 18 },
  signBox: { width: 170, alignItems: "center" },
  signLine: { width: "100%", borderTopWidth: 1, borderTopColor: INK, paddingTop: 5, alignItems: "center" },
  signImage: { width: 150, height: 40, objectFit: "contain", marginBottom: 4 },
  signLabel: { fontSize: 8.5, color: MUTED, fontFamily: "Helvetica-Bold" },

  footer: { position: "absolute", bottom: 20, left: 36, right: 36, fontSize: 7.5, color: MUTED, textAlign: "center", borderTopWidth: 1, borderTopColor: RULE, paddingTop: 6 },
});

// Column widths (points). The item column takes whatever is left of the 523pt text width.
const W_NO = 18;
const PLAIN = { qty: 34, rate: 70, discount: 64, amount: 78 };
const TAX = { qty: 24, rate: 62, taxable: 62, pct: 28, cgst: 52, sgst: 52, amount: 66 };

type Props = {
  bill: SaleBill;
  /** Base64 data URIs resolved by the route, so react-pdf needs no second fetch. */
  logoSrc?: string | null;
  signatureSrc?: string | null;
};

export function SaleBillDocument({ bill, logoSrc, signatureSrc }: Props) {
  const tax = bill.document_type === "tax_invoice";
  const cancelled = bill.order_status === "cancelled";
  const { company } = bill;
  const discountTotal = Number(bill.discount_total);
  const balance = Number(bill.balance_due);
  const title = tax ? "TAX INVOICE" : "BILL";
  const stampColor = bill.payment_status === "paid" ? GREEN : bill.payment_status === "partial" ? "#A05A00" : DANGER;

  return (
    <Document title={`${title} ${bill.sale_no}`} author={company.name || "Ogera CRM"}>
      <Page size="A4" style={s.page}>
        {cancelled && <Text style={s.watermark} fixed>CANCELLED</Text>}

        <View style={s.header}>
          <View>
            <Text style={s.title}>{title}</Text>
            <Text style={s.meta}>{tax ? "Invoice" : "Bill"} No: {bill.sale_no}</Text>
            <Text style={s.meta}>Date: {pdfDate(bill.sold_at)}</Text>
            {bill.branch.name ? <Text style={s.meta}>Branch: {bill.branch.name}</Text> : null}
          </View>
          <View style={s.companyBlock}>
            {logoSrc ? <Image src={logoSrc} style={s.logo} /> : null}
            <Text style={s.companyName}>{company.name}</Text>
            {company.address ? <Text style={s.companyLine}>{company.address}</Text> : null}
            {company.phone ? <Text style={s.companyLine}>{company.phone}</Text> : null}
            {company.email ? <Text style={s.companyLine}>{company.email}</Text> : null}
            {tax && company.gstin ? <Text style={[s.companyLine, { fontFamily: "Helvetica-Bold", color: INK }]}>GSTIN: {company.gstin}</Text> : null}
            {company.pan ? <Text style={s.companyLine}>PAN: {company.pan}</Text> : null}
          </View>
        </View>

        <View style={s.partyRow}>
          <View style={s.party}>
            <Text style={s.partyLabel}>BILL TO</Text>
            <Text style={s.partyName}>{bill.customer.name || bill.customer.phone}</Text>
            {bill.customer.name ? <Text style={s.partyLine}>{bill.customer.phone}</Text> : null}
            {bill.customer.address ? <Text style={s.partyLine}>{bill.customer.address}</Text> : null}
          </View>
          <View style={s.party}>
            <Text style={s.partyLabel}>PAYMENT</Text>
            <Text style={s.partyName}>{STATUS_LABEL[bill.payment_status] ?? bill.payment_status}</Text>
            <Text style={s.partyLine}>Paid {pdfMoney(bill.paid_amount)}</Text>
            <Text style={s.partyLine}>Balance {pdfMoney(bill.balance_due)}</Text>
          </View>
        </View>

        {/* ── Items ── */}
        {tax ? <Text style={[s.cellMuted, s.right, { marginBottom: 3 }]}>All amounts in Rs. Rates and amounts include GST.</Text> : null}
        <View style={s.tHead} fixed>
          <Text style={[{ width: W_NO }, s.tHeadText]}>#</Text>
          <Text style={[{ flex: 1 }, s.tHeadText]}>Item</Text>
          {tax ? (
            <>
              <Text style={[{ width: TAX.qty }, s.tHeadText, s.right]}>Qty</Text>
              <Text style={[{ width: TAX.rate }, s.tHeadText, s.right]}>Rate</Text>
              <Text style={[{ width: TAX.taxable }, s.tHeadText, s.right]}>Taxable</Text>
              <Text style={[{ width: TAX.pct }, s.tHeadText, s.right]}>GST%</Text>
              <Text style={[{ width: TAX.cgst }, s.tHeadText, s.right]}>CGST</Text>
              <Text style={[{ width: TAX.sgst }, s.tHeadText, s.right]}>SGST</Text>
              <Text style={[{ width: TAX.amount }, s.tHeadText, s.right]}>Amount</Text>
            </>
          ) : (
            <>
              <Text style={[{ width: PLAIN.qty }, s.tHeadText, s.right]}>Qty</Text>
              <Text style={[{ width: PLAIN.rate }, s.tHeadText, s.right]}>Rate</Text>
              <Text style={[{ width: PLAIN.discount }, s.tHeadText, s.right]}>Discount</Text>
              <Text style={[{ width: PLAIN.amount }, s.tHeadText, s.right]}>Amount</Text>
            </>
          )}
        </View>

        {bill.items.map((item, i) => (
          <View key={i} style={[s.tRow, i % 2 === 1 ? s.tRowAlt : {}]} wrap={false}>
            <Text style={[{ width: W_NO }, s.cell]}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.cell}>{item.product_name}</Text>
              {tax && item.hsn_code ? <Text style={s.cellMuted}>HSN {item.hsn_code}</Text> : null}
              {!tax && Number(item.discount) > 0 ? <Text style={s.cellMuted}>Discount {pdfMoney(item.discount)}</Text> : null}
              {tax && Number(item.discount) > 0 ? <Text style={s.cellMuted}>Less discount {pdfAmount(item.discount)}</Text> : null}
            </View>
            {tax ? (
              <>
                <Text style={[{ width: TAX.qty }, s.cell, s.right]}>{item.quantity}</Text>
                <Text style={[{ width: TAX.rate }, s.cell, s.right]}>{pdfAmount(item.unit_price)}</Text>
                <Text style={[{ width: TAX.taxable }, s.cell, s.right]}>{pdfAmount(item.taxable_value)}</Text>
                <Text style={[{ width: TAX.pct }, s.cell, s.right]}>{item.gst_rate ? `${Number(item.gst_rate)}%` : "-"}</Text>
                <Text style={[{ width: TAX.cgst }, s.cell, s.right]}>{pdfAmount(item.cgst)}</Text>
                <Text style={[{ width: TAX.sgst }, s.cell, s.right]}>{pdfAmount(item.sgst)}</Text>
                <Text style={[{ width: TAX.amount }, s.cell, s.right]}>{pdfAmount(item.line_total)}</Text>
              </>
            ) : (
              <>
                <Text style={[{ width: PLAIN.qty }, s.cell, s.right]}>{item.quantity}</Text>
                <Text style={[{ width: PLAIN.rate }, s.cell, s.right]}>{pdfMoney(item.unit_price)}</Text>
                <Text style={[{ width: PLAIN.discount }, s.cell, s.right]}>{Number(item.discount) > 0 ? `- ${pdfMoney(item.discount)}` : "-"}</Text>
                <Text style={[{ width: PLAIN.amount }, s.cell, s.right]}>{pdfMoney(item.line_total)}</Text>
              </>
            )}
          </View>
        ))}

        {/* ── Totals ── */}
        <View style={s.totalsWrap} wrap={false}>
          <View style={s.totals}>
            {tax && bill.gst ? (
              <>
                <View style={s.totalRow}><Text style={s.totalLabel}>Taxable value</Text><Text style={s.totalValue}>{pdfMoney(bill.gst.taxable_total)}</Text></View>
                <View style={s.totalRow}><Text style={s.totalLabel}>CGST</Text><Text style={s.totalValue}>{pdfMoney(bill.gst.cgst_total)}</Text></View>
                <View style={s.totalRow}><Text style={s.totalLabel}>SGST</Text><Text style={s.totalValue}>{pdfMoney(bill.gst.sgst_total)}</Text></View>
              </>
            ) : (
              <>
                <View style={s.totalRow}><Text style={s.totalLabel}>Sub total</Text><Text style={s.totalValue}>{pdfMoney(bill.subtotal)}</Text></View>
                {discountTotal > 0 && (
                  <View style={s.totalRow}><Text style={s.totalLabel}>Discount</Text><Text style={[s.totalValue, { color: DANGER }]}>- {pdfMoney(bill.discount_total)}</Text></View>
                )}
              </>
            )}
            <View style={s.grand}>
              <Text style={s.grandText}>Grand total</Text>
              <Text style={s.grandText}>{pdfMoney(bill.total_amount)}</Text>
            </View>
          </View>
        </View>
        <Text style={s.words}>{pdfAmountInWords(bill.total_amount)}</Text>

        {/* ── GST summary by rate ── */}
        {tax && bill.gst && bill.gst.rates.length > 0 && (
          <View wrap={false}>
            <Text style={s.sectionTitle}>Tax summary</Text>
            <View style={s.taxHead}>
              <Text style={[{ flex: 1 }, s.cell]}>GST rate</Text>
              <Text style={[{ width: 90 }, s.cell, s.right]}>Taxable value</Text>
              <Text style={[{ width: 70 }, s.cell, s.right]}>CGST</Text>
              <Text style={[{ width: 70 }, s.cell, s.right]}>SGST</Text>
            </View>
            {bill.gst.rates.map((r) => (
              <View key={r.rate} style={s.payRow}>
                <Text style={[{ flex: 1 }, s.cell]}>{Number(r.rate)}%</Text>
                <Text style={[{ width: 90 }, s.cell, s.right]}>{pdfMoney(r.taxable_value)}</Text>
                <Text style={[{ width: 70 }, s.cell, s.right]}>{pdfMoney(r.cgst)}</Text>
                <Text style={[{ width: 70 }, s.cell, s.right]}>{pdfMoney(r.sgst)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Payments ── */}
        <View wrap={false}>
          <Text style={s.sectionTitle}>Payments received</Text>
          {bill.payments.length === 0 ? (
            <Text style={s.note}>No payment received yet.</Text>
          ) : (
            bill.payments.map((p, i) => (
              <View key={i} style={s.payRow}>
                <Text style={[{ width: 80 }, s.cell]}>{pdfDate(p.paid_at)}</Text>
                <Text style={[{ flex: 1 }, s.cell]}>
                  {METHOD_LABEL[p.method] ?? p.method}
                  {p.method === "other" && p.other_note ? ` (${p.other_note})` : ""}
                  {p.reference ? `  Ref ${p.reference}` : ""}
                </Text>
                <Text style={[{ width: 90 }, s.cell, s.right]}>{pdfMoney(p.amount)}</Text>
              </View>
            ))
          )}
          <Text style={[s.stamp, { color: stampColor, borderColor: stampColor }]}>
            {STATUS_LABEL[bill.payment_status] ?? bill.payment_status}{balance > 0 ? `  Balance ${pdfMoney(bill.balance_due)}` : ""}
          </Text>
        </View>

        {cancelled && bill.cancel_reason ? <Text style={[s.note, { marginTop: 10, color: DANGER }]}>Cancelled: {bill.cancel_reason}</Text> : null}
        {bill.notes ? (
          <View wrap={false}>
            <Text style={s.sectionTitle}>Notes</Text>
            <Text style={s.note}>{bill.notes}</Text>
          </View>
        ) : null}

        <View style={s.signRow} wrap={false}>
          <View style={s.signBox}>
            {signatureSrc ? <Image src={signatureSrc} style={s.signImage} /> : <View style={{ height: 44 }} />}
            <View style={s.signLine}>
              <Text style={s.signLabel}>Authorized signature</Text>
            </View>
          </View>
        </View>

        <Text style={s.footer} fixed>
          {tax ? "Prices include GST. Supply within the state (CGST + SGST). " : ""}This is a computer-generated bill.
        </Text>
      </Page>
    </Document>
  );
}
