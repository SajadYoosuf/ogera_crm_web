/**
 * QuotePDFDocument — the printable quote. Rendered on the server by the
 * /api/quotations/[id]/pdf route with @react-pdf/renderer.
 *
 * Built-in Helvetica has no ₹ glyph, so money is written as "Rs." with Indian grouping.
 */

import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { QuotationResponse } from "../types";

const GREEN = "#0E4D3A";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const TINT = "#F4FBF7";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: INK },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  title: { fontSize: 22, fontFamily: "Helvetica-Bold", color: GREEN },
  quoteNo: { fontSize: 11, color: MUTED, marginTop: 4 },
  statusBox: { fontSize: 9, color: MUTED, textAlign: "right" },
  metaGrid: { flexDirection: "row", marginBottom: 20, gap: 24 },
  metaCol: { flexGrow: 1 },
  label: { fontSize: 8, color: MUTED, textTransform: "uppercase", marginBottom: 3 },
  value: { fontSize: 10, marginBottom: 8 },
  table: { borderTopWidth: 1, borderTopColor: RULE, marginTop: 8 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: RULE, paddingVertical: 7 },
  headRow: { flexDirection: "row", backgroundColor: TINT, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: RULE },
  colProduct: { flexGrow: 3 },
  colNum: { flexGrow: 1, textAlign: "right" },
  headText: { fontFamily: "Helvetica-Bold", fontSize: 9, color: "#3A3E4A" },
  totalsBox: { marginTop: 12, alignSelf: "flex-end", width: 220 },
  totalLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  grandLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: RULE,
    marginTop: 4,
    paddingTop: 6,
  },
  grandText: { fontFamily: "Helvetica-Bold", fontSize: 12, color: GREEN },
  notesBox: { marginTop: 24, padding: 10, backgroundColor: TINT, borderRadius: 4 },
  footer: { position: "absolute", bottom: 24, left: 40, right: 40, fontSize: 8, color: MUTED, textAlign: "center" },
});

/** "1234.5" or 1234.5 → "Rs. 1,234.50" using Indian grouping. */
function money(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "Rs. 0.00";
  const formatted = n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `Rs. ${formatted}`;
}

function date(value: string | null | undefined): string {
  if (!value) return "—";
  const d = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function QuotePDFDocument({ quote }: { quote: QuotationResponse }) {
  const discountTotal = Number(quote.discount_total ?? 0);

  return (
    <Document title={`Quotation ${quote.quote_no}`} author="Ogera CRM">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Quotation</Text>
            <Text style={styles.quoteNo}>{quote.quote_no}</Text>
          </View>
          <View>
            <Text style={styles.statusBox}>Status: {quote.status.toUpperCase()}</Text>
            <Text style={styles.statusBox}>Date: {date(quote.created_at)}</Text>
          </View>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaCol}>
            <Text style={styles.label}>Prepared for</Text>
            <Text style={styles.value}>{quote.contact_name}</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.label}>Prepared by</Text>
            <Text style={styles.value}>{quote.created_by_name}</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.label}>Valid until</Text>
            <Text style={styles.value}>{quote.valid_until ? date(quote.valid_until) : "—"}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.headRow}>
            <Text style={[styles.colProduct, styles.headText]}>Product</Text>
            <Text style={[styles.colNum, styles.headText]}>Qty</Text>
            <Text style={[styles.colNum, styles.headText]}>Unit price</Text>
            <Text style={[styles.colNum, styles.headText]}>Discount</Text>
            <Text style={[styles.colNum, styles.headText]}>Amount</Text>
          </View>
          {quote.items.map((item) => (
            <View key={item.id} style={styles.row} wrap={false}>
              <Text style={styles.colProduct}>{item.product_name}</Text>
              <Text style={styles.colNum}>{String(item.quantity)}</Text>
              <Text style={styles.colNum}>{money(item.unit_price)}</Text>
              <Text style={styles.colNum}>{Number(item.discount) > 0 ? `- ${money(item.discount)}` : "—"}</Text>
              <Text style={styles.colNum}>{money(item.line_total)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totalsBox}>
          <View style={styles.totalLine}>
            <Text>Subtotal</Text>
            <Text>{money(quote.subtotal)}</Text>
          </View>
          {discountTotal > 0 && (
            <View style={styles.totalLine}>
              <Text>Discount</Text>
              <Text>- {money(quote.discount_total)}</Text>
            </View>
          )}
          <View style={styles.grandLine}>
            <Text style={styles.grandText}>Total</Text>
            <Text style={styles.grandText}>{money(quote.total_amount)}</Text>
          </View>
        </View>

        {quote.notes ? (
          <View style={styles.notesBox}>
            <Text style={styles.label}>Notes and terms</Text>
            <Text>{quote.notes}</Text>
          </View>
        ) : null}

        <Text style={styles.footer} fixed>
          {quote.quote_no} · Generated by Ogera CRM
        </Text>
      </Page>
    </Document>
  );
}
