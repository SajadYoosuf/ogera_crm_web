/**
 * RevenueReportPDF — the printable Revenue Report (A4 landscape), rendered on the server by /api/reports/sales/pdf.
 * Built-in Helvetica only, so money is written "Rs. 50,000".
 */

import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateTime, formatDay, rangeLabel } from "../../format";
import { PAYMENT_STYLE } from "../statusStyle";
import { rupeesPdf } from "../../sales/format";
import { METHOD_LABEL, PAYMENT_STATUS_LABEL } from "../query";
import type { RevenueReportFilters, RevenueReportResponse, RevenueReportRow } from "../types";

// Names must never break with a hyphen in the middle of a word.
Font.registerHyphenationCallback((word) => [word]);

const GREEN = "#0E4D3A";
const ACCENT = "#0E7A4F";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const ZEBRA = "#F7FAF8";

export type RevenueReportPdfInput = {
  companyName: string;
  filters: RevenueReportFilters;
  employeeLabel: string;
  statusLabel: string;
  summary: RevenueReportResponse["summary"];
  rows: RevenueReportRow[];
  generatedAt: string;
  truncated: boolean;
};

/** Column widths add up to 100%. */
const COLS = [
  { key: "pay", label: "Payment ID", w: 8 },
  { key: "deal", label: "Deal ID", w: 6.5 },
  { key: "cust", label: "Customer", w: 14 },
  { key: "invoice", label: "Invoice amount", w: 8.5 },
  { key: "paid", label: "Paid amount", w: 8 },
  { key: "balance", label: "Balance due", w: 8 },
  { key: "status", label: "Status", w: 8 },
  { key: "date", label: "Payment date", w: 7 },
  { key: "method", label: "Method", w: 6.5 },
  { key: "due", label: "Due date", w: 7 },
  { key: "refund", label: "Refunded", w: 7.5 },
  { key: "emp", label: "Sold by", w: 11 },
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

function Row({ row, index, now }: { row: RevenueReportRow; index: number; now: Date }) {
  const style = PAYMENT_STYLE[row.status];
  const w = (i: number) => ({ width: `${COLS[i].w}%` });
  const dash = (v: string | null | undefined) => v || "—";
  return (
    <View style={[s.tr, index % 2 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
      <Text style={[s.cell, s.code, w(0)]}>{dash(row.payment_code)}</Text>
      <Text style={[s.cell, s.code, w(1)]}>{row.deal_code}</Text>
      <Text style={[s.cell, w(2)]}>{row.customer_name}</Text>
      <Text style={[s.cell, s.bold, w(3)]}>{rupeesPdf(row.invoice_amount)}</Text>
      <Text style={[s.cell, s.bold, w(4)]}>{rupeesPdf(row.paid_amount)}</Text>
      <Text style={[s.cell, w(5)]}>{Number(row.balance_due) > 0 ? rupeesPdf(row.balance_due) : "—"}</Text>
      <View style={[{ paddingRight: 3 }, w(6)]}>
        <Text style={[s.pill, { backgroundColor: style.bg, color: style.text }]}>{PAYMENT_STATUS_LABEL[row.status].toUpperCase()}</Text>
      </View>
      <Text style={[s.cell, w(7)]}>{formatDay(row.payment_date, now)}</Text>
      <Text style={[s.cell, w(8)]}>{row.method ? METHOD_LABEL[row.method] ?? row.method : "—"}</Text>
      <Text style={[s.cell, w(9)]}>{dash(row.due_date)}</Text>
      <Text style={[s.cell, w(10)]}>{Number(row.refunded_amount) > 0 ? rupeesPdf(row.refunded_amount) : "—"}</Text>
      <Text style={[s.cell, w(11)]}>{dash(row.assigned_name)}</Text>
    </View>
  );
}

export function RevenueReportPDF({ companyName, filters, employeeLabel, statusLabel, summary, rows, generatedAt, truncated }: RevenueReportPdfInput) {
  const now = new Date();
  const count = (status: string) => summary.by_status.find((e) => e.status === status)?.count ?? 0;
  return (
    <Document title="Revenue Report" author={companyName}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.eyebrow}>{companyName.toUpperCase()}</Text>
            <Text style={s.title}>Revenue Report</Text>
          </View>
          <View style={s.bandRight}>
            <Text style={s.bandLine}>Period: {rangeLabel(filters.from, filters.to)}</Text>
            <Text style={s.bandLine}>Employee: {employeeLabel}   ·   Status: {statusLabel}</Text>
            <Text style={s.bandLine}>Generated {formatDateTime(generatedAt, now)}</Text>
          </View>
        </View>

        <View style={s.kpis}>
          <Kpi label="Invoices" value={String(summary.total)} sub={`${count("paid")} paid in full`} />
          <Kpi label="Invoiced" value={rupeesPdf(summary.invoiced)} sub="excluding refunded sales" />
          <Kpi label="Collected" value={rupeesPdf(summary.collected)} sub={summary.collection_rate == null ? "—" : `${summary.collection_rate}% of invoiced`} />
          <Kpi label="Outstanding" value={rupeesPdf(summary.outstanding)} sub={`${count("unpaid")} unpaid · ${count("partial")} partly paid`} />
          <Kpi label="Refunded" value={rupeesPdf(summary.refunded)} sub={`${count("refunded")} cancelled after payment`} />
          <Kpi label="Collection rate" value={summary.collection_rate == null ? "—" : `${summary.collection_rate}%`} sub="collected of invoiced" last />
        </View>

        <View style={s.th} fixed>
          {COLS.map((col) => (
            <Text key={col.key} style={[s.thText, { width: `${col.w}%` }]}>{col.label}</Text>
          ))}
        </View>
        {rows.map((row, index) => <Row key={row.id} row={row} index={index} now={now} />)}
        {rows.length === 0 ? <Text style={[s.note, s.muted]}>No invoices match these filters.</Text> : null}
        {truncated ? <Text style={s.note}>Showing the first {rows.length} of {summary.total} invoices. Narrow the date range to see the rest.</Text> : null}

        <View style={s.footer} fixed>
          <Text>{companyName} · Revenue Report</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
