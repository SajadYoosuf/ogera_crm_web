import type { Employee } from "@/lib/api/employees";
import { formatPhone, roleLabel } from "./shared";

const HEADER = ["Name", "Email", "Phone", "Role", "Branch", "Status", "Joined"];

const rowsOf = (rows: Employee[], branchName: (code: string | null | undefined) => string) =>
  rows.map((e) => [
    e.name, e.email, formatPhone(e.phone), roleLabel(e.role), branchName(e.branch), e.is_active ? "Active" : "Inactive",
    e.created_at ? new Date(e.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "",
  ]);

function save(content: string, type: string, extension: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `employees-${new Date().toISOString().slice(0, 10)}.${extension}`;
  link.click();
  URL.revokeObjectURL(url);
}

/** CSV cell: quoted, with spreadsheet formulas neutralised. */
const csvCell = (value: string) => `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

export function downloadCsv(rows: Employee[], branchName: (code: string | null | undefined) => string) {
  const csv = [HEADER, ...rowsOf(rows, branchName)].map((line) => line.map(csvCell).join(",")).join("\r\n");
  save(csv, "text/csv;charset=utf-8", "csv");
}

/** SpreadsheetML that Excel opens natively. Every cell is a String, so phone numbers keep their leading characters. */
export function downloadXls(rows: Employee[], branchName: (code: string | null | undefined) => string) {
  const escape = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const row = (cells: string[]) => `<Row>${cells.map((v) => `<Cell><Data ss:Type="String">${escape(v)}</Data></Cell>`).join("")}</Row>`;
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Employees"><Table>${[HEADER, ...rowsOf(rows, branchName)].map(row).join("")}</Table></Worksheet></Workbook>`;
  save(xml, "application/vnd.ms-excel", "xls");
}
