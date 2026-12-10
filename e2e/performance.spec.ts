import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };

const trend = Array.from({ length: 30 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, "0")}`, total: 4 + ((i * 7) % 11), calls: 2 + ((i * 5) % 7) }));

const DATA = {
  period: { key: "30d", date_from: "2026-11-10", date_to: "2026-12-09" },
  employee: {
    kpis: { conversions: 12, calls: 148, connect_rate: 64.2, overdue_followups: 7 },
    team: [
      { employee_id: 4, name: "Muhammad Abdul Rahman Kunhimohammed", role: "sales_executive", role_name: "Sales Executive", converted: 6, calls: 70, activities: 120, overdue: 4, open_leads: 12, followups_completed: 6 },
      { employee_id: 5, name: "Priya Nair", role: "tele_caller", role_name: "Tele Caller", converted: 4, calls: 55, activities: 80, overdue: 0, open_leads: 8, followups_completed: 2 },
      { employee_id: 6, name: "Irshad", role: "sales_executive", role_name: "Sales Executive", converted: 2, calls: 23, activities: 41, overdue: 3, open_leads: 11, followups_completed: 5 },
      { employee_id: 7, name: "Ajmal", role: "sales_executive", role_name: "Sales Executive", converted: 0, calls: 0, activities: 0, overdue: 0, open_leads: 8, followups_completed: 2 },
    ],
    activity_breakdown: [
      { type: "call", label: "Call", count: 148 }, { type: "whatsapp", label: "WhatsApp", count: 90 }, { type: "field_visit", label: "Field visit", count: 31 },
      { type: "note", label: "Note", count: 20 }, { type: "meeting", label: "Meeting", count: 4 },
    ],
    calls_dialled: 230, calls_connected: 148,
  },
  business: {
    kpis: { new_leads: 86, converted: 12, conversion_rate: 14, total_contacts: 412 },
    funnel: [{ slug: "new", name: "New", count: 86 }, { slug: "contacted", name: "Contacted", count: 61 }, { slug: "interested", name: "Interested", count: 33 }, { slug: "quoted", name: "Quoted", count: 18 }, { slug: "converted", name: "Converted", count: 12 }],
    sources: [{ source_id: 1, name: "Facebook ads campaign", count: 40, converted: 7 }, { source_id: 2, name: "Walk-in", count: 22, converted: 4 }, { source_id: 3, name: "Website", count: 24, converted: 1 }],
    pipelines: [
      { type: "consumer", total: 300, stages: [{ id: 1, name: "Lead", count: 120 }, { id: 2, name: "Quoted", count: 100 }, { id: 3, name: "Won", count: 80 }] },
      { type: "partner", total: 60, stages: [{ id: 4, name: "Intro", count: 40 }, { id: 5, name: "Active", count: 20 }] },
    ],
    trend, trend_days_per_point: 1,
  },
};

async function stub(page: Page, body: unknown = DATA) {
  await mockApi(page);
  await page.route("**/api/v1/analytics/performance**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({ headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(body) });
  });
}

test.describe("Performance", () => {
  test("employee tab shows the podium, the ranking and the charts", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/performance");
    await expect(page.getByRole("heading", { name: "Team leaderboard" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Activity mix" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Call connect rate" })).toBeVisible();
    await expect(page.getByText("64%").first()).toBeVisible();
    await page.screenshot({ path: `test-results/performance-employee-${info.project.name}.png`, fullPage: true });
  });

  test("business tab shows the trend, funnel, sources and pipelines", async ({ page }, info) => {
    await signInAs(page, ADMIN);
    await stub(page);
    await page.goto("/dashboard/performance?tab=business");
    for (const name of ["Activity trend", "Lead funnel", "Lead sources", "Contact pipelines"]) {
      await expect(page.getByRole("heading", { name })).toBeVisible();
    }
    await expect(page.getByText("14.0%").first()).toBeVisible();
    await page.screenshot({ path: `test-results/performance-business-${info.project.name}.png`, fullPage: true });
  });

  test("period buttons ask the server and tapping a person focuses the page", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests: string[] = [];
    await stub(page);
    await page.route("**/api/v1/analytics/performance**", (route) => { requests.push(new URL(route.request().url()).search); return route.fallback(); });
    await page.goto("/dashboard/performance");
    await expect(page.getByRole("heading", { name: "Team leaderboard" })).toBeVisible();
    await page.getByRole("button", { name: "7 days" }).click();
    await expect.poll(() => requests.some((r) => r.includes("period=7d"))).toBe(true);
    await page.getByRole("button", { name: /^Priya Nair, rank 2/ }).last().click();
    await expect.poll(() => requests.some((r) => r.includes("assigned_to=5"))).toBe(true);
    const person = page.getByRole("region", { name: "Selected person" });
    await expect(person.getByRole("heading", { name: "Priya Nair" })).toBeVisible();
    await expect(person.getByRole("heading", { name: "Priya Nair" })).toBeInViewport();
    await expect(person.getByRole("list", { name: "What needs attention" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "overflow").toBeLessThanOrEqual(1);
    await person.screenshot({ path: `test-results/performance-person-${test.info().project.name}.png` });
    const profile = person.getByRole("link", { name: "See full profile" });
    await expect(profile).toHaveAttribute("href", "/dashboard/employee-analytics/employee/5?period=7d");
    await person.getByRole("button", { name: "Show whole team" }).click();
    await expect(person).toBeHidden();
  });

  test("shows an error banner with a retry", async ({ page }) => {
    await signInAs(page, ADMIN);
    await mockApi(page);
    await page.route("**/api/v1/analytics/performance**", (route) => route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ detail: "boom" }) }));
    await page.goto("/dashboard/performance");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("copes with an empty period", async ({ page }) => {
    await signInAs(page, ADMIN);
    const empty = { ...DATA, employee: { ...DATA.employee, kpis: { conversions: 0, calls: 0, connect_rate: null, overdue_followups: 0 }, team: DATA.employee.team.map((r) => ({ ...r, converted: 0, calls: 0, activities: 0, overdue: 0 })), activity_breakdown: [], calls_dialled: 0, calls_connected: 0 },
      business: { kpis: { new_leads: 0, converted: 0, conversion_rate: null, total_contacts: 0 }, funnel: [], sources: [], pipelines: [], trend: [], trend_days_per_point: 1 } };
    await stub(page, empty);
    await page.goto("/dashboard/performance");
    await expect(page.getByText("No activity in this period.").first()).toBeVisible();
    await page.getByRole("tab", { name: "Business" }).click();
    await expect(page.getByText("No lead data for this period.")).toBeVisible();
  });

  for (const tab of ["employee", "business"]) {
    for (const [name, width, height] of [["Galaxy Fold folded", 280, 653], ["iPhone SE", 375, 667], ["iPad portrait", 768, 1024], ["Laptop", 1366, 768]] as const) {
      test(`${tab} tab has no overflow at ${name} (${width}px)`, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop", "sets its own viewport");
        await page.setViewportSize({ width, height });
        await signInAs(page, ADMIN);
        await stub(page);
        await page.goto(`/dashboard/performance?tab=${tab}`);
        await expect(page.getByRole("heading", { name: tab === "employee" ? "Team leaderboard" : "Lead funnel" })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const windowScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        const inner = await page.evaluate(() => { const m = document.querySelector("main"); return m ? m.scrollWidth - m.clientWidth : 0; });
        expect(overflow, "page overflow").toBeLessThanOrEqual(0);
        expect(windowScroll, "window scrolls").toBeLessThanOrEqual(0);
        expect(inner, "main overflow").toBeLessThanOrEqual(0);
        await page.screenshot({ path: `test-results/perf-${tab}-${width}.png`, fullPage: false });
      });
    }
  }

  test("custom dates ask the server for that range, and a preset takes over again", async ({ page }) => {
    await signInAs(page, ADMIN);
    const requests: string[] = [];
    await stub(page);
    await page.route("**/api/v1/analytics/performance**", (route) => { requests.push(new URL(route.request().url()).search); return route.fallback(); });
    await page.goto("/dashboard/performance");
    await page.getByRole("button", { name: /^Custom date/ }).click();
    await page.getByRole("button", { name: "Last 90 days" }).click();
    await expect.poll(() => requests.some((r) => r.includes("period=custom") && r.includes("date_from=") && r.includes("date_to="))).toBe(true);
    await expect(page.getByRole("button", { name: "This year" })).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "7 days" }).click();
    await expect.poll(() => requests.at(-1)).toBe("?period=7d");
    await expect(page.getByRole("button", { name: "Custom date: Custom date" })).toBeVisible();
  });

  test("funnel draws columns and fits every width", async ({ page }, info) => {
    const funnel = [["new", "New", 641], ["attempt_to_contact", "Attempt to contact", 1017], ["contacted", "Contacted", 2203], ["qualified", "Qualified", 1695], ["converted", "Converted", 2712],
      ["lost", "Lost", 1692], ["not_interested", "Not Interested", 960], ["junk_lead", "Junk Lead", 50], ["not_qualified", "Not Qualified", 30]].map(([slug, name, count]) => ({ slug, name, count }));
    await signInAs(page, ADMIN);
    await stub(page, { ...DATA, business: { ...DATA.business, funnel } });
    await page.goto("/dashboard/performance?tab=business");
    await expect(page.getByRole("list", { name: "In the pipeline and won" }).getByRole("listitem")).toHaveCount(5);
    await expect(page.getByRole("list", { name: "Closed without a sale" }).getByRole("listitem")).toHaveCount(4);
    await expect(page.locator("#panel-business .perf-draw")).toHaveCount(1);
    await page.getByRole("group", { name: "Lead funnel" }).screenshot({ path: `test-results/performance-funnel-${info.project.name}.png`, animations: "disabled" });
    for (const width of [280, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `overflow at ${width}px`).toBeLessThanOrEqual(1);
    }
    // The toolbar at a phone and a laptop width.
    for (const width of [390, 1210]) {
      await page.setViewportSize({ width, height: 700 });
      await page.reload();
      await expect(page.getByRole("button", { name: /^Custom date/ })).toBeInViewport();
      await page.screenshot({ path: `test-results/performance-toolbar-${width}-${info.project.name}.png`, animations: "disabled" });
    }
  });
});
