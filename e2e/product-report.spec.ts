import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

/** Long names on purpose: layouts usually break on real data. */
const product = (id: number, over: Record<string, unknown> = {}) => ({
  product_id: id, name: "Overhead Water Tank 1000 Litre Heavy Duty", sku: `SKU-${id}`, price: "12500.00", is_active: true,
  variants: [{ field: "material", label: "Material", value: "Steel" }], rank: id, leads: 40, share: 62.5, quoted_leads: 20, sold_leads: 10,
  conversion_rate: 25, quantity: "55", interest_value: "687500.00", sales_value: "125000.00", ...over,
});

const ROWS = [product(1), product(2, { name: "Float Valve", variants: [], leads: 12, share: 18.8, sold_leads: 0, conversion_rate: 0, sales_value: "0.00" }),
  product(3, { name: "Never Asked", leads: 0, share: null, quoted_leads: 0, sold_leads: 0, conversion_rate: null, quantity: "0", interest_value: "0.00", sales_value: "0.00" })];

const VARIANTS = [{ field: "material", label: "Material", options: [
  { value: "Steel", products: 1, leads: 40, share: 77, sold_leads: 10, conversion_rate: 25, sales_value: "125000.00" },
  { value: "Plastic", products: 2, leads: 12, share: 23, sold_leads: 0, conversion_rate: 0, sales_value: "0.00" }] }];

async function stub(page: Page, items = ROWS, total = items.length, variants: unknown[] = VARIANTS) {
  const requests: string[] = [];
  await mockApi(page);
  await page.route("**/api/v1/reports/products**", (route) => {
    requests.push(new URL(route.request().url()).search);
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        summary: {
          leads: 64, products_listed: 8, products_with_leads: 2, quoted_leads: 20, sold_leads: 10, conversion_rate: 15.6, interest_value: "687500.00", sales_value: "125000.00",
          top_product: { name: "Overhead Water Tank", leads: 40 }, top_by_conversion: { name: "Overhead Water Tank", conversion_rate: 25, leads: 40 },
          top_variant: variants.length ? { field_label: "Material", value: "Steel", leads: 40 } : null, has_variants: variants.length > 0,
        },
        items, variants, total, generated_at: "2026-12-09T06:00:00+00:00",
      }),
    });
  });
  return requests;
}

test.describe("Product Report", () => {
  test("is listed on the Reports page and opens", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports");
    await page.getByRole("link", { name: /Product Report/ }).click();
    await expect(page.getByRole("heading", { name: "Product Report", level: 1 })).toBeVisible();
  });

  test("shows every report field, the money summary and a rupee amount", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/products");
    await expect(page.getByText("Float Valve").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("₹1,25,000").first()).toBeVisible();
    await expect(page.getByText("Most wanted variant")).toBeVisible();
    if (info.project.name === "desktop") {
      for (const heading of ["Product", "Price", "Leads", "Quoted", "Sold", "Conversion rate", "Quantity", "Interest value", "Sales value"]) {
        await expect(page.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
      }
    }
    await page.screenshot({ path: `test-results/product-report-${info.project.name}.png`, fullPage: true });
  });

  test("shows the variant section only when a variant field exists", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/products");
    await expect(page.getByRole("heading", { name: "Variants", exact: true })).toBeVisible();
    await expect(page.getByText("Plastic").locator("visible=true").first()).toBeVisible();
    await page.unroute("**/api/v1/reports/products**");
    await stub(page, ROWS, ROWS.length, []);
    await page.reload();
    await expect(page.getByText("Float Valve").locator("visible=true").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Variants", exact: true })).toHaveCount(0);
  });

  test("employee filter asks the server", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests = await stub(page);
    await page.goto("/dashboard/reports/products?employee=4");
    await expect(page.getByText("Float Valve").locator("visible=true").first()).toBeVisible();
    await expect.poll(() => requests.some((r) => r.includes("assigned_to=4") && r.includes("date_from="))).toBe(true);
  });

  test("downloads a PDF", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    // The PDF is built by a Next.js route that calls the backend from the server, which the browser stub cannot reach.
    let pdfRequest = "";
    await page.route("**/api/reports/products/pdf**", (route) => {
      pdfRequest = route.request().url();
      return route.fulfill({ status: 200, headers: { "content-type": "application/pdf" }, body: "%PDF-1.4\n%%EOF" });
    });
    await page.goto("/dashboard/reports/products");
    await expect(page.getByText("Float Valve").locator("visible=true").first()).toBeVisible();
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Download PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^product-report-.*\.pdf$/);
    expect(pdfRequest).toContain("date_from=");
  });

  test("shows the error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/reports/products**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/reports/products");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("empty result keeps the page usable", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page, [], 0);
    await page.goto("/dashboard/reports/products");
    await expect(page.getByText("No products for these filters")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  test("staff cannot open Reports", async ({ page }) => {
    await signInAs(page, { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" });
    await stub(page);
    await page.goto("/dashboard/reports/products");
    await expect(page.getByText("You do not have access to reports")).toBeVisible();
  });

  for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["Small phone", 320, 568], ["iPhone SE", 375, 667], ["Foldable", 673, 841], ["iPad portrait", 768, 1024], ["iPad landscape", 1024, 768], ["Laptop", 1366, 768]] as const) {
    test(`no horizontal overflow at ${name} (${width}px)`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.setViewportSize({ width, height });
      await signInAs(page, ADMIN);
      await stub(page);
      await page.goto("/dashboard/reports/products");
      await expect(page.getByText("Float Valve").locator("visible=true").first()).toBeVisible();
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
