/**
 * EmployeePerformancePDF — the printable Employee Performance Report (A4 landscape), rendered on the server by /api/reports/sales/pdf.
 * Built-in Helvetica only, so money is written "Rs. 50,000".
 */

import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateTime, rangeLabel } from "../../format";
import { rupeesPdf } from "../../sales/format";
import { rate } from "../format";
import type { PerformanceFilters, PerformanceReportResponse, PerformanceRow } from "../types";

// Names must never break with a hyphen in the middle of a word.
Font.registerHyphenationCallback((word) => [word]);

const GREEN = "#0E4D3A";
const ACCENT = "#0E7A4F";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const ZEBRA = "#F7FAF8";

export type EmployeePerformancePdfInput = {
  companyName: string;
  filters: PerformanceFilters;
  employeeLabel: string;
  summary: PerformanceReportResponse["summary"];
  rows: PerformanceRow[];
  generatedAt: string;
};

/** Column widths add up to 100%. */
const COLS = [
  { key: "rank", label: "#", w: 4 },
  { key: "name", label: "Employee", w: 17 },
  { key: "assigned", label: "Assigned leads", w: 10 },
  { key: "contacted", label: "Contacted leads", w: 11 },
  { key: "completed", label: "Completed follow-ups", w: 11 },
  { key: "pending", label: "Pending follow-ups", w: 11 },
  { key: "converted", label: "Conversions", w: 10 },
  { key: "rate", label: "New-lead conversion rate", w: 10 },
  { key: "value", label: "Total sales value", w: 16 },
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

function Row({ row, index }: { row: PerformanceRow; index: number }) {
  const w = (i: number) => ({ width: `${COLS[i].w}%` });
  return (
    <View style={[s.tr, index % 2 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
      <Text style={[s.cell, s.code, w(0)]}>{row.rank}</Text>
      <View style={[{ paddingRight: 3 }, w(1)]}>
        <Text style={s.bold}>{row.name}</Text>
        <Text style={[s.muted, { fontSize: 6.3 }]}>{row.role_name}</Text>
      </View>
      <Text style={[s.cell, w(2)]}>{row.assigned_leads}</Text>
      <Text style={[s.cell, w(3)]}>{row.contacted_leads}{row.contact_rate == null ? "" : ` (${row.contact_rate}%)`}</Text>
      <Text style={[s.cell, w(4)]}>{row.completed_followups}</Text>
      <Text style={[s.cell, w(5)]}>{row.pending_followups}{row.overdue_followups > 0 ? ` (${row.overdue_followups} overdue)` : ""}</Text>
      <Text style={[s.cell, w(6)]}>{row.converted_leads}</Text>
      <Text style={[s.cell, s.bold, w(7)]}>{rate(row.conversion_rate)}</Text>
      <Text style={[s.cell, s.bold, w(8)]}>{rupeesPdf(row.sales_value)}{`  (${row.sales_count} sales)`}</Text>
    </View>
  );
}

export function EmployeePerformancePDF({ companyName, filters, employeeLabel, summary, rows, generatedAt }: EmployeePerformancePdfInput) {
  const now = new Date();
  return (
    <Document title="Employee Performance Report" author={companyName}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.eyebrow}>{companyName.toUpperCase()}</Text>
            <Text style={s.title}>Employee Performance Report</Text>
          </View>
          <View style={s.bandRight}>
            <Text style={s.bandLine}>Period: {rangeLabel(filters.from, filters.to)}</Text>
            <Text style={s.bandLine}>Employee: {employeeLabel}</Text>
            <Text style={s.bandLine}>Generated {formatDateTime(generatedAt, now)}</Text>
          </View>
        </View>

        <View style={s.kpis}>
          <Kpi label="Assigned leads" value={String(summary.assigned_leads)} sub={`${summary.contacted_leads} contacted`} />
          <Kpi label="Conversions" value={String(summary.converted_leads)} sub={`${rate(summary.conversion_rate)} conversion`} />
          <Kpi label="Completed follow-ups" value={String(summary.completed_followups)} sub="done in this period" />
          <Kpi label="Pending follow-ups" value={String(summary.pending_followups)} sub={`${summary.overdue_followups} overdue now`} />
          <Kpi label="Contact rate" value={rate(summary.contact_rate)} sub="assigned leads contacted" />
          <Kpi label="Total sales value" value={rupeesPdf(summary.sales_value)} sub={`${summary.sales_count} sales`} last />
        </View>

        <View style={s.th} fixed>
          {COLS.map((col) => (
            <Text key={col.key} style={[s.thText, { width: `${col.w}%` }]}>{col.label}</Text>
          ))}
        </View>
        {rows.map((row, index) => <Row key={row.employee_id} row={row} index={index} />)}
        {rows.length === 0 ? <Text style={[s.note, s.muted]}>No employees match these filters.</Text> : null}

        <View style={s.footer} fixed>
          <Text>{companyName} · Employee Performance Report</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
