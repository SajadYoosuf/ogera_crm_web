/**
 * ProductReportPDF — the printable Product Report (A4 landscape), rendered on the server by /api/reports/sales/pdf.
 * Built-in Helvetica only, so money is written "Rs. 50,000".
 */

import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateTime, rangeLabel } from "../../format";
import { rupeesPdf } from "../../sales/format";
import { rate, variantText } from "../format";
import type { ProductFilters, ProductReportResponse, ProductRow } from "../types";

// Names must never break with a hyphen in the middle of a word.
Font.registerHyphenationCallback((word) => [word]);

const GREEN = "#0E4D3A";
const ACCENT = "#0E7A4F";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const ZEBRA = "#F7FAF8";

export type ProductReportPdfInput = {
  companyName: string;
  filters: ProductFilters;
  employeeLabel: string;
  summary: ProductReportResponse["summary"];
  rows: ProductRow[];
  variants: ProductReportResponse["variants"];
  generatedAt: string;
};

/** Column widths add up to 100%. */
const COLS = [
  { key: "rank", label: "#", w: 4 },
  { key: "name", label: "Product", w: 22 },
  { key: "price", label: "Price", w: 8 },
  { key: "leads", label: "Leads", w: 9 },
  { key: "quoted", label: "Quoted", w: 7 },
  { key: "sold", label: "Sold", w: 7 },
  { key: "rate", label: "Conversion rate", w: 9 },
  { key: "qty", label: "Quantity", w: 7 },
  { key: "interest", label: "Interest value", w: 12 },
  { key: "value", label: "Sales value", w: 15 },
] as const;

const s = StyleSheet.create({
  page: { paddingHorizontal: 28, paddingTop: 26, paddingBottom: 40, fontSize: 7.5, fontFamily: "Helvetica", color: INK },
  band: { backgroundColor: GREEN, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  eyebrow: { fontSize: 7, color: "#9ED8B8", letterSpacing: 1.2, fontFamily: "Helvetica-Bold" },
  title: { fontSize: 20, color: "#FFFFFF", fontFamily: "Helvetica-Bold", marginTop: 3 },
  bandRight: { alignItems: "flex-end" },
  bandLine: { fontSize: 8, color: "#D6EBDF", marginTop: 2 },
  kpis: { flexDirection: "row", marginTop: 10, marginBottom: 10 },
  kpi: { flex: 1, borderWidth: 1, borderColor: RULE, borderRadius: 5, paddingVertical: 7, paddingHorizontal: 10, marginRight: 6 },
  kpiLast: { marginRight: 0 },
  kpiLabel: { fontSize: 7, color: MUTED },
  kpiValue: { fontSize: 14, fontFamily: "Helvetica-Bold", color: GREEN, marginTop: 2 },
  kpiSub: { fontSize: 7, color: MUTED, marginTop: 1 },
  th: { flexDirection: "row", backgroundColor: ACCENT, paddingVertical: 5, paddingHorizontal: 4, borderRadius: 3 },
  thText: { color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 6.8, paddingRight: 3 },
  tr: { flexDirection: "row", paddingVertical: 4.5, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: RULE, alignItems: "center" },
  cell: { paddingRight: 3, fontSize: 7 },
  code: { fontFamily: "Helvetica-Bold", color: GREEN },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: MUTED },
  pill: { fontSize: 6.3, fontFamily: "Helvetica-Bold", paddingVertical: 1.5, paddingHorizontal: 4, borderRadius: 7, alignSelf: "flex-start" },
  note: { marginTop: 8, fontSize: 7.5, color: "#9A5B05" },
  footer: { position: "absolute", bottom: 16, left: 28, right: 28, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: MUTED },
});

function Kpi({ label, value, sub, last }: { label: string; value: string; sub?: string; last?: boolean }) {
  return (
    <View style={[s.kpi, last ? s.kpiLast : {}]}>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={s.kpiValue}>{value}</Text>
      {sub ? <Text style={s.kpiSub}>{sub}</Text> : null}
    </View>
  );
}

