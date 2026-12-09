import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

/** Long names on purpose: layouts usually break on real data. */
const row = (id: number, over: Record<string, unknown> = {}) => ({
  id, lead_code: `LEAD-${String(id).padStart(3, "0")}`,
  customer_name: id % 2 ? "Muhammad Abdul Rahman Kunhimohammed" : "Fathima Beevi",
  phone: "+919876543210", email: id % 3 ? "customer.with.a.very.long.address@example-company.com" : null,
  source_id: 1, source_name: id % 2 ? "Facebook Campaign for Kottakkal Branch" : "WhatsApp",
  status: "new", status_label: "New", assigned_to: 4, assigned_name: "Sam Sales",
  created_at: "2026-12-08T05:00:00+00:00", first_contact_at: "2026-12-08T05:15:00+00:00", followup_count: 2,
  converted_at: null, lost_at: null, updated_at: "2026-12-09T05:00:00+00:00", ...over,
});

const ROWS = [
  row(1, { status: "converted", status_label: "Converted", converted_at: "2026-12-10T05:00:00+00:00" }),
  row(2, { status: "lost_lead", status_label: "Lost Lead", lost_at: "2026-12-09T05:00:00+00:00", first_contact_at: null }),
  row(3, { status: "pre_qualified", status_label: "Pre-Qualified" }),
  row(4), row(5, { assigned_to: null, assigned_name: null }),
];

async function stub(page: Page, items = ROWS, total = items.length) {
  const requests: string[] = [];
  await mockApi(page);
  await page.route("**/api/v1/leads/statuses", (route) => route.fulfill({ headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify([{ value: "new", label: "New" }, { value: "lost_lead", label: "Lost Lead" }]) }));
  await page.route("**/api/v1/reports/leads**", (route) => {
    requests.push(new URL(route.request().url()).search);
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        summary: {
          total, contacted: 4, not_contacted: 1, converted: 1, lost: 1, open: 3, followups_total: 8, followups_pending: 3,
          by_status: [{ status: "new", label: "New", count: 2 }, { status: "pre_qualified", label: "Pre-Qualified", count: 1 }, { status: "converted", label: "Converted", count: 1 }, { status: "lost_lead", label: "Lost Lead", count: 1 }],
          by_source: [{ source_id: 1, source_name: "Facebook Campaign for Kottakkal Branch", count: 3 }, { source_id: 2, source_name: "WhatsApp", count: 2 }],
        },
        items, total, skip: 0, limit: 25, generated_at: "2026-12-09T06:00:00+00:00",
      }),
    });
  });
  return requests;
}

test.describe("Reports", () => {
  test("sidebar leads to the report categories, then the Lead Report", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "the sidebar is a drawer on phones");
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Reports" }).first().click();
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
    await page.getByRole("link", { name: /Lead Report/ }).click();
    await expect(page.getByRole("heading", { name: "Lead Report", level: 1 })).toBeVisible();
  });

  test("shows every report field and the summary", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/leads");
    await expect(page.getByText("LEAD-001").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("Where enquiries stand")).toBeVisible();
    await expect(page.getByText("Muhammad Abdul Rahman Kunhimohammed").locator("visible=true").first()).toBeVisible();
    if (info.project.name === "desktop") {
      for (const heading of ["Lead ID", "Customer", "Source", "Status", "Assigned to", "Created", "First contact", "Converted", "Lost", "Updated"]) {
        await expect(page.getByRole("columnheader", { name: heading })).toBeVisible();
      }
    }
    await page.screenshot({ path: `test-results/lead-report-${info.project.name}.png`, fullPage: true });
  });

  test("changing the status filter asks the server and resets to page 1", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests = await stub(page);
    await page.goto("/dashboard/reports/leads?page=2");
    await expect(page.getByText("LEAD-001").locator("visible=true").first()).toBeVisible();
    await page.getByRole("button", { name: /Status/ }).first().click();
    await page.getByRole("option", { name: "Lost Lead" }).or(page.getByText("Lost Lead").last()).first().click();
    await expect.poll(() => requests.some((r) => r.includes("status=lost_lead") && r.includes("skip=0"))).toBe(true);
  });

  test("downloads a PDF", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    // The PDF is built by a Next.js route that calls the backend from the server, which the browser stub cannot
    // reach; this checks the page's side (request, download). The real render is covered by the route's own check.
    let pdfRequest = "";
    await page.route("**/api/reports/leads/pdf**", (route) => {
      pdfRequest = route.request().url();
      return route.fulfill({ status: 200, headers: { "content-type": "application/pdf" }, body: "%PDF-1.4\n%%EOF" });
    });
    await page.goto("/dashboard/reports/leads");
    await expect(page.getByText("LEAD-001").locator("visible=true").first()).toBeVisible();
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Download PDF" }).click();

    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^lead-report-.*\.pdf$/);
    expect(pdfRequest).toContain("date_from=");
  });

  test("shows the error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/reports/leads**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/reports/leads");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("empty result keeps the page usable", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page, [], 0);
    await page.goto("/dashboard/reports/leads");
    await expect(page.getByText("No enquiries for these filters")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  test("staff cannot open Reports", async ({ page }) => {
    await signInAs(page, { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" });
    await stub(page);
    await page.goto("/dashboard/reports");
    await expect(page.getByText("You do not have access to reports")).toBeVisible();
  });

  for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["Small phone", 320, 568], ["iPhone SE", 375, 667], ["Foldable", 673, 841], ["iPad portrait", 768, 1024], ["iPad landscape", 1024, 768], ["Laptop", 1366, 768]] as const) {
    test(`no horizontal overflow at ${name} (${width}px)`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.setViewportSize({ width, height });
      await signInAs(page, ADMIN);
      await stub(page);
      for (const path of ["/dashboard/reports", "/dashboard/reports/leads"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        if (path.endsWith("leads")) await expect(page.getByText("LEAD-001").locator("visible=true").first()).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      // The page itself must never scroll: only <main> does. A stray absolute element used to make the window scroll and show a blank strip.
      const windowScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      expect(windowScroll, "window scrolls").toBeLessThanOrEqual(0);
        const inner = await page.evaluate(() => { const m = document.querySelector("main"); return m ? m.scrollWidth - m.clientWidth : 0; });
        expect(overflow, `${path} page overflow`).toBeLessThanOrEqual(0);
        expect(inner, `${path} main overflow`).toBeLessThanOrEqual(0);
      }
    });
  }
});
