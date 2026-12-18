/**
 * TaskReportPDF — the printable Task Report (A4 landscape), rendered on the server by /api/reports/tasks/pdf.
 * Built-in Helvetica only.
 */

import { Document, Font, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateTime, rangeLabel } from "../../format";
import { TASK_STATE_LABEL } from "../query";
import { partyLabel, timingText } from "../format";
import { PRIORITY_STYLE, TASK_STYLE } from "../statusStyle";
import type { TaskReportFilters, TaskReportResponse, TaskReportRow } from "../types";

// Names must never break with a hyphen in the middle of a word.
Font.registerHyphenationCallback((word) => [word]);

const GREEN = "#0E4D3A";
const ACCENT = "#0E7A4F";
const INK = "#1A1C21";
const MUTED = "#6B7080";
const RULE = "#E5E7EA";
const ZEBRA = "#F7FAF8";

export type TaskReportPdfInput = {
  companyName: string;
  filters: TaskReportFilters;
  employeeLabel: string;
  statusLabel: string;
  summary: TaskReportResponse["summary"];
  rows: TaskReportRow[];
  generatedAt: string;
  truncated: boolean;
};

/** Column widths add up to 100%. */
const COLS = [
  { key: "task", label: "Task", w: 20 },
  { key: "about", label: "About", w: 17 },
  { key: "emp", label: "Assigned to", w: 12 },
  { key: "type", label: "Type", w: 9 },
  { key: "prio", label: "Priority", w: 7 },
  { key: "due", label: "Due", w: 11 },
  { key: "status", label: "Status", w: 8 },
  { key: "done", label: "Completed", w: 16 },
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

function Row({ row, index, now }: { row: TaskReportRow; index: number; now: Date }) {
  const style = TASK_STYLE[row.status];
  const w = (i: number) => ({ width: `${COLS[i].w}%` });
  const timing = timingText(row);
  const prio = row.priority === "none" ? null : PRIORITY_STYLE[row.priority];
  return (
    <View style={[s.tr, index % 2 ? { backgroundColor: ZEBRA } : {}]} wrap={false}>
      <Text style={[s.cell, s.bold, w(0)]}>{row.title}</Text>
      <Text style={[s.cell, w(1)]}>{row.party_name} ({partyLabel(row.party_type)})</Text>
      <Text style={[s.cell, w(2)]}>{row.assigned_name || "Unassigned"}</Text>
      <Text style={[s.cell, w(3)]}>{row.type_label}</Text>
      <Text style={[s.cell, w(4), prio ? { color: prio.text, fontFamily: "Helvetica-Bold" } : s.muted]}>{prio ? prio.label : "—"}</Text>
      <Text style={[s.cell, w(5)]}>{row.due_at ? formatDateTime(row.due_at, now) : "No due time"}</Text>
      <View style={[{ paddingRight: 3 }, w(6)]}>
        <Text style={[s.pill, { backgroundColor: style.bg, color: style.text }]}>{TASK_STATE_LABEL[row.status].toUpperCase()}</Text>
      </View>
      <Text style={[s.cell, w(7)]}>{row.completed_at ? `${formatDateTime(row.completed_at, now)}${timing ? ` (${timing})` : ""}` : row.status === "overdue" && row.days_overdue != null ? `${row.days_overdue} d overdue` : "—"}</Text>
    </View>
  );
}

export function TaskReportPDF({ companyName, filters, employeeLabel, statusLabel, summary, rows, generatedAt, truncated }: TaskReportPdfInput) {
  const now = new Date();
  const pct = (v: number | null) => (v == null ? "—" : `${v}%`);
  return (
    <Document title="Task Report" author={companyName}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.eyebrow}>{companyName.toUpperCase()}</Text>
            <Text style={s.title}>Task Report</Text>
          </View>
          <View style={s.bandRight}>
            <Text style={s.bandLine}>Tasks due: {rangeLabel(filters.from, filters.to)}</Text>
            <Text style={s.bandLine}>Employee: {employeeLabel}   ·   Status: {statusLabel}</Text>
            <Text style={s.bandLine}>Generated {formatDateTime(generatedAt, now)}</Text>
          </View>
        </View>

        <View style={s.kpis}>
          <Kpi label="Tasks" value={String(summary.total)} sub="due in this period" />
          <Kpi label="Completed" value={String(summary.completed)} sub={`${summary.on_time} on time · ${summary.late} late`} />
          <Kpi label="Overdue" value={String(summary.overdue)} sub="open and past due" />
          <Kpi label="Pending" value={String(summary.pending)} sub="open, not yet due" />
          <Kpi label="Completion rate" value={pct(summary.completion_rate)} sub="completed of all tasks" />
          <Kpi label="Done on time" value={pct(summary.on_time_rate)} sub={`${summary.high_priority_open} high priority open`} last />
        </View>

        <View style={s.th} fixed>
          {COLS.map((col) => (
            <Text key={col.key} style={[s.thText, { width: `${col.w}%` }]}>{col.label}</Text>
          ))}
        </View>
        {rows.map((row, index) => <Row key={row.id} row={row} index={index} now={now} />)}
        {rows.length === 0 ? <Text style={[s.note, s.muted]}>No tasks match these filters.</Text> : null}
        {truncated ? <Text style={s.note}>Showing the first {rows.length} tasks. Narrow the date range to see the rest.</Text> : null}

        <View style={s.footer} fixed>
          <Text>{companyName} · Task Report</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
