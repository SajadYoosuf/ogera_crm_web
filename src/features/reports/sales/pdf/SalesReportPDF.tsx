/**
 * SalesReportPDF — the printable Sales Report (A4 landscape), rendered on the server by /api/reports/sales/pdf.
 * Built-in Helvetica only, so money is written "Rs. 50,000".
 */

import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateTime, formatDay, rangeLabel } from "../../format";
import { DEAL_STYLE } from "../statusStyle";
import { formatDateOnly, rupeesPdf } from "../format";
import type { SalesReportFilters, SalesReportResponse, SalesReportRow } from "../types";

// Names must never break with a hyphen in the middle of a word.
Font.registerHyphenationCallback((word) => [word]);

const GREEN = "#0E4D3A";
const ACCENT = "#0E7A4F";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const ZEBRA = "#F7FAF8";

export type SalesReportPdfInput = {
  companyName: string;
  filters: SalesReportFilters;
  employeeLabel: string;
  statusLabel: string;
  summary: SalesReportResponse["summary"];
  rows: SalesReportRow[];
  generatedAt: string;
  truncated: boolean;
};

/** Column widths add up to 100%. */
const COLS = [
  { key: "deal", label: "Deal ID", w: 6 },
  { key: "cust", label: "Lead / Cust ID", w: 6.5 },
  { key: "name", label: "Deal name", w: 12 },
  { key: "value", label: "Deal value", w: 7.5 },
  { key: "status", label: "Status", w: 5.5 },
  { key: "stage", label: "Sales stage", w: 7.5 },
  { key: "emp", label: "Assigned to", w: 8 },
  { key: "product", label: "Product / service", w: 9 },
  { key: "created", label: "Created", w: 6 },
  { key: "expected", label: "Expected close", w: 6.5 },
  { key: "actual", label: "Actual close", w: 6.5 },
  { key: "final", label: "Final amount", w: 8 },
  { key: "reason", label: "Lost reason", w: 11 },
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

function Row({ row, index, now }: { row: SalesReportRow; index: number; now: Date }) {
  const style = DEAL_STYLE[row.status];
  const w = (i: number) => ({ width: `${COLS[i].w}%` });
  const dash = (v: string | null | undefined) => v || "—";
  return (
    <View style={[s.tr, index % 2 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
      <Text style={[s.cell, s.code, w(0)]}>{row.deal_code}</Text>
      <Text style={[s.cell, s.code, w(1)]}>{row.customer_code}</Text>
      <Text style={[s.cell, w(2)]}>{row.deal_name}</Text>
      <Text style={[s.cell, s.bold, w(3)]}>{rupeesPdf(row.deal_value)}</Text>
      <View style={[{ paddingRight: 3 }, w(4)]}>
        <Text style={[s.pill, { backgroundColor: style.bg, color: style.text }]}>{row.status.toUpperCase()}</Text>
      </View>
      <Text style={[s.cell, w(5)]}>{row.stage}</Text>
      <Text style={[s.cell, w(6)]}>{dash(row.assigned_name)}</Text>
      <Text style={[s.cell, w(7)]}>{dash(row.product)}</Text>
      <Text style={[s.cell, w(8)]}>{formatDay(row.created_at, now)}</Text>
      <Text style={[s.cell, w(9)]}>{formatDateOnly(row.expected_closing_date, now)}</Text>
      <Text style={[s.cell, w(10)]}>{formatDay(row.closed_at, now)}</Text>
      <Text style={[s.cell, s.bold, w(11)]}>{rupeesPdf(row.final_amount)}</Text>
      <Text style={[s.cell, w(12)]}>{dash(row.lost_reason)}</Text>
    </View>
  );
}

export function SalesReportPDF({ companyName, filters, employeeLabel, statusLabel, summary, rows, generatedAt, truncated }: SalesReportPdfInput) {
  const now = new Date();
  const closed = summary.won + summary.lost;
  return (
    <Document title="Sales Report" author={companyName}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.eyebrow}>{companyName.toUpperCase()}</Text>
            <Text style={s.title}>Sales Report</Text>
          </View>
          <View style={s.bandRight}>
            <Text style={s.bandLine}>Period: {rangeLabel(filters.from, filters.to)}</Text>
            <Text style={s.bandLine}>Employee: {employeeLabel}   ·   Status: {statusLabel}</Text>
            <Text style={s.bandLine}>Generated {formatDateTime(generatedAt, now)}</Text>
          </View>
        </View>

        <View style={s.kpis}>
          <Kpi label="Total deals" value={String(summary.total)} />
          <Kpi label="Open (pending)" value={String(summary.open)} sub={`${rupeesPdf(summary.open_value)} in pipeline`} />
          <Kpi label="Won" value={String(summary.won)} sub={`quoted ${rupeesPdf(summary.won_value)}`} />
          <Kpi label="Lost" value={String(summary.lost)} sub={`${rupeesPdf(summary.lost_value)} missed`} />
          <Kpi label="Win rate" value={summary.win_rate == null ? "—" : `${summary.win_rate}%`} sub={`${closed} closed deals`} />
          <Kpi label="Sales amount" value={rupeesPdf(summary.sales_amount)} sub="billed on won deals" last />
        </View>

        <View style={s.th} fixed>
          {COLS.map((col) => (
            <Text key={col.key} style={[s.thText, { width: `${col.w}%` }]}>{col.label}</Text>
          ))}
        </View>
        {rows.map((row, index) => <Row key={row.id} row={row} index={index} now={now} />)}
        {rows.length === 0 ? <Text style={[s.note, s.muted]}>No deals match these filters.</Text> : null}
        {truncated ? <Text style={s.note}>Showing the first {rows.length} of {summary.total} deals. Narrow the date range to see the rest.</Text> : null}

        <View style={s.footer} fixed>
          <Text>{companyName} · Sales Report</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
