/**
 * GET /api/invoices/[id]/pdf
 *
 * Builds the printable invoice on the server, following /api/quotations/[id]/pdf. The route:
 *   1. Forwards the caller's JWT to the FastAPI invoice endpoint (GET /invoices/{id}), so the backend still decides
 *      whether this user may see the invoice; one outside their scope is a 404 here too. The invoice carries its own
 *      company and customer snapshot, so staff who cannot read /settings/company still get a branded document.
 *   2. Refuses a draft: a draft has no number yet and must not circulate.
 *   3. Converts the logo and signature URLs to base64 data URIs so react-pdf can embed them, renders
 *      InvoiceDocument with @react-pdf/renderer and returns the PDF bytes. The token never appears in a URL.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { InvoiceDocument } from "@/features/invoices/pdf/InvoiceDocument";
import { invoicePdfFileName } from "@/features/invoices/pdf/invoicePdf";
import type { InvoiceDetail } from "@/features/invoices/types";

// react-pdf uses Node APIs, so this route must not run on the Edge runtime.
export const runtime = "nodejs";

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://192.168.0.105:8000").replace(/\/+$/, "");

/** Resolve a relative /uploads/… path or absolute http(s) URL to a full URL. */
function resolveUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_ORIGIN}${path}`;
}

/** Fetch an image and return it as a base64 data URI, or null when it cannot be read. */
async function toDataUri(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const contentType = res.headers.get("Content-Type") ?? "image/png";
    if (!contentType.startsWith("image/")) return null;
    return `data:${contentType};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ detail: "Invoice not found" }, { status: 404 });

  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });

  let res: Response;
  try {
    res = await fetch(`${API_ORIGIN}/api/v1/invoices/${id}`, { headers: { Authorization: authHeader }, cache: "no-store" });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return new NextResponse(body || null, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") ?? "application/json" },
    });
  }

  const invoice = (await res.json()) as InvoiceDetail;
  if (invoice.status === "draft" || !invoice.invoice_no) {
    return NextResponse.json({ detail: "Issue the invoice before downloading it." }, { status: 422 });
  }

  const [logoSrc, signatureSrc] = await Promise.all([
    invoice.company.logo_url ? toDataUri(resolveUrl(invoice.company.logo_url)) : Promise.resolve(null),
    invoice.company.signature_url ? toDataUri(resolveUrl(invoice.company.signature_url)) : Promise.resolve(null),
  ]);

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(createElement(InvoiceDocument, { invoice, logoSrc, signatureSrc }) as ReactElement<DocumentProps>);
  } catch (err) {
    console.error("invoice PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the invoice PDF." }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${invoicePdfFileName(invoice.invoice_no)}"`,
      "Cache-Control": "no-store",
    },
  });
}
