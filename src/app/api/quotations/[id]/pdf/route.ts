/**
 * GET /api/quotations/[id]/pdf
 *
 * Builds the quote PDF on the server. The route:
 *   1. Forwards the caller's JWT to the FastAPI quote endpoint (GET /quotations/{id}),
 *      so the backend still decides whether this user may see the quote.
 *   2. Fetches the company profile (GET /settings/company) with the same JWT and
 *      converts the logo and signature URLs to base64 data URIs so react-pdf can
 *      embed them without a second round-trip from the renderer.
 *   3. Renders the quote with @react-pdf/renderer and streams the PDF bytes back.
 *      The token never appears in a URL.
 *
 * Spec: docs/quotations-consumer-spec.md §8 and §14.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { QuotePDFDocument, type CompanyInfo } from "@/features/quotations/pdf/QuotePDFDocument";
import type { QuotationResponse } from "@/features/quotations/types";

// react-pdf uses Node APIs, so this route must not run on the Edge runtime.
export const runtime = "nodejs";

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://192.168.0.105:8000").replace(/\/+$/, "");

/** Resolve a relative /uploads/… path or absolute http(s) URL to a full URL. */
function resolveUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_ORIGIN}${path}`;
}

/**
 * Fetch an image from `url` and return a base64 data URI.
 * Returns null if the fetch fails or the response is not an image.
 */
async function toDataUri(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const contentType = res.headers.get("Content-Type") ?? "image/png";
    if (!contentType.startsWith("image/")) return null;
    const buf = await res.arrayBuffer();
    const b64 = Buffer.from(buf).toString("base64");
    return `data:${contentType};base64,${b64}`;
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  // ── 1. Fetch quote + company in parallel ──────────────────────────────────
  let quoteRes: Response;
  let companyRes: Response;
  try {
    [quoteRes, companyRes] = await Promise.all([
      fetch(`${API_ORIGIN}/api/v1/quotations/${encodeURIComponent(id)}`, {
        headers: { Authorization: authHeader },
        cache: "no-store",
      }),
      fetch(`${API_ORIGIN}/api/v1/settings/company`, {
        headers: { Authorization: authHeader },
        cache: "no-store",
      }),
    ]);
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  if (!quoteRes.ok) {
    const body = await quoteRes.text().catch(() => "");
    return new NextResponse(body || null, {
      status: quoteRes.status,
      headers: { "Content-Type": quoteRes.headers.get("Content-Type") ?? "application/json" },
    });
  }

  const quote = (await quoteRes.json()) as QuotationResponse;

  // Company is optional — degrade gracefully if the endpoint fails (e.g. a staff
  // token without manager role) so the PDF still generates without branding.
  let company: CompanyInfo | null = null;
  if (companyRes.ok) {
    company = (await companyRes.json()) as CompanyInfo;
  }

  // ── 2. Resolve image URLs → base64 data URIs ─────────────────────────────
  const [logoSrc, signatureSrc] = await Promise.all([
    company?.company_logo_url ? toDataUri(resolveUrl(company.company_logo_url)) : Promise.resolve(null),
    company?.company_signature_url ? toDataUri(resolveUrl(company.company_signature_url)) : Promise.resolve(null),
  ]);

  // ── 3. Render PDF ─────────────────────────────────────────────────────────
  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(QuotePDFDocument, {
        quote,
        company,
        logoSrc,
        signatureSrc,
      }) as ReactElement<DocumentProps>,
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
