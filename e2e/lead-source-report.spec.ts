import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

/** Long names on purpose: layouts usually break on real data. */
const source = (id: number, over: Record<string, unknown> = {}) => ({
  source_id: id, name: "Muhammad Abdul Rahman Kunhimohammed Referral Network", rank: id, leads: 40, share: 62.5, contacted_leads: 36, contact_rate: 90,
  converted_leads: 10, conversion_rate: 25, lost_leads: 5, open_leads: 25, sales_count: 6, sales_value: "250000.00", avg_first_reply_minutes: 125, ...over,
});

const ROWS = [source(1), source(2, { name: "Meta Ads", leads: 20, share: 31.3, converted_leads: 0, conversion_rate: 0, sales_count: 0, sales_value: "0.00", avg_first_reply_minutes: 12 }),
  source(3, { name: "Cold Calls", leads: 0, share: null, contacted_leads: 0, contact_rate: null, converted_leads: 0, conversion_rate: null, lost_leads: 0, open_leads: 0, sales_count: 0, sales_value: "0.00", avg_first_reply_minutes: null })];

async function stub(page: Page, items = ROWS, total = items.length) {
  const requests: string[] = [];
  await mockApi(page);
  await page.route("**/api/v1/reports/lead-sources**", (route) => {
    requests.push(new URL(route.request().url()).search);
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        summary: {
          total: 64, sources_with_leads: 2, contacted_leads: 42, contact_rate: 65.6, converted_leads: 10, conversion_rate: 15.6, lost_leads: 5, open_leads: 49,
          sales_count: 6, sales_value: "250000.00", avg_first_reply_minutes: 95,
          top_by_volume: { name: "Referral Network", leads: 40 }, top_by_conversion: { name: "Referral Network", conversion_rate: 25, leads: 40 },
        },
        items, total, generated_at: "2026-12-09T06:00:00+00:00",
      }),
    });
  });
  return requests;
}

test.describe("Lead Source Report", () => {
  test("is listed on the Reports page and opens", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports");
    await page.getByRole("link", { name: /Lead Source Report/ }).click();
    await expect(page.getByRole("heading", { name: "Lead Source Report", level: 1 })).toBeVisible();
  });

  test("shows every report field, the money summary and a rupee amount", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/lead-sources");
    await expect(page.getByText("Meta Ads").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("₹2,50,000").first()).toBeVisible();
    await expect(page.getByText("Best conversion")).toBeVisible();
    if (info.project.name === "desktop") {
      for (const heading of ["Source", "Leads", "Contacted", "Converted", "Conversion rate", "Lost", "Still open", "First reply", "Sales value"]) {
        await expect(page.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
      }
    }
    await page.screenshot({ path: `test-results/lead-sources-${info.project.name}.png`, fullPage: true });
  });

  test("employee filter asks the server", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests = await stub(page);
    await page.goto("/dashboard/reports/lead-sources?employee=4");
    await expect(page.getByText("Meta Ads").locator("visible=true").first()).toBeVisible();
    await expect.poll(() => requests.some((r) => r.includes("assigned_to=4") && r.includes("date_from="))).toBe(true);
  });

  test("downloads a PDF", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    // The PDF is built by a Next.js route that calls the backend from the server, which the browser stub cannot reach.
    let pdfRequest = "";
    await page.route("**/api/reports/lead-sources/pdf**", (route) => {
      pdfRequest = route.request().url();
      return route.fulfill({ status: 200, headers: { "content-type": "application/pdf" }, body: "%PDF-1.4\n%%EOF" });
    });
    await page.goto("/dashboard/reports/lead-sources");
    await expect(page.getByText("Meta Ads").locator("visible=true").first()).toBeVisible();
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Download PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^lead-sources-.*\.pdf$/);
    expect(pdfRequest).toContain("date_from=");
  });

  test("shows the error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/reports/lead-sources**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/reports/lead-sources");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("empty result keeps the page usable", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page, [], 0);
    await page.goto("/dashboard/reports/lead-sources");
    await expect(page.getByText("No leads for these filters")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  test("staff cannot open Reports", async ({ page }) => {
    await signInAs(page, { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" });
    await stub(page);
    await page.goto("/dashboard/reports/lead-sources");
    await expect(page.getByText("You do not have access to reports")).toBeVisible();
  });

  for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["Small phone", 320, 568], ["iPhone SE", 375, 667], ["Foldable", 673, 841], ["iPad portrait", 768, 1024], ["iPad landscape", 1024, 768], ["Laptop", 1366, 768]] as const) {
    test(`no horizontal overflow at ${name} (${width}px)`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.setViewportSize({ width, height });
      await signInAs(page, ADMIN);
      await stub(page);
      await page.goto("/dashboard/reports/lead-sources");
      await expect(page.getByText("Meta Ads").locator("visible=true").first()).toBeVisible();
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
