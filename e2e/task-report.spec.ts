import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

/** Long names on purpose: layouts usually break on real data. */
const task = (id: number, over: Record<string, unknown> = {}) => ({
  id, title: `Follow up on the quotation ${id}`, type: "phone_call", type_label: "Phone Call", priority: "high",
  party_name: "Muhammad Abdul Rahman Kunhimohammed", party_type: "lead", assigned_to: 4, assigned_name: "Sam Sales",
  status: "pending", due_at: "2026-12-12T05:00:00+00:00", completed_at: null, timing: null, late_hours: null, days_overdue: null,
  created_at: "2026-12-01T05:00:00+00:00", ...over,
});

const ROWS = [
  task(1, { status: "overdue", days_overdue: 3, due_at: "2026-12-06T05:00:00+00:00" }),
  task(2),
  task(3, { status: "completed", priority: "none", completed_at: "2026-12-07T05:00:00+00:00", timing: "late", late_hours: 26 }),
  task(4, { status: "completed", priority: "low", completed_at: "2026-12-05T05:00:00+00:00", timing: "on_time" }),
];

const group = (key: string | number, label: string, total: number, completed: number, overdue: number, pending: number) =>
  ({ key, label, total, completed, overdue, pending, completion_rate: Math.round((completed * 1000) / total) / 10 });

async function stub(page: Page, items = ROWS, total = items.length) {
  const requests: string[] = [];
  await mockApi(page);
  await page.route("**/api/v1/reports/tasks**", (route) => {
    requests.push(new URL(route.request().url()).search);
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        summary: {
          total, completed: 2, overdue: 1, pending: 1, completion_rate: 50, on_time: 1, late: 1, on_time_rate: 50, high_priority_open: 2,
          by_type: [group("phone_call", "Phone Call", 3, 1, 1, 1), group("whatsapp", "Whatsapp", 1, 1, 0, 0)],
          by_employee: [group(4, "Sam Sales", 3, 1, 1, 1), group(5, "Priya Nair", 1, 1, 0, 0)],
        },
        items, total, skip: 0, limit: 25, generated_at: "2026-12-09T06:00:00+00:00",
      }),
    });
  });
  return requests;
}

const MARK = "Follow up on the quotation 1";

test.describe("Task Report", () => {
  test("is listed on the Reports page and opens", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports");
    await page.getByRole("link", { name: /Task Report/ }).click();
    await expect(page.getByRole("heading", { name: "Task Report", level: 1 })).toBeVisible();
  });

  test("shows the tasks, the completion summary and the per-employee split", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/reports/tasks");
    await expect(page.getByText(MARK).locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("50%").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "By employee" })).toBeVisible();
    await expect(page.getByText("26 h late").locator("visible=true").first()).toBeVisible();
    if (info.project.name === "desktop") {
      for (const heading of ["Task", "About", "Assigned to", "Priority", "Due", "Status", "Completed"]) {
        await expect(page.getByRole("columnheader", { name: heading, exact: true })).toBeVisible();
      }
    }
    await page.screenshot({ path: `test-results/task-report-${info.project.name}.png`, fullPage: true });
  });

  test("status filter has All and asks the server", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests = await stub(page);
    await page.goto("/dashboard/reports/tasks?page=2");
    await expect(page.getByText(MARK).locator("visible=true").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Status: All statuses" })).toBeVisible();
    await page.getByRole("button", { name: /^Status/ }).click();
    await page.getByRole("option", { name: "Overdue" }).click();
    await expect.poll(() => requests.some((r) => r.includes("status=overdue") && r.includes("skip=0"))).toBe(true);
  });

  test("downloads a PDF", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page);
    // The PDF is built by a Next.js route that calls the backend from the server, which the browser stub cannot reach.
    let pdfRequest = "";
    await page.route("**/api/reports/tasks/pdf**", (route) => {
      pdfRequest = route.request().url();
      return route.fulfill({ status: 200, headers: { "content-type": "application/pdf" }, body: "%PDF-1.4\n%%EOF" });
    });
    await page.goto("/dashboard/reports/tasks");
    await expect(page.getByText(MARK).locator("visible=true").first()).toBeVisible();
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Download PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^task-report-.*\.pdf$/);
    expect(pdfRequest).toContain("date_from=");
  });

  test("shows the error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/reports/tasks**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/reports/tasks");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("empty result keeps the page usable", async ({ page }) => {
    await signInAs(page, ADMIN);
    await stub(page, [], 0);
    await page.goto("/dashboard/reports/tasks");
    await expect(page.getByText("No tasks for these filters")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  test("staff cannot open Reports", async ({ page }) => {
    await signInAs(page, { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" });
    await stub(page);
    await page.goto("/dashboard/reports/tasks");
    await expect(page.getByText("You do not have access to reports")).toBeVisible();
  });

  for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["Small phone", 320, 568], ["iPhone SE", 375, 667], ["Foldable", 673, 841], ["iPad portrait", 768, 1024], ["iPad landscape", 1024, 768], ["Laptop", 1366, 768]] as const) {
    test(`no horizontal overflow at ${name} (${width}px)`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.setViewportSize({ width, height });
      await signInAs(page, ADMIN);
      await stub(page);
      await page.goto("/dashboard/reports/tasks");
      await expect(page.getByText(MARK).locator("visible=true").first()).toBeVisible();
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