function Row({ row, index }: { row: ProductRow; index: number }) {
  const w = (i: number) => ({ width: `${COLS[i].w}%` });
  const variants = variantText(row.variants);
  return (
    <View style={[s.tr, index % 2 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
      <Text style={[s.cell, s.code, w(0)]}>{row.rank}</Text>
      <View style={[{ paddingRight: 3 }, w(1)]}>
        <Text style={s.bold}>{row.name}</Text>
        {variants ? <Text style={[s.muted, { fontSize: 6.3 }]}>{variants}</Text> : null}
      </View>
      <Text style={[s.cell, w(2)]}>{rupeesPdf(row.price)}</Text>
      <Text style={[s.cell, w(3)]}>{row.leads}{row.share == null ? "" : ` (${row.share}%)`}</Text>
      <Text style={[s.cell, w(4)]}>{row.quoted_leads}</Text>
      <Text style={[s.cell, w(5)]}>{row.sold_leads}</Text>
      <Text style={[s.cell, s.bold, w(6)]}>{rate(row.conversion_rate)}</Text>
      <Text style={[s.cell, w(7)]}>{row.quantity}</Text>
      <Text style={[s.cell, w(8)]}>{rupeesPdf(row.interest_value)}</Text>
      <Text style={[s.cell, s.bold, w(9)]}>{rupeesPdf(row.sales_value)}</Text>
    </View>
  );
}

export function ProductReportPDF({ companyName, filters, employeeLabel, summary, rows, variants, generatedAt }: ProductReportPdfInput) {
  const now = new Date();
  return (
    <Document title="Product Report" author={companyName}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.eyebrow}>{companyName.toUpperCase()}</Text>
            <Text style={s.title}>Product Report</Text>
          </View>
          <View style={s.bandRight}>
            <Text style={s.bandLine}>Period: {rangeLabel(filters.from, filters.to)}</Text>
            <Text style={s.bandLine}>Employee: {employeeLabel}</Text>
            <Text style={s.bandLine}>Generated {formatDateTime(generatedAt, now)}</Text>
          </View>
        </View>

        <View style={s.kpis}>
          <Kpi label="Leads" value={String(summary.leads)} sub={`across ${summary.products_with_leads} products`} />
          <Kpi label="Quoted" value={String(summary.quoted_leads)} sub="with a live quotation" />
          <Kpi label="Sold" value={String(summary.sold_leads)} sub={`${rate(summary.conversion_rate)} conversion`} />
          <Kpi label="Most leads" value={summary.top_product ? summary.top_product.name : "—"} sub={summary.top_product ? `${summary.top_product.leads} leads` : undefined} />
          <Kpi label="Interest value" value={rupeesPdf(summary.interest_value)} sub="quantity x saved price" />
          <Kpi label="Sales value" value={rupeesPdf(summary.sales_value)} sub="from those leads" last />
        </View>

        <View style={s.th} fixed>
          {COLS.map((col) => (
            <Text key={col.key} style={[s.thText, { width: `${col.w}%` }]}>{col.label}</Text>
          ))}
        </View>
        {rows.map((row, index) => <Row key={row.product_id} row={row} index={index} />)}
        {rows.length === 0 ? <Text style={[s.note, s.muted]}>No products match these filters.</Text> : null}

        {variants.map((group) => (
          <View key={group.field} style={{ marginTop: 14 }} wrap={false}>
            <Text style={[s.bold, { fontSize: 9, color: GREEN, marginBottom: 4 }]}>Variants: {group.label}</Text>
            <View style={s.th}>
              {["Option", "Products", "Leads", "Sold", "Conversion rate", "Sales value"].map((label, i) => (
                <Text key={label} style={[s.thText, { width: `${[28, 12, 14, 12, 16, 18][i]}%` }]}>{label}</Text>
              ))}
            </View>
            {group.options.map((o, i) => (
              <View key={o.value} style={[s.tr, i % 2 ? { backgroundColor: ZEBRA } : {}]}>
                <Text style={[s.cell, s.bold, { width: "28%" }]}>{o.value}</Text>
                <Text style={[s.cell, { width: "12%" }]}>{o.products}</Text>
                <Text style={[s.cell, { width: "14%" }]}>{o.leads}{o.share == null ? "" : ` (${o.share}%)`}</Text>
                <Text style={[s.cell, { width: "12%" }]}>{o.sold_leads}</Text>
                <Text style={[s.cell, { width: "16%" }]}>{rate(o.conversion_rate)}</Text>
                <Text style={[s.cell, s.bold, { width: "18%" }]}>{rupeesPdf(o.sales_value)}</Text>
              </View>
            ))}
          </View>
        ))}

        <View style={s.footer} fixed>
          <Text>{companyName} · Product Report</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
