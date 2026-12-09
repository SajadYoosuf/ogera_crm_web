/**
 * GET /api/reports/lead-sources/pdf?date_from=&date_to=&assigned_to=&employee_label=&company=
 *
 * Builds the Lead Source PDF on the server, like the other report PDFs: forwards the caller's JWT to
 * GET /reports/lead-sources (so the backend still decides who may read it), renders with
 * @react-pdf/renderer in Node, and streams the bytes back. The report has one row per source, so no paging.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { LeadSourcePDF } from "@/features/reports/leadsource/pdf/LeadSourcePDF";
import { API_BASE_URL } from "@/lib/api/auth";
import type { SourceReportResponse } from "@/features/reports/leadsource/types";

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

  let report: SourceReportResponse;
  try {
    const response = await fetch(`${API_BASE_URL}/reports/lead-sources?${params.toString()}`, { headers: { Authorization: authHeader }, cache: "no-store" });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      return new NextResponse(body || null, {
        status: response.status,
        headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
      });
    }
    report = (await response.json()) as SourceReportResponse;
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(LeadSourcePDF, {
        companyName: search.get("company") || "Ogera CRM",
        filters: { from: search.get("date_from") ?? undefined, to: search.get("date_to") ?? undefined },
        employeeLabel: search.get("employee_label") || "All employees",
        summary: report.summary,
        rows: report.items,
        generatedAt: report.generated_at,
      }) as ReactElement<DocumentProps>,
    );
  } catch (err) {
    console.error("lead source PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the PDF." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="lead-sources-report.pdf"', "Cache-Control": "no-store" },
  });
}
