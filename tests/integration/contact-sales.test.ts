/**
 * Integration test — GET /contacts/{id}/sales
 *
 * Hits the real running backend. Requires two env vars in .env.local:
 *
 *   INTEGRATION_TEST_EMAIL=your@email.com
 *   INTEGRATION_TEST_PASSWORD=YourPassword
 *
 * Run with:  npm run test:integration
 */

import { beforeAll, describe, expect, it } from "vitest";

const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
const EMAIL = process.env.INTEGRATION_TEST_EMAIL;
const PASSWORD = process.env.INTEGRATION_TEST_PASSWORD;

const skip = !EMAIL || !PASSWORD;

async function login(): Promise<string> {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`Login failed: ${res.status} ${await res.text()}`);
  const body = await res.json();
  return body.access_token as string;
}

async function firstContactId(token: string): Promise<number> {
  const res = await fetch(`${BASE}/api/v1/contacts?limit=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`GET /contacts failed: ${res.status} ${await res.text()}`);
  const body = await res.json();
  if (!body.items?.length) throw new Error("No contacts found in this tenant — cannot run test.");
  return body.items[0].id as number;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe.skipIf(skip)("GET /contacts/{id}/sales — live backend", () => {
  let token: string;
  let contactId: number;

  beforeAll(async () => {
    token = await login();
    contactId = await firstContactId(token);
  });

  it("returns 200 with correct top-level shape", async () => {
    const res = await fetch(`${BASE}/api/v1/contacts/${contactId}/sales`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await res.json();
    expect(res.status, JSON.stringify(body)).toBe(200);
    expect(body).toHaveProperty("summary");
    expect(body).toHaveProperty("items");
    expect(Array.isArray(body.items)).toBe(true);
  });

  it("summary has the three required numeric fields", async () => {
    const res = await fetch(`${BASE}/api/v1/contacts/${contactId}/sales`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { summary } = await res.json();
    expect(typeof summary.total_count).toBe("number");
    expect(typeof summary.lifetime_value).toBe("string");
    expect(typeof summary.outstanding_balance).toBe("string");
    // Decimal strings — parseable as numbers
    expect(Number.isFinite(Number(summary.lifetime_value))).toBe(true);
    expect(Number.isFinite(Number(summary.outstanding_balance))).toBe(true);
  });

  it("summary.total_count matches items array length", async () => {
    const res = await fetch(`${BASE}/api/v1/contacts/${contactId}/sales`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { summary, items } = await res.json();
    expect(items.length).toBe(summary.total_count);
  });

  it("each sale item has the required SaleListItem fields", async () => {
    const res = await fetch(`${BASE}/api/v1/contacts/${contactId}/sales`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { items } = await res.json();
    if (items.length === 0) return; // empty is valid — shape test passes trivially

    const sale = items[0];
    expect(typeof sale.id).toBe("number");
    expect(typeof sale.sale_no).toBe("string");
    expect(typeof sale.sold_at).toBe("string");
    expect(["pipeline", "direct"]).toContain(sale.source);
    expect(["placed", "confirmed", "delivered", "cancelled"]).toContain(sale.order_status);
    expect(["unpaid", "partial", "paid"]).toContain(sale.payment_status);
    expect(typeof sale.total_amount).toBe("string");
    expect(typeof sale.balance_due).toBe("string");
    expect(typeof sale.items_summary).toBe("string");
  });

  it("items are ordered newest first (sold_at desc)", async () => {
    const res = await fetch(`${BASE}/api/v1/contacts/${contactId}/sales`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { items } = await res.json();
    if (items.length < 2) return;

    for (let i = 1; i < items.length; i++) {
      const prev = new Date(items[i - 1].sold_at).getTime();
      const curr = new Date(items[i].sold_at).getTime();
      expect(prev, `item[${i - 1}] sold_at should be >= item[${i}] sold_at`).toBeGreaterThanOrEqual(curr);
    }
  });

  it("returns 401 without a token", async () => {
    const res = await fetch(`${BASE}/api/v1/contacts/${contactId}/sales`);
    expect(res.status).toBe(401);
  });

  it("returns 404 for a nonexistent contact", async () => {
    const res = await fetch(`${BASE}/api/v1/contacts/999999999/sales`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(404);
  });
});

describe("GET /contacts/{id}/sales — credentials missing", () => {
  it.skipIf(!skip)("skips when INTEGRATION_TEST_EMAIL / PASSWORD are not set", () => {
    // This test exists so the suite shows something, not an empty file.
    expect(skip).toBe(true);
  });
});
