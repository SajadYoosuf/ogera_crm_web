/**
 * GET /api/sales/[id]/pdf
 *
 * Builds the printable bill (or GST tax invoice) for one sale on the server.
 *   1. Forwards the caller's JWT to the FastAPI bill endpoint (GET /sales/{id}/bill). The backend
 *      still decides whether this user may see the sale, so a sale outside their branch is a 404 here too.
 *      The endpoint also carries the company block, so staff roles that cannot read /settings/company
 *      still get a branded bill.
 *   2. Converts the logo and signature URLs to base64 data URIs so react-pdf can embed them.
 *   3. Renders with @react-pdf/renderer and returns the PDF bytes. The token never appears in a URL.
 */

import { createElement, type ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { SaleBillDocument } from "@/features/sales/pdf/SaleBillDocument";
import type { SaleBill } from "@/features/sales/bill/types";
import { API_ORIGIN } from "@/lib/api/auth";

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
  if (!/^\d+$/.test(id)) return NextResponse.json({ detail: "Sale not found" }, { status: 404 });

  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });

  let billRes: Response;
  try {
    billRes = await fetch(`${API_ORIGIN}/api/v1/sales/${id}/bill`, {
      headers: { Authorization: authHeader },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }

  if (!billRes.ok) {
    const body = await billRes.text().catch(() => "");
    return new NextResponse(body || null, {
      status: billRes.status,
      headers: { "Content-Type": billRes.headers.get("Content-Type") ?? "application/json" },
    });
  }

  const bill = (await billRes.json()) as SaleBill;
  const [logoSrc, signatureSrc] = await Promise.all([
    bill.company.logo_url ? toDataUri(resolveUrl(bill.company.logo_url)) : Promise.resolve(null),
    bill.company.signature_url ? toDataUri(resolveUrl(bill.company.signature_url)) : Promise.resolve(null),
  ]);

  let pdf: Buffer;
  try {
    pdf = await renderToBuffer(
      createElement(SaleBillDocument, { bill, logoSrc, signatureSrc }) as ReactElement<DocumentProps>,
    );
  } catch (err) {
    console.error("sale bill PDF render failed", err);
    return NextResponse.json({ detail: "Could not build the bill." }, { status: 500 });
  }

  const kind = bill.document_type === "tax_invoice" ? "invoice" : "bill";
  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${kind}-${bill.sale_no}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
