import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

/** Long names on purpose: layouts usually break on real data. */
const invoice = (id: number, over: Record<string, unknown> = {}) => ({
  id, payment_code: `PAY-${String(id).padStart(3, "0")}`, payment_count: 2, invoice_no: `INV-2026-${String(id).padStart(4, "0")}`,
  deal_code: `DEAL-${String(id).padStart(3, "0")}`, customer_name: "Muhammad Abdul Rahman Kunhimohammed",
  invoice_amount: "50000.00", paid_amount: "30000.00", balance_due: "20000.00", refunded_amount: "0.00", status: "partial",
  payment_date: "2026-12-08T05:00:00+00:00", method: "upi", methods: ["cash", "upi"], due_date: null, sold_at: "2026-12-05T05:00:00+00:00",
  assigned_to: 4, assigned_name: "Sam Sales", ...over,
});

const ROWS = [
  invoice(1),
  invoice(2, { status: "paid", paid_amount: "50000.00", balance_due: "0.00", payment_count: 1 }),
  invoice(3, { status: "unpaid", paid_amount: "0.00", payment_code: null, payment_date: null, method: null, methods: [], payment_count: 0 }),
  invoice(4, { status: "refunded", paid_amount: "15000.00", balance_due: "0.00", refunded_amount: "15000.00" }),
];

async function stub(page: Page, items = ROWS, total = items.length) {
  const requests: string[] = [];
  await mockApi(page);
  await page.route("**/api/v1/reports/revenue**", (route) => {
    requests.push(new URL(route.request().url()).search);
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        summary: {
          total, invoiced: "150000.00", collected: "80000.00", outstanding: "70000.00", refunded: "15000.00", net_revenue: "80000.00", collection_rate: 53.3,
          by_status: [{ status: "paid", count: 1, amount: "50000.00" }, { status: "partial", count: 1, amount: "20000.00" }, { status: "unpaid", count: 1, amount: "50000.00" }, { status: "refunded", count: 1, amount: "15000.00" }],
          by_method: [{ method: "upi", label: "UPI", count: 2, amount: "60000.00" }, { method: "cash", label: "Cash", count: 1, amount: "20000.00" }],
        },
        items, total, skip: 0, limit: 25, generated_at: "2026-12-09T06:00:00+00:00",
      }),
    });
  });
  return requests;
}

test.describe("Revenue Report", () => {
  test("is listed on the Reports page and opens", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports");
    await page.getByRole("link", { name: /Revenue Report/ }).click();
    await expect(page.getByRole("heading", { name: "Revenue Report", level: 1 })).toBeVisible();
  });

  test("shows every report field, the money summary and a rupee amount", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/revenue");
    await expect(page.getByText("DEAL-001").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("₹80,000").first()).toBeVisible();
    await expect(page.getByText("PAY-001").locator("visible=true").first()).toBeVisible();
    if (info.project.name === "desktop") {
      for (const heading of ["Payment", "Deal", "Invoice amount", "Paid amount", "Balance due", "Status", "Payment date", "Method", "Due date", "Refunded", "Sold by"]) {
        await expect(page.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
      }
    }
    await page.screenshot({ path: `test-results/revenue-report-${info.project.name}.png`, fullPage: true });
  });

  test("status filter has All and asks the server", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests = await stub(page);
    await page.goto("/dashboard/reports/revenue?page=2");
    await expect(page.getByText("DEAL-001").locator("visible=true").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Status: All statuses" })).toBeVisible();
    await page.getByRole("button", { name: /^Status/ }).click();
    await page.getByRole("option", { name: "Partially paid" }).click();
    await expect.poll(() => requests.some((r) => r.includes("status=partial") && r.includes("skip=0"))).toBe(true);
  });

  test("downloads a PDF", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    // The PDF is built by a Next.js route that calls the backend from the server, which the browser stub cannot reach.
    let pdfRequest = "";
    await page.route("**/api/reports/revenue/pdf**", (route) => {
      pdfRequest = route.request().url();
      return route.fulfill({ status: 200, headers: { "content-type": "application/pdf" }, body: "%PDF-1.4\n%%EOF" });
    });
    await page.goto("/dashboard/reports/revenue");
    await expect(page.getByText("DEAL-001").locator("visible=true").first()).toBeVisible();
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Download PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^revenue-report-.*\.pdf$/);
    expect(pdfRequest).toContain("date_from=");
  });

  test("shows the error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/reports/revenue**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/reports/revenue");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("empty result keeps the page usable", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page, [], 0);
    await page.goto("/dashboard/reports/revenue");
    await expect(page.getByText("No invoices for these filters")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  test("staff cannot open Reports", async ({ page }) => {
    await signInAs(page, { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" });
    await stub(page);
    await page.goto("/dashboard/reports/revenue");
    await expect(page.getByText("You do not have access to reports")).toBeVisible();
  });

  for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["Small phone", 320, 568], ["iPhone SE", 375, 667], ["Foldable", 673, 841], ["iPad portrait", 768, 1024], ["iPad landscape", 1024, 768], ["Laptop", 1366, 768]] as const) {
    test(`no horizontal overflow at ${name} (${width}px)`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.setViewportSize({ width, height });
      await signInAs(page, ADMIN);
      await stub(page);
      await page.goto("/dashboard/reports/revenue");
      await expect(page.getByText("DEAL-001").locator("visible=true").first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      // The page itself must never scroll: only <main> does. A stray absolute element used to make the window scroll and show a blank strip.
      const windowScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      expect(windowScroll, "window scrolls").toBeLessThanOrEqual(0);
      const inner = await page.evaluate(() => { const m = document.querySelector("main"); return m ? m.scrollWidth - m.clientWidth : 0; });
      expect(overflow, "page overflow").toBeLessThanOrEqual(0);
      expect(inner, "main overflow").toBeLessThanOrEqual(0);
    });
  }
});
