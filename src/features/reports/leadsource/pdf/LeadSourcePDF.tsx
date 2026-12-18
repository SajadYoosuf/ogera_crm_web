/**
 * LeadSourcePDF — the printable Lead Source Report (A4 landscape), rendered on the server by /api/reports/sales/pdf.
 * Built-in Helvetica only, so money is written "Rs. 50,000".
 */

import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateTime, rangeLabel } from "../../format";
import { rupeesPdf } from "../../sales/format";
import { rate, waitLabel } from "../format";
import type { SourceFilters, SourceReportResponse, SourceRow } from "../types";

// Names must never break with a hyphen in the middle of a word.
Font.registerHyphenationCallback((word) => [word]);

const GREEN = "#0E4D3A";
const ACCENT = "#0E7A4F";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const ZEBRA = "#F7FAF8";

export type LeadSourcePdfInput = {
  companyName: string;
  filters: SourceFilters;
  employeeLabel: string;
  summary: SourceReportResponse["summary"];
  rows: SourceRow[];
  generatedAt: string;
};

/** Column widths add up to 100%. */
const COLS = [
  { key: "rank", label: "#", w: 4 },
  { key: "name", label: "Source", w: 18 },
  { key: "leads", label: "Leads", w: 10 },
  { key: "contacted", label: "Contacted", w: 11 },
  { key: "converted", label: "Converted", w: 9 },
  { key: "rate", label: "Conversion rate", w: 10 },
  { key: "lost", label: "Lost", w: 7 },
  { key: "open", label: "Still open", w: 8 },
  { key: "reply", label: "First reply", w: 9 },
  { key: "value", label: "Sales value", w: 14 },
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

function Row({ row, index }: { row: SourceRow; index: number }) {
  const w = (i: number) => ({ width: `${COLS[i].w}%` });
  return (
    <View style={[s.tr, index % 2 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
      <Text style={[s.cell, s.code, w(0)]}>{row.rank}</Text>
      <Text style={[s.cell, s.bold, w(1)]}>{row.name}</Text>
      <Text style={[s.cell, w(2)]}>{row.leads}{row.share == null ? "" : ` (${row.share}%)`}</Text>
      <Text style={[s.cell, w(3)]}>{row.contacted_leads}{row.contact_rate == null ? "" : ` (${row.contact_rate}%)`}</Text>
      <Text style={[s.cell, w(4)]}>{row.converted_leads}</Text>
      <Text style={[s.cell, s.bold, w(5)]}>{rate(row.conversion_rate)}</Text>
      <Text style={[s.cell, w(6)]}>{row.lost_leads}</Text>
      <Text style={[s.cell, w(7)]}>{row.open_leads}</Text>
      <Text style={[s.cell, w(8)]}>{waitLabel(row.avg_first_reply_minutes)}</Text>
      <Text style={[s.cell, s.bold, w(9)]}>{rupeesPdf(row.sales_value)}{`  (${row.sales_count} sales)`}</Text>
    </View>
  );
}

export function LeadSourcePDF({ companyName, filters, employeeLabel, summary, rows, generatedAt }: LeadSourcePdfInput) {
  const now = new Date();
  return (
    <Document title="Lead Source Report" author={companyName}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.eyebrow}>{companyName.toUpperCase()}</Text>
            <Text style={s.title}>Lead Source Report</Text>
          </View>
          <View style={s.bandRight}>
            <Text style={s.bandLine}>Period: {rangeLabel(filters.from, filters.to)}</Text>
            <Text style={s.bandLine}>Employee: {employeeLabel}</Text>
            <Text style={s.bandLine}>Generated {formatDateTime(generatedAt, now)}</Text>
          </View>
        </View>

        <View style={s.kpis}>
          <Kpi label="Leads" value={String(summary.total)} sub={`from ${summary.sources_with_leads} sources`} />
          <Kpi label="Contacted" value={String(summary.contacted_leads)} sub={`${rate(summary.contact_rate)} reached`} />
          <Kpi label="Converted" value={String(summary.converted_leads)} sub={`${rate(summary.conversion_rate)} conversion`} />
          <Kpi label="Lost" value={String(summary.lost_leads)} sub={`${summary.open_leads} still open`} />
          <Kpi label="Avg first reply" value={waitLabel(summary.avg_first_reply_minutes)} sub="creation to first contact" />
          <Kpi label="Sales value" value={rupeesPdf(summary.sales_value)} sub={`${summary.sales_count} sales`} last />
        </View>

        <View style={s.th} fixed>
          {COLS.map((col) => (
            <Text key={col.key} style={[s.thText, { width: `${col.w}%` }]}>{col.label}</Text>
          ))}
        </View>
        {rows.map((row, index) => <Row key={row.source_id ?? "none"} row={row} index={index} />)}
        {rows.length === 0 ? <Text style={[s.note, s.muted]}>No leads match these filters.</Text> : null}

        <View style={s.footer} fixed>
          <Text>{companyName} · Lead Source Report</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
