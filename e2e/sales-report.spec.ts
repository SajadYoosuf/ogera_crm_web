import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

/** Long names on purpose: layouts usually break on real data. */
const deal = (id: number, over: Record<string, unknown> = {}) => ({
  id, deal_code: `DEAL-${String(id).padStart(3, "0")}`, customer_code: `LEAD-${String(id).padStart(3, "0")}`, lead_id: id,
  deal_name: "Muhammad Abdul Rahman Kunhimohammed - Overhead Water Tank 1000L", customer_name: "Muhammad Abdul Rahman Kunhimohammed",
  product: "Overhead Water Tank 1000L, Float Valve +2 more", deal_value: "50000.00", status: "open", stage: "Negotiation", stage_slug: "negotiation",
  assigned_to: 4, assigned_name: "Sam Sales", created_at: "2026-12-08T05:00:00+00:00", expected_closing_date: "2026-12-15",
  closed_at: null, final_amount: null, lost_reason: null, ...over,
});

const ROWS = [
  deal(1, { status: "won", stage: "Won", stage_slug: "won", closed_at: "2026-12-12T05:00:00+00:00", final_amount: "45000.00" }),
  deal(2, { status: "lost", stage: "Lost", stage_slug: "lost", closed_at: "2026-12-11T05:00:00+00:00", lost_reason: "Price too high", expected_closing_date: null }),
  deal(3), deal(4, { expected_closing_date: "2020-01-01" }), deal(5, { assigned_to: null, assigned_name: null, product: null }),
];

async function stub(page: Page, items = ROWS, total = items.length) {
  const requests: string[] = [];
  await mockApi(page);
  await page.route("**/api/v1/reports/sales**", (route) => {
    requests.push(new URL(route.request().url()).search);
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        summary: {
          total, open: 3, won: 1, lost: 1, win_rate: 50, open_value: "150000.00", won_value: "50000.00", lost_value: "50000.00", sales_amount: "45000.00",
          by_stage: [{ stage: "Negotiation", slug: "negotiation", count: 2, value: "100000.00" }, { stage: "First Call", slug: "first_call", count: 1, value: "50000.00" }],
          loss_reasons: [{ reason: "Price too high", count: 1 }],
        },
        items, total, skip: 0, limit: 25, generated_at: "2026-12-09T06:00:00+00:00",
      }),
    });
  });
  return requests;
}

test.describe("Sales Report", () => {
  test("is listed on the Reports page and opens", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports");
    await page.getByRole("link", { name: /Sales Report/ }).click();
    await expect(page.getByRole("heading", { name: "Sales Report", level: 1 })).toBeVisible();
  });

  test("shows every report field, the money summary and a rupee amount", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/sales");
    await expect(page.getByText("DEAL-001").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("₹45,000").first()).toBeVisible();
    await expect(page.getByText("Price too high").locator("visible=true").first()).toBeVisible();
    if (info.project.name === "desktop") {
      for (const heading of ["Deal", "Lead / Customer", "Deal value", "Status", "Sales stage", "Assigned to", "Product / service", "Created", "Expected close", "Actual close", "Final amount", "Lost reason"]) {
        await expect(page.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
      }
    }
    await page.screenshot({ path: `test-results/sales-report-${info.project.name}.png`, fullPage: true });
  });

  test("status filter has All and asks the server", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests = await stub(page);
    await page.goto("/dashboard/reports/sales?page=2");
    await expect(page.getByText("DEAL-001").locator("visible=true").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Status: All statuses" })).toBeVisible();
    await page.getByRole("button", { name: /^Status/ }).click();
    await page.getByRole("option", { name: "Won" }).click();
    await expect.poll(() => requests.some((r) => r.includes("status=won") && r.includes("skip=0"))).toBe(true);
  });

  test("downloads a PDF", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    // The PDF is built by a Next.js route that calls the backend from the server, which the browser stub cannot reach.
    let pdfRequest = "";
    await page.route("**/api/reports/sales/pdf**", (route) => {
      pdfRequest = route.request().url();
      return route.fulfill({ status: 200, headers: { "content-type": "application/pdf" }, body: "%PDF-1.4\n%%EOF" });
    });
    await page.goto("/dashboard/reports/sales");
    await expect(page.getByText("DEAL-001").locator("visible=true").first()).toBeVisible();
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Download PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^sales-report-.*\.pdf$/);
    expect(pdfRequest).toContain("date_from=");
  });

  test("shows the error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/reports/sales**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/reports/sales");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("empty result keeps the page usable", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page, [], 0);
    await page.goto("/dashboard/reports/sales");
    await expect(page.getByText("No deals for these filters")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  test("staff cannot open Reports", async ({ page }) => {
    await signInAs(page, { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" });
    await stub(page);
    await page.goto("/dashboard/reports/sales");
    await expect(page.getByText("You do not have access to reports")).toBeVisible();
  });

  for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["Small phone", 320, 568], ["iPhone SE", 375, 667], ["Foldable", 673, 841], ["iPad portrait", 768, 1024], ["iPad landscape", 1024, 768], ["Laptop", 1366, 768]] as const) {
    test(`no horizontal overflow at ${name} (${width}px)`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.setViewportSize({ width, height });
      await signInAs(page, ADMIN);
      await stub(page);
      await page.goto("/dashboard/reports/sales");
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
