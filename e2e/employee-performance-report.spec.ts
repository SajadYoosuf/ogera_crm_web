import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

/** Long names on purpose: layouts usually break on real data. */
const person = (id: number, over: Record<string, unknown> = {}) => ({
  employee_id: id, name: "Muhammad Abdul Rahman Kunhimohammed", role: "sales_executive", role_name: "Sales Executive", rank: id,
  assigned_leads: 40, contacted_leads: 36, contact_rate: 90, completed_followups: 25, pending_followups: 7, overdue_followups: 2,
  converted_leads: 10, conversion_rate: 25, sales_count: 6, sales_value: "250000.00", ...over,
});

const ROWS = [person(1), person(2, { name: "Anu Sales", sales_value: "90000.00", assigned_leads: 12, contacted_leads: 6, contact_rate: 50, converted_leads: 0, conversion_rate: 0, overdue_followups: 0 }), person(3, { name: "Idle Person", assigned_leads: 0, contacted_leads: 0, contact_rate: null, converted_leads: 0, conversion_rate: null, completed_followups: 0, pending_followups: 0, overdue_followups: 0, sales_count: 0, sales_value: "0.00" })];

async function stub(page: Page, items = ROWS, total = items.length) {
  const requests: string[] = [];
  await mockApi(page);
  await page.route("**/api/v1/reports/employee-performance**", (route) => {
    requests.push(new URL(route.request().url()).search);
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        summary: {
          employees: total, active_employees: 2, assigned_leads: 52, contacted_leads: 42, contact_rate: 80.8, completed_followups: 50, pending_followups: 14,
          overdue_followups: 2, converted_leads: 10, conversion_rate: 19.2, sales_count: 12, sales_value: "340000.00",
          top_employee: { employee_id: 1, name: "Muhammad Abdul Rahman Kunhimohammed", sales_value: "250000.00", converted_leads: 10 },
        },
        items, total, generated_at: "2026-12-09T06:00:00+00:00",
      }),
    });
  });
  return requests;
}

test.describe("Employee Performance Report", () => {
  test("is listed on the Reports page and opens", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports");
    await page.getByRole("link", { name: /Employee Performance Report/ }).click();
    await expect(page.getByRole("heading", { name: "Employee Performance Report", level: 1 })).toBeVisible();
  });

  test("shows every report field, the money summary and a rupee amount", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/employee-performance");
    await expect(page.getByText("Anu Sales").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("₹3,40,000").first()).toBeVisible();
    await expect(page.getByText("Top performer")).toBeVisible();
    if (info.project.name === "desktop") {
      for (const heading of ["Employee", "Assigned leads", "Contacted leads", "Completed follow-ups", "Pending follow-ups", "Conversions", "New-lead conversion rate", "Total sales value"]) {
        await expect(page.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
      }
    }
    await page.screenshot({ path: `test-results/employee-performance-${info.project.name}.png`, fullPage: true });
  });

  test("employee filter asks the server", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests = await stub(page);
    await page.goto("/dashboard/reports/employee-performance?employee=4");
    await expect(page.getByText("Anu Sales").locator("visible=true").first()).toBeVisible();
    await expect.poll(() => requests.some((r) => r.includes("assigned_to=4") && r.includes("date_from="))).toBe(true);
  });

  test("downloads a PDF", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    // The PDF is built by a Next.js route that calls the backend from the server, which the browser stub cannot reach.
    let pdfRequest = "";
    await page.route("**/api/reports/employee-performance/pdf**", (route) => {
      pdfRequest = route.request().url();
      return route.fulfill({ status: 200, headers: { "content-type": "application/pdf" }, body: "%PDF-1.4\n%%EOF" });
    });
    await page.goto("/dashboard/reports/employee-performance");
    await expect(page.getByText("Anu Sales").locator("visible=true").first()).toBeVisible();
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Download PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^employee-performance-.*\.pdf$/);
    expect(pdfRequest).toContain("date_from=");
  });

  test("shows the error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/reports/employee-performance**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/reports/employee-performance");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("empty result keeps the page usable", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page, [], 0);
    await page.goto("/dashboard/reports/employee-performance");
    await expect(page.getByText("No employees for these filters")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  test("staff cannot open Reports", async ({ page }) => {
    await signInAs(page, { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" });
    await stub(page);
    await page.goto("/dashboard/reports/employee-performance");
    await expect(page.getByText("You do not have access to reports")).toBeVisible();
  });

  for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["Small phone", 320, 568], ["iPhone SE", 375, 667], ["Foldable", 673, 841], ["iPad portrait", 768, 1024], ["iPad landscape", 1024, 768], ["Laptop", 1366, 768]] as const) {
    test(`no horizontal overflow at ${name} (${width}px)`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.setViewportSize({ width, height });
      await signInAs(page, ADMIN);
      await stub(page);
      await page.goto("/dashboard/reports/employee-performance");
      await expect(page.getByText("Anu Sales").locator("visible=true").first()).toBeVisible();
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
