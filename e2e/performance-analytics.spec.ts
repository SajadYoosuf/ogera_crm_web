import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs, type Viewer } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,OPTIONS" };
const STAFF: Viewer = { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" };

const metric = (label: string, value: number | string | null, previous: number | string | null, delta: number | string | null, delta_pct: number | null) => ({ label, value, previous, delta, delta_pct });
const KPIS = {
  sales_value: metric("Sales value", "125000.00", "100000.00", "25000.00", 25),
  sales_count: metric("Sales", 9, 12, -3, -25),
  converted_leads: metric("Conversions", 6, 0, 6, null),
  conversion_rate: metric("New-lead conversion rate", 14.2, 16.7, -2.5, -15),
  assigned_leads: metric("Leads assigned", 40, 40, 0, 0),
  contacted_leads: metric("Leads contacted", 30, 28, 2, 7.1),
  contact_rate: metric("Contact rate", 75, 70, 5, 7.1),
  completed_followups: metric("Follow-ups completed", 22, 18, 4, 22.2),
  activities: metric("Activities logged", 210, 180, 30, 16.7),
  calls: metric("Calls", 148, 120, 28, 23.3),
  connect_rate: metric("Call connect rate", null, null, null, null),
};
const person = (id: number, name: string, rank: number) => ({ employee_id: id, name, role_name: "Sales Executive", rank, sales_value: KPIS.sales_value, converted_leads: KPIS.converted_leads, conversion_rate: KPIS.conversion_rate, completed_followups: KPIS.completed_followups });
const trend = Array.from({ length: 14 }, (_, i) => ({ date: `2026-11-${String(i + 20).padStart(2, "0")}`, total: 3 + ((i * 7) % 9), calls: 1 + ((i * 5) % 5) }));
const period = { key: "30d", date_from: "2026-11-10", date_to: "2026-12-09" };
const previous_period = { key: "custom", date_from: "2026-10-11", date_to: "2026-11-09" };
const mix = [{ type: "phone_call", label: "Phone call", count: 148 }, { type: "whatsapp", label: "WhatsApp", count: 62 }];

const OVERVIEW = {
  period, previous_period, kpis: KPIS, team_size: 3,
  top_performers: [person(4, "Muhammad Abdul Rahman Kunhimohammed", 1), person(5, "Priya Nair", 2)],
  risers: [person(5, "Priya Nair", 2)], fallers: [],
  trend, trend_days_per_point: 1, activity_mix: mix, generated_at: "2026-12-09T10:00:00+00:00",
};
const SCORECARD = (team: boolean) => ({
  period, previous_period, employee: { id: 4, name: "Sam Sales", role: "sales_executive", role_name: "Sales Executive" }, kpis: KPIS,
  live: { pending_followups: 5, overdue_followups: 2 }, activity_mix: mix, outcomes: { done: 10, not_now: 2, no_answer: 4, none: 1 },
  trend, trend_days_per_point: 1,
  team: team ? { rank: 1, size: 3, average: { sales_value: "50000.00", sales_count: 4, converted_leads: 2.5, conversion_rate: 12, completed_followups: 9, assigned_leads: 20 } } : null,
  generated_at: "2026-12-09T10:00:00+00:00",
});

async function stub(page: Page, viewer: Viewer, routes: Record<string, unknown | number>) {
  await signInAs(page, viewer);
  await mockApi(page, { viewer });
  for (const [path, body] of Object.entries(routes)) {
    await page.route(`**/api/v1/performance-analytics/${path}**`, (route) => {
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      const headers = { ...CORS, "content-type": "application/json" };
      return typeof body === "number"
        ? route.fulfill({ status: body, headers, body: JSON.stringify({ detail: "Employee not found" }) })
        : route.fulfill({ headers, body: JSON.stringify(body) });
    });
  }
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("Performance Analytics", () => {
  test("overview shows KPI changes, top performers and movers without overflowing", async ({ page }) => {
    await stub(page, ADMIN, { overview: OVERVIEW });
    await page.goto("/dashboard/performance-analytics");
    await expect(page.getByRole("heading", { name: "Performance Analytics" })).toBeVisible();
    const sales = page.getByTestId("kpi-sales_value");
    await expect(sales).toContainText("₹1,25,000");
    await expect(sales).toContainText("▲ 25.0%");
    await expect(page.getByTestId("kpi-sales_count")).toContainText("▼ 25.0%");
    await expect(page.getByTestId("kpi-converted_leads")).toContainText("New");
    await expect(page.getByTestId("kpi-conversion_rate")).toContainText("▼ 2.5 pts");
    await expect(page.getByTestId("kpi-connect_rate")).toContainText("—");
    await expect(page.getByRole("heading", { name: "Top performers" })).toBeVisible();
    await expect(page.getByText("Muhammad Abdul Rahman Kunhimohammed")).toBeVisible();
    await expect(page.getByText("Nobody dropped from the previous period.")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });

  test("changing the period asks the server and is kept in the URL", async ({ page }) => {
    const seen: string[] = [];
    await stub(page, ADMIN, { overview: OVERVIEW });
    await page.route("**/api/v1/performance-analytics/overview**", (route) => { seen.push(new URL(route.request().url()).search); return route.fallback(); });
    await page.goto("/dashboard/performance-analytics");
    await expect(page.getByTestId("kpi-sales_value")).toBeVisible();
    await page.getByRole("button", { name: "7 days" }).click();
    await expect.poll(() => seen.some((s) => s.includes("period=7d"))).toBe(true);
    await expect(page).toHaveURL(/period=7d/);
  });

  test("a top performer opens their scorecard with rank and team average", async ({ page }) => {
    await stub(page, ADMIN, { overview: OVERVIEW, "employees/4/scorecard": SCORECARD(true) });
    await page.goto("/dashboard/performance-analytics");
    await page.getByRole("link", { name: /Muhammad Abdul Rahman Kunhimohammed/ }).click();
    await expect(page).toHaveURL(/employee\/4/);
    await expect(page.getByRole("heading", { name: "Sam Sales" })).toBeVisible();
    await expect(page.getByText("Rank 1 of 3")).toBeVisible();
    await expect(page.getByText("Overdue")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });

  test("staff see their own card with no team comparison and no overview", async ({ page }) => {
    await stub(page, STAFF, { me: SCORECARD(false) });
    await page.goto("/dashboard/performance-analytics/me");
    await expect(page.getByRole("heading", { name: "My performance" })).toBeVisible();
    await expect(page.getByTestId("kpi-sales_value")).toContainText("₹1,25,000");
    await expect(page.getByRole("heading", { name: "Versus the team" })).toHaveCount(0);
    await page.goto("/dashboard/performance-analytics");
    await expect(page.getByText(/do not have access/i)).toBeVisible();
  });

  test("shows an error with Try again when the server fails", async ({ page }) => {
    await stub(page, ADMIN, { overview: 500 });
    await page.goto("/dashboard/performance-analytics");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("server");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("handles 280px width", async ({ page }) => {
    await page.setViewportSize({ width: 280, height: 700 });
    await stub(page, ADMIN, { overview: OVERVIEW });
    await page.goto("/dashboard/performance-analytics");
    await expect(page.getByTestId("kpi-sales_value")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });
});
