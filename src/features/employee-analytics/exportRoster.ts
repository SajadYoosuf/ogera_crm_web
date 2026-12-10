import { downloadCsv } from "@/lib/shared/csv";
import type { DirectoryRow } from "./types";

const METRIC_COLUMNS: [key: string, header: string][] = [
  ["sales_value", "Sales value"], ["leads_converted", "Conversions"], ["conversion_rate", "New-lead conversion rate %"],
  ["activities", "Activities"], ["followups_completed", "Follow-ups completed"], ["overdue", "Overdue follow-ups"],
  ["median_response_min", "First response (median minutes)"],
];

/** A leading =, +, - or @ makes a spreadsheet run the cell as a formula, so typed text is quoted with an apostrophe. */
const safeText = (value: string) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

export function rosterRows(rows: DirectoryRow[]): { header: string[]; body: string[][] } {
  return {
    header: ["Employee", "Role", "Branch", ...METRIC_COLUMNS.map(([, h]) => h), "Target progress %", "Flags"],
    body: rows.map((r) => [
      safeText(r.name), safeText(r.role_name), safeText(r.branch ?? ""),
      ...METRIC_COLUMNS.map(([key]) => String(r.metrics[key]?.value ?? "")),
      String(r.attainment ?? ""),
      safeText(r.flags.map((f) => f.title).join("; ")),
    ]),
  };
}

/** Downloads exactly what the roster is showing: same people, same order. */
export function exportRoster(rows: DirectoryRow[], from: string, to: string): void {
  const { header, body } = rosterRows(rows);
  downloadCsv(`employee-analytics-${from}-to-${to}.csv`, header, body);
}
