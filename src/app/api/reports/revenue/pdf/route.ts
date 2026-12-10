/**
 * GET /api/reports/revenue/pdf?date_from=&date_to=&assigned_to=&status=&employee_label=&status_label=&company=
 *
 * Builds the Revenue Report PDF on the server, like the Lead Report and quotation PDFs: forwards the caller's JWT
 * to GET /reports/revenue (so the backend still decides which sales this user may see), pages through every row
 * (up to MAX_ROWS), renders with @react-pdf/renderer in Node, and streams the bytes back.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { RevenueReportPDF } from "@/features/reports/revenue/pdf/RevenueReportPDF";
import { API_BASE_URL } from "@/lib/api/auth";
import type { RevenueReportResponse } from "@/features/reports/revenue/types";

export const runtime = "nodejs";

const PAGE = 500; // the server's page cap
const MAX_ROWS = 5000;
const FORWARDED = ["date_from", "date_to", "assigned_to", "status"] as const;

async function fetchPage(authHeader: string, search: URLSearchParams, skip: number): Promise<Response> {
  const params = new URLSearchParams();
  for (const key of FORWARDED) {
    const value = search.get(key);
    if (value) params.set(key, value);
  }
  params.set("skip", String(skip));
  params.set("limit", String(PAGE));
  return fetch(`${API_BASE_URL}/reports/revenue?${params.toString()}`, { headers: { Authorization: authHeader }, cache: "no-store" });
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const search = request.nextUrl.searchParams;

  let first: RevenueReportResponse;
  const rows: RevenueReportResponse["items"] = [];
  try {
    const firstRes = await fetchPage(authHeader, search, 0);
    if (!firstRes.ok) {
      const body = await firstRes.text().catch(() => "");
      return new NextResponse(body || null, {
        status: firstRes.status,
        headers: { "Content-Type": firstRes.headers.get("Content-Type") ?? "application/json" },
      });
    }
    first = (await firstRes.json()) as RevenueReportResponse;
    rows.push(...first.items);
    while (rows.length < first.total && rows.length < MAX_ROWS) {
      const next = await fetchPage(authHeader, search, rows.length);
      if (!next.ok) break;
      const page = (await next.json()) as RevenueReportResponse;
      if (page.items.length === 0) break;
      rows.push(...page.items);
    }
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(RevenueReportPDF, {
        companyName: search.get("company") || "Ogera CRM",
        filters: { from: search.get("date_from") ?? undefined, to: search.get("date_to") ?? undefined },
        employeeLabel: search.get("employee_label") || "All employees",
        statusLabel: search.get("status_label") || "All statuses",
        summary: first.summary,
        rows: rows.slice(0, MAX_ROWS),
        generatedAt: first.generated_at,
        truncated: first.total > MAX_ROWS,
      }) as ReactElement<DocumentProps>,
    );
  } catch (err) {
    console.error("revenue report PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the PDF." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="revenue-report.pdf"', "Cache-Control": "no-store" },
  });
}
