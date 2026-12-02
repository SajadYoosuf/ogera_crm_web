/**
 * GET /api/quotations/[id]/pdf
 *
 * Builds the quote PDF on the server. The route:
 *   1. forwards the caller's JWT to the FastAPI quote endpoint (GET /quotations/{id}),
 *      so the backend still decides whether this user may see the quote;
 *   2. renders the quote with @react-pdf/renderer;
 *   3. streams the PDF bytes back. The token never appears in a URL.
 *
 * Spec: docs/quotations-consumer-spec.md §8 and §14.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { QuotePDFDocument } from "@/features/quotations/pdf/QuotePDFDocument";
import type { QuotationResponse } from "@/features/quotations/types";

// react-pdf uses Node APIs, so this route must not run on the Edge runtime.
export const runtime = "nodejs";

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://192.168.0.105:8000").replace(/\/+$/, "");

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_ORIGIN}/api/v1/quotations/${encodeURIComponent(id)}`, {
      headers: { Authorization: authHeader },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  if (!upstream.ok) {
    // Pass the backend's status and message through (401, 403, 404…).
    const body = await upstream.text().catch(() => "");
    return new NextResponse(body || null, {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
    });
  }

  const quote = (await upstream.json()) as QuotationResponse;

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(QuotePDFDocument, { quote }) as ReactElement<DocumentProps>,
    );
  } catch (err) {
    console.error("quote PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the PDF." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="quote-${quote.quote_no}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
