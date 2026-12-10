/**
 * GET /api/reports/leads/pdf?date_from=&date_to=&assigned_to=&status=&employee_label=&status_label=&company=
 *
 * Builds the Lead Report PDF on the server, the same way the quotation PDF is built:
 *   1. Forwards the caller's JWT to GET /reports/leads, so the backend still decides which leads this
 *      user may see. The token never appears in a URL.
 *   2. Pages through the report (500 rows a page, up to MAX_ROWS) so the PDF holds every row.
 *   3. Renders it with @react-pdf/renderer and streams the bytes back.
 *
 * It renders in Node on purpose: the browser build of react-pdf cannot find its standard fonts here
 * (two copies of pdfkit are installed), and Node needs no font files.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { LeadReportPDF } from "@/features/reports/pdf/LeadReportPDF";
import { API_BASE_URL } from "@/lib/api/auth";
import { REPORT_MAX_PAGE } from "@/features/reports/api/reports";
import type { LeadReportResponse } from "@/features/reports/types";

export const runtime = "nodejs";

const MAX_ROWS = 5000;

const FORWARDED = ["date_from", "date_to", "assigned_to", "status"] as const;

async function fetchPage(authHeader: string, search: URLSearchParams, skip: number): Promise<Response> {
  const params = new URLSearchParams();
  for (const key of FORWARDED) {
    const value = search.get(key);
    if (value) params.set(key, value);
  }
  params.set("skip", String(skip));
  params.set("limit", String(REPORT_MAX_PAGE));
  return fetch(`${API_BASE_URL}/reports/leads?${params.toString()}`, { headers: { Authorization: authHeader }, cache: "no-store" });
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const search = request.nextUrl.searchParams;

  let first: LeadReportResponse;
  const rows: LeadReportResponse["items"] = [];
  try {
    const firstRes = await fetchPage(authHeader, search, 0);
    if (!firstRes.ok) {
      const body = await firstRes.text().catch(() => "");
      return new NextResponse(body || null, {
        status: firstRes.status,
        headers: { "Content-Type": firstRes.headers.get("Content-Type") ?? "application/json" },
      });
    }
    first = (await firstRes.json()) as LeadReportResponse;
    rows.push(...first.items);
    while (rows.length < first.total && rows.length < MAX_ROWS) {
      const next = await fetchPage(authHeader, search, rows.length);
      if (!next.ok) break;
      const page = (await next.json()) as LeadReportResponse;
      if (page.items.length === 0) break;
      rows.push(...page.items);
    }
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(LeadReportPDF, {
        companyName: search.get("company") || "Ogera CRM",
        filters: {
          from: search.get("date_from") ?? undefined,
          to: search.get("date_to") ?? undefined,
        },
        employeeLabel: search.get("employee_label") || "All employees",
        statusLabel: search.get("status_label") || "All statuses",
        summary: first.summary,
        rows: rows.slice(0, MAX_ROWS),
        generatedAt: first.generated_at,
        truncated: first.total > MAX_ROWS,
      }) as ReactElement<DocumentProps>,
    );
  } catch (err) {
    console.error("lead report PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the PDF." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="lead-report.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
