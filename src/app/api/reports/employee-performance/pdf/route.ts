/**
 * GET /api/reports/employee-performance/pdf?date_from=&date_to=&assigned_to=&employee_label=&company=
 *
 * Builds the Employee Performance PDF on the server, like the other report PDFs: forwards the caller's JWT to
 * GET /reports/employee-performance (so the backend still decides who may read it), renders with
 * @react-pdf/renderer in Node, and streams the bytes back. The report has one row per employee, so no paging.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { EmployeePerformancePDF } from "@/features/reports/performance/pdf/EmployeePerformancePDF";
import { API_BASE_URL } from "@/lib/api/auth";
import type { PerformanceReportResponse } from "@/features/reports/performance/types";

export const runtime = "nodejs";

const FORWARDED = ["date_from", "date_to", "assigned_to"] as const;

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const search = request.nextUrl.searchParams;

  const params = new URLSearchParams();
  for (const key of FORWARDED) {
    const value = search.get(key);
    if (value) params.set(key, value);
  }

  let report: PerformanceReportResponse;
  try {
    const response = await fetch(`${API_BASE_URL}/reports/employee-performance?${params.toString()}`, { headers: { Authorization: authHeader }, cache: "no-store" });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      return new NextResponse(body || null, {
        status: response.status,
        headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
      });
    }
    report = (await response.json()) as PerformanceReportResponse;
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(EmployeePerformancePDF, {
        companyName: search.get("company") || "Ogera CRM",
        filters: { from: search.get("date_from") ?? undefined, to: search.get("date_to") ?? undefined },
        employeeLabel: search.get("employee_label") || "All employees",
        summary: report.summary,
        rows: report.items,
        generatedAt: report.generated_at,
      }) as ReactElement<DocumentProps>,
    );
  } catch (err) {
    console.error("employee performance PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the PDF." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="employee-performance-report.pdf"', "Cache-Control": "no-store" },
  });
}
