/**
 * LeadReportPDF — the printable Lead Report (A4 landscape).
 * Built-in Helvetica only. The header block and table header repeat on every page; the footer carries page numbers.
 */

import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateTime, formatDay, percent, rangeLabel } from "../format";
import { statusStyle } from "../statusStyle";
import type { LeadReportFilters, LeadReportResponse, LeadReportRow } from "../types";

// Names and emails must never break with a hyphen in the middle of a word.
Font.registerHyphenationCallback((word) => [word]);

const GREEN = "#0E4D3A";
const ACCENT = "#0E7A4F";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const ZEBRA = "#F7FAF8";

export type LeadReportPdfInput = {
  companyName: string;
  filters: LeadReportFilters;
  employeeLabel: string;
  statusLabel: string;
  summary: LeadReportResponse["summary"];
  rows: LeadReportRow[];
  generatedAt: string;
  truncated: boolean;
};

/** Column widths add up to 100%. */
const COLS = [
  { key: "id", label: "Lead ID", w: 6 },
  { key: "name", label: "Customer", w: 11 },
  { key: "phone", label: "Phone", w: 8.5 },
  { key: "email", label: "Email", w: 11.5 },
  { key: "source", label: "Source", w: 7 },
  { key: "status", label: "Status", w: 8.5 },
  { key: "emp", label: "Assigned to", w: 9 },
  { key: "created", label: "Created", w: 9 },
  { key: "first", label: "First contact", w: 9 },
  { key: "fup", label: "Follow-ups", w: 5.5 },
  { key: "conv", label: "Converted", w: 5 },
  { key: "lost", label: "Lost", w: 5 },
  { key: "upd", label: "Updated", w: 5 },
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
  kpiValue: { fontSize: 16, fontFamily: "Helvetica-Bold", color: GREEN, marginTop: 2 },
  kpiSub: { fontSize: 7, color: MUTED, marginTop: 1 },
  th: { flexDirection: "row", backgroundColor: ACCENT, paddingVertical: 5, paddingHorizontal: 4, borderRadius: 3 },
  thText: { color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 7 },
  tr: { flexDirection: "row", paddingVertical: 4.5, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: RULE, alignItems: "center" },
  cell: { paddingRight: 4, fontSize: 7.2 },
  code: { fontFamily: "Helvetica-Bold", color: GREEN },
  muted: { color: MUTED },
  pill: { fontSize: 6.5, fontFamily: "Helvetica-Bold", paddingVertical: 1.5, paddingHorizontal: 4, borderRadius: 7, alignSelf: "flex-start" },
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

function Row({ row, index, now }: { row: LeadReportRow; index: number; now: Date }) {
  const style = statusStyle(row.status);
  const w = (i: number) => ({ width: `${COLS[i].w}%` });
  const dash = (v: string | null | undefined) => v || "—";
  return (
    <View style={[s.tr, index % 2 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
      <Text style={[s.cell, s.code, w(0)]}>{row.lead_code}</Text>
      <Text style={[s.cell, w(1)]}>{dash(row.customer_name)}</Text>
      <Text style={[s.cell, w(2)]}>{dash(row.phone)}</Text>
      <Text style={[s.cell, w(3)]}>{dash(row.email)}</Text>
      <Text style={[s.cell, w(4)]}>{dash(row.source_name)}</Text>
      <View style={[{ paddingRight: 4 }, w(5)]}>
        <Text style={[s.pill, { backgroundColor: style.bg, color: style.text }]}>{row.status_label}</Text>
      </View>
      <Text style={[s.cell, w(6)]}>{dash(row.assigned_name)}</Text>
      <Text style={[s.cell, w(7)]}>{formatDateTime(row.created_at, now)}</Text>
      <Text style={[s.cell, w(8)]}>{formatDateTime(row.first_contact_at, now)}</Text>
      <Text style={[s.cell, s.code, w(9)]}>{row.followup_count ?? 0}</Text>
      <Text style={[s.cell, w(10)]}>{formatDay(row.converted_at, now)}</Text>
      <Text style={[s.cell, w(11)]}>{formatDay(row.lost_at, now)}</Text>
      <Text style={[s.cell, w(12)]}>{formatDay(row.updated_at, now)}</Text>
    </View>
  );
}

export function LeadReportPDF({ companyName, filters, employeeLabel, statusLabel, summary, rows, generatedAt, truncated }: LeadReportPdfInput) {
  const now = new Date();
  return (
    <Document title="Lead Report" author={companyName}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.eyebrow}>{companyName.toUpperCase()}</Text>
            <Text style={s.title}>Lead Report</Text>
          </View>
          <View style={s.bandRight}>
            <Text style={s.bandLine}>Period: {rangeLabel(filters.from, filters.to)}</Text>
            <Text style={s.bandLine}>Employee: {employeeLabel}   ·   Status: {statusLabel}</Text>
            <Text style={s.bandLine}>Generated {formatDateTime(generatedAt, now)}</Text>
          </View>
        </View>

        <View style={s.kpis}>
          <Kpi label="Total enquiries" value={String(summary.total)} />
          <Kpi label="Contacted" value={String(summary.contacted)} sub={`${percent(summary.contacted, summary.total)} of enquiries`} />
          <Kpi label="Converted" value={String(summary.converted)} sub={`${percent(summary.converted, summary.total)} conversion`} />
          <Kpi label="Lost" value={String(summary.lost)} sub={`${percent(summary.lost, summary.total)} of enquiries`} />
          <Kpi label="Still open" value={String(summary.open)} />
          <Kpi label="Follow-ups" value={String(summary.followups_total ?? 0)} sub={`${summary.followups_pending ?? 0} pending`} last />
        </View>

        <View style={s.th} fixed>
          {COLS.map((col) => (
            <Text key={col.key} style={[s.thText, { width: `${col.w}%` }]}>{col.label}</Text>
          ))}
        </View>
        {rows.map((row, index) => <Row key={row.id} row={row} index={index} now={now} />)}
        {rows.length === 0 ? <Text style={[s.note, s.muted]}>No enquiries match these filters.</Text> : null}
        {truncated ? <Text style={s.note}>Showing the first {rows.length} of {summary.total} enquiries. Narrow the date range to see the rest.</Text> : null}

        <View style={s.footer} fixed>
          <Text>{companyName} · Lead Report</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
