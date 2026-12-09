/**
 * GET /api/reports/products/pdf?date_from=&date_to=&assigned_to=&employee_label=&company=
 *
 * Builds the Product Report PDF on the server, like the other report PDFs: forwards the caller's JWT to
 * GET /reports/products (so the backend still decides who may read it), renders with
 * @react-pdf/renderer in Node, and streams the bytes back. The report has one row per product, so no paging.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { ProductReportPDF } from "@/features/reports/product/pdf/ProductReportPDF";
import { API_BASE_URL } from "@/lib/api/auth";
import type { ProductReportResponse } from "@/features/reports/product/types";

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

  let report: ProductReportResponse;
  try {
    const response = await fetch(`${API_BASE_URL}/reports/products?${params.toString()}`, { headers: { Authorization: authHeader }, cache: "no-store" });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      return new NextResponse(body || null, {
        status: response.status,
        headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
      });
    }
    report = (await response.json()) as ProductReportResponse;
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(ProductReportPDF, {
        companyName: search.get("company") || "Ogera CRM",
        filters: { from: search.get("date_from") ?? undefined, to: search.get("date_to") ?? undefined },
        employeeLabel: search.get("employee_label") || "All employees",
        summary: report.summary,
        rows: report.items,
        variants: report.variants,
        generatedAt: report.generated_at,
      }) as ReactElement<DocumentProps>,
    );
  } catch (err) {
    console.error("product report PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the PDF." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="products-report.pdf"', "Cache-Control": "no-store" },
  });
}
