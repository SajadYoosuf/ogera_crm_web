import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs, type Viewer } from "./fixtures/api";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,PUT,OPTIONS" };
const STAFF: Viewer = { id: 4, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" };
const NAME = "Muhammad Abdul Rahman Kunhimohammed";

type Kind = "count" | "money" | "rate" | "minutes";
const m = (label: string, kind: Kind, value: number | string | null, previous: number | string | null, delta: number | string | null, delta_pct: number | null, better: "high" | "low" = "high") =>
  ({ label, kind, better, value, previous, delta, delta_pct });

const KPIS = {
  sales_value: m("Sales value", "money", "125000.00", "100000.00", "25000.00", 25),
  sales_count: m("Sales", "count", 9, 12, -3, -25),
  avg_deal: m("Average deal", "money", "13888.89", "8333.33", "5555.56", 66.7),
  leads_assigned: m("Leads assigned", "count", 40, 40, 0, 0),
  leads_contacted: m("Leads contacted", "count", 30, 28, 2, 7.1),
  contact_rate: m("Contact rate", "rate", 75, 70, 5, 7.1),
  leads_converted: m("Conversions", "count", 6, 0, 6, null),
  conversion_rate: m("New-lead conversion rate", "rate", 15, 17.5, -2.5, -14.3),
  activities: m("Activities", "count", 210, 180, 30, 16.7),
  calls: m("Calls", "count", 148, 120, 28, 23.3),
  connect_rate: m("Call connect rate", "rate", 64.2, null, null, null),
  followups_completed: m("Follow-ups completed", "count", 22, 18, 4, 22.2),
  on_time_rate: m("On-time follow-ups", "rate", 81.5, 70, 11.5, 16.4),
  overdue: m("Overdue follow-ups", "count", 8, 3, 5, 166.7, "low"),
  median_response_min: m("First response (median)", "minutes", 75, 120, -45, -37.5, "low"),
  quotes_sent: m("Quotes sent", "count", 14, 9, 5, 55.6),
  quote_win_rate: m("Quote win rate", "rate", 40, 33.3, 6.7, 20.1),
};
const FLAGS = [
  { code: "overdue", tone: "bad", title: "8 follow-ups are overdue", detail: "8 of 21 open follow-ups are past their due time." },
  { code: "fast_response", tone: "good", title: "Fast first response", detail: "Half of new leads are contacted within 10 minutes." },
];
const spark = Array.from({ length: 14 }, (_, i) => (i * 5) % 9);
const row = (id: number, name: string) => ({
  id, name, role: "sales_executive", role_name: "Sales Executive", branch: "Malappuram", manager: "Mani Manager",
  metrics: { sales_value: KPIS.sales_value, leads_converted: KPIS.leads_converted, conversion_rate: KPIS.conversion_rate, activities: KPIS.activities, followups_completed: KPIS.followups_completed, overdue: KPIS.overdue, median_response_min: KPIS.median_response_min },
  spark, last_activity_at: new Date(Date.now() - 3 * 3600_000).toISOString(), attainment: id === 4 ? 62.5 : null, flags: id === 4 ? FLAGS : [], attention: id === 4 ? 1 : 0,
});
const period = { key: "30d", date_from: "2026-11-10", date_to: "2026-12-09" };
const previous_period = { key: "custom", date_from: "2026-10-11", date_to: "2026-11-09" };

const DIRECTORY = {
  period, previous_period, spark_days: 14, metrics: [],
  team: { size: 3, needs_attention: 1, kpis: { sales_value: KPIS.sales_value, leads_converted: KPIS.leads_converted, conversion_rate: KPIS.conversion_rate, activities: KPIS.activities, followups_completed: KPIS.followups_completed } },
  employees: [row(4, NAME), row(5, "Priya Nair"), row(6, "Irshad")],
};
const SUMMARY = (team: boolean) => ({
  period, previous_period, employee: { id: 4, name: NAME, email: "a@b.c", phone: null, role: "sales_executive", role_name: "Sales Executive", branch: "Malappuram", manager: "Mani Manager", joined: "2026-01-05T00:00:00Z", last_activity_at: new Date(Date.now() - 3 * 3600_000).toISOString() },
  kpis: KPIS, pulse: Array.from({ length: 30 }, (_, i) => (i % 7 === 0 ? 0 : 2 + (i % 5))), pulse_days: 30,
  targets: { month: "2026-12-01", attainment: 62.5, items: [{ metric: "sales_value", target: "200000.00", achieved: "125000.00", percent: 62.5, expected_percent: 30, pace: "ahead", projected: "416666.67" }] },
  live: { open_leads: 22, uncontacted_leads: 6, pending_followups: 21, overdue_followups: 8 }, flags: FLAGS,
  team: team ? { size: 3, sales_rank: 1, average: { sales_value: "80000.00", conversion_rate: 12.5 } } : null, metrics: [],
});
const ACTIVITY = {
  total: 210, by_type: [{ type: "phone_call", label: "Phone call", count: 148 }, { type: "whatsapp", label: "WhatsApp", count: 62 }],
  by_outcome: { done: 90, not_now: 10, no_answer: 48, none: 62 }, calls: { total: 148, answered: 90, with_outcome: 138, connect_rate: 65.2 },
  by_day: Array.from({ length: 14 }, (_, i) => ({ date: `2026-11-${String(i + 20).padStart(2, "0")}`, total: 3 + (i % 6), calls: 2 })), trend_days_per_point: 1, on: { leads: 150, contacts: 60 },
  rhythm: { weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], grid: Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => (h >= 9 && h <= 18 && d < 6 ? (h + d) % 5 : 0))), busiest_weekday: "Tue", busiest_hour: 11 },
  consistency: { active_days: 22, days_in_range: 30, percent: 73.3, average_per_active_day: 9.5 },
  followups: { assigned_in_range: 40, completed: 22, on_time: 18, late: 4, on_time_rate: 81.8, average_hours_late: 5.5, pending_now: 21, overdue_now: 8, reschedules: 6 },
};
const RECORDS = (kind: string) => ({ kind, label: "Overdue follow-ups", total: 2, skip: 0, limit: 25, items: [
  { id: 1, type: "task", title: "Call back about the quote", subtitle: "Faisal Rahman", status: "Todo", at: "2026-12-01T09:00:00Z", amount: null, entity_type: "lead", entity_id: 77 },
  { id: 2, type: "task", title: "Site visit", subtitle: "Aysha Beevi", status: "Todo", at: "2026-12-02T09:00:00Z", amount: null, entity_type: "contact", entity_id: 12 },
] });
const COMPARE = {
  period, previous_period, spark_days: 14,
  employees: [{ id: 4, name: NAME, role_name: "Sales Executive", branch: null, spark }, { id: 5, name: "Priya Nair", role_name: "Tele Caller", branch: null, spark: spark.map((v) => Math.floor(v / 2) + 1) }],
  metrics: [
    { key: "sales_value", label: "Sales value", kind: "money", better: "high", best: 4, values: { "4": KPIS.sales_value, "5": m("Sales value", "money", "40000.00", "30000.00", "10000.00", 33.3) } },
    { key: "overdue", label: "Overdue follow-ups", kind: "count", better: "low", best: 5, values: { "4": KPIS.overdue, "5": m("Overdue follow-ups", "count", 1, 2, -1, -50, "low") } },
  ],
};
const LEADERBOARD = {
  period, previous_period, metric: { key: "sales_value", label: "Sales value", kind: "money", better: "high" }, team_total: "165000.00", metrics: [{ key: "sales_value", label: "Sales value", kind: "money", better: "high" }, { key: "calls", label: "Calls", kind: "count", better: "high" }],
  entries: [{ rank: 1, id: 4, name: NAME, role_name: "Sales Executive", branch: null, ...KPIS.sales_value, share: 75.8 }, { rank: 2, id: 5, name: "Priya Nair", role_name: "Tele Caller", branch: null, value: "40000.00", previous: "30000.00", delta: "10000.00", delta_pct: 33.3, share: 24.2 }],
};
const TARGETS = {
  month: "2026-12-01", metrics: [{ key: "sales_value", label: "Sales value", kind: "money" }, { key: "calls", label: "Calls", kind: "count" }],
  employees: [{ id: 4, name: NAME, role_name: "Sales Executive", targets: { sales_value: "200000.00" }, progress: [{ metric: "sales_value", target: "200000.00", achieved: "125000.00", percent: 62.5, expected_percent: 30, pace: "ahead", projected: null }], attainment: 62.5 },
    { id: 5, name: "Priya Nair", role_name: "Tele Caller", targets: {}, progress: [], attainment: null }],
};

type Handler = number | Record<string, unknown> | ((url: URL, method: string, body: string | null) => unknown);
async function stub(page: Page, viewer: Viewer, routes: Record<string, Handler>) {
  await signInAs(page, viewer);
  await mockApi(page, { viewer });
  for (const [path, body] of Object.entries(routes)) {
    await page.route(`**/api/v1/employee-analytics/${path}**`, (route) => {
      const req = route.request();
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      const headers = { ...CORS, "content-type": "application/json" };
      if (typeof body === "number") return route.fulfill({ status: body, headers, body: JSON.stringify({ detail: "Employee not found" }) });
      const out = typeof body === "function" ? (body as (u: URL, m: string, b: string | null) => unknown)(new URL(req.url()), req.method(), req.postData()) : body;
      return route.fulfill({ headers, body: JSON.stringify(out) });
    });
  }
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("Employee Analytics", () => {
  test("team roster shows totals, deltas, flags and opens an employee", async ({ page }, info) => {
    await stub(page, ADMIN, { directory: DIRECTORY, "employees/4/summary": SUMMARY(true) });
    await page.goto("/dashboard/employee-analytics");
    await expect(page.getByRole("heading", { name: "Employee analytics" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Team totals" })).toContainText("₹1,25,000");
    await page.screenshot({ path: `test-results/ea-team-${info.project.name}.png`, fullPage: true });
    await expect(page.locator("text=8 follow-ups are overdue >> visible=true").first()).toBeVisible();  // table on desktop, cards on phones
    await expect(page.getByRole("button", { name: /Needs attention \(1\)/ })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await page.getByRole("link", { name: new RegExp(NAME) }).first().click();
    await expect(page).toHaveURL(/employee\/4/);
    await expect(page.getByRole("tab", { name: "Scorecard" })).toHaveAttribute("aria-selected", "true");
  });

  test("a click anywhere on a person's row opens them, not only on the name", async ({ page }) => {
    await stub(page, ADMIN, { directory: DIRECTORY, "employees/4/summary": SUMMARY(true) });
    await page.goto("/dashboard/employee-analytics");
    // The follow-ups "done" figure sits well away from the name link, on both layouts.
    await page.getByText("done", { exact: true }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/employee-analytics\/employee\/\d+/);
  });

  test("exports the roster as shown", async ({ page }) => {
    await stub(page, ADMIN, { directory: DIRECTORY });
    await page.goto("/dashboard/employee-analytics");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    expect((await download).suggestedFilename()).toBe("employee-analytics-2026-11-10-to-2026-12-09.csv");
  });

  test("needs attention filter and search narrow the roster", async ({ page }) => {
    await stub(page, ADMIN, { directory: DIRECTORY });
    await page.goto("/dashboard/employee-analytics");
    await expect(page.getByRole("list", { name: "Team totals" })).toBeVisible();
    await page.getByRole("button", { name: /Needs attention/ }).click();
    await expect(page).toHaveURL(/attention=1/);
    const people = page.getByRole("region", { name: "People" });  // the summary panels above stay team-wide
    await expect(people.getByText("Priya Nair")).toHaveCount(0);
    await page.getByRole("button", { name: /Needs attention/ }).click();
    await page.getByLabel("Find someone").fill("priya");
    await expect(people.getByText(NAME)).toHaveCount(0);
    await page.getByLabel("Find someone").fill("");
    await page.getByRole("button", { name: /Overdue follow-ups 1 of 3/ }).click();
    await expect(page).toHaveURL(/flag=overdue/);
    await expect(people.getByText("Priya Nair")).toHaveCount(0);
    await expect(people.locator(`text=${NAME} >> visible=true`).first()).toBeVisible();
  });

  test("a team that has logged almost nothing still reads clearly", async ({ page }, info) => {
    const zero = (kind: string, value: number | string | null = 0) => ({ label: "x", kind, better: "high", value, previous: value, delta: 0, delta_pct: null });
    const quiet = (id: number, name: string, sales: string) => ({
      ...row(id, name), spark: Array(14).fill(0), last_activity_at: null, attainment: null,
      metrics: { sales_value: zero("money", sales), leads_converted: zero("count"), conversion_rate: zero("rate", null), activities: zero("count"), followups_completed: zero("count"), overdue: zero("count"), median_response_min: zero("minutes", null) },
      flags: [{ code: "no_activity", tone: "bad", title: "No activity logged yet", detail: "" }, { code: "cold_leads", tone: "warn", title: "100 assigned leads never contacted", detail: "" }],
    });
    await stub(page, ADMIN, { directory: { ...DIRECTORY, employees: [quiet(4, "Asha", "5800.00"), quiet(5, "Binu", "0.00"), quiet(6, "Cyril", "0.00")] } });
    await page.goto("/dashboard/employee-analytics");
    await expect(page.getByRole("button", { name: /Never logged an activity 3 of 3/ })).toBeVisible();
    await expect(page.getByText("2 with no sales")).toBeVisible();
    await expect(page.getByRole("region", { name: "People" }).getByText("No change")).toHaveCount(0);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await page.getByRole("region", { name: "People" }).screenshot({ path: `test-results/ea-team-list-${info.project.name}.png` });
  });

  test("Employee 360 scorecard compares, reads direction correctly and drills into records", async ({ page }, info) => {
    await stub(page, ADMIN, { "employees/4/summary": SUMMARY(true), "employees/4/records": (u) => RECORDS(u.searchParams.get("kind") ?? "") });
    await page.goto("/dashboard/employee-analytics/employee/4");
    await expect(page.getByRole("heading", { name: NAME, level: 2 })).toBeVisible();
    await expect(page.getByLabel("Flags")).toContainText("8 follow-ups are overdue");
    const table = page.locator("#panel");  // the scorecard is a table on desktop and a list on phones
    await expect(table).toContainText("₹1,25,000");
    await expect(table).toContainText("▲ 25.0%");
    await expect(table).toContainText("1 h 15 min");        // first response, formatted
    await expect(table).toContainText("▼ 45 min");          // falling response time is good news
    await expect(page.getByText("This month's targets")).toBeVisible();
    await expect(page.getByText("Ahead of pace")).toBeVisible();
    await expect(page.getByText("of 3 on the team")).toBeVisible();

    await page.locator("#panel").screenshot({ path: `test-results/ea-360-${info.project.name}.png` });
    await page.getByRole("button", { name: /Overdue follow-ups: 8/ }).first().click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toContainText("Call back about the quote");
    await expect(drawer.getByRole("link", { name: /Call back about the quote/ })).toHaveAttribute("href", "/dashboard/leads?lead=77");
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });

  test("Download PDF prints a clean review sheet of that person and nothing else", async ({ page }, info) => {
    await page.addInitScript(() => { window.print = () => { (window as unknown as { printed: string }).printed = document.title; }; });
    await stub(page, ADMIN, { "employees/4/summary": SUMMARY(true) });
    await page.goto("/dashboard/employee-analytics/employee/4");
    await page.getByRole("button", { name: "Download PDF" }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { printed?: string }).printed ?? "")).toContain("performance review");
    // The browser may never report back (Safari refusing to print): the button must still work.
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
    await expect(page.getByText("No print window?")).toBeVisible();
    await page.emulateMedia({ media: "print" });
    const sheet = page.getByRole("article", { name: "Performance review" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("row", { name: /^Conversions/ }).first()).toBeVisible();
    await expect(page.getByRole("tablist")).toBeHidden();
    if (info.project.name === "desktop") await page.pdf({ path: "test-results/performance-review.pdf", preferCSSPageSize: true });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await page.emulateMedia({ media: "screen" });
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("tablist")).toBeVisible();
  });

  test("activity tab draws the rhythm heatmap", async ({ page }, info) => {
    await stub(page, ADMIN, { "employees/4/summary": SUMMARY(true), "employees/4/activity": ACTIVITY });
    await page.goto("/dashboard/employee-analytics/employee/4?tab=activity");
    await expect(page.getByRole("img", { name: "Activities by weekday and hour of day" })).toBeVisible();
    await expect(page.getByText("Busiest Tue, around 11 am")).toBeVisible();
    await expect(page.getByText("Follow-up discipline")).toBeVisible();
    await page.locator("#panel").screenshot({ path: `test-results/ea-activity-${info.project.name}.png` });
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });

  test("changing the period asks the server and is kept in the URL", async ({ page }) => {
    const seen: string[] = [];
    await stub(page, ADMIN, { directory: (u) => { seen.push(u.search); return DIRECTORY; } });
    await page.goto("/dashboard/employee-analytics");
    await expect(page.getByRole("list", { name: "Team totals" })).toBeVisible();
    await page.getByRole("button", { name: "7 days" }).click();
    await expect.poll(() => seen.some((s) => s.includes("period=7d"))).toBe(true);
    await expect(page).toHaveURL(/period=7d/);
  });

  test("compare marks the best figure, with lower-is-better respected", async ({ page }) => {
    await stub(page, ADMIN, { directory: DIRECTORY, compare: COMPARE });
    await page.goto("/dashboard/employee-analytics/compare?ids=4,5&view=table");
    await expect(page.getByRole("row", { name: /Sales value/ })).toContainText("Best");
    const overdueRow = page.getByRole("row", { name: /Overdue follow-ups/ });
    await expect(overdueRow.locator("td").nth(0)).not.toContainText("Best");   // 8 overdue
    await expect(overdueRow.locator("td").nth(1)).toContainText("Best");       // 1 overdue: lower is better
  });

  test("compare opens as charts, with a readable day and a table behind it", async ({ page }, info) => {
    await stub(page, ADMIN, { directory: DIRECTORY, compare: COMPARE });
    await page.goto("/dashboard/employee-analytics/compare?ids=4,5");
    await expect(page.getByRole("img", { name: /Activities per day/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sales value" })).toBeVisible();
    await page.getByRole("button", { name: /^Today:/ }).focus();
    await expect(page.getByRole("status").filter({ hasText: "Priya Nair" })).toContainText("Today");
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/ea-compare-${info.project.name}.png`, fullPage: true });
    await page.getByRole("button", { name: "Table", exact: true }).click();
    await expect(page).toHaveURL(/view=table/);
    await expect(page.getByRole("row", { name: /Sales value/ })).toBeVisible();
  });

  test("leaderboard ranks and switching metric is kept in the URL", async ({ page }) => {
    await stub(page, ADMIN, { leaderboard: LEADERBOARD });
    await page.goto("/dashboard/employee-analytics/leaderboard");
    await expect(page.getByText("75.8% of team")).toBeVisible();
    await expect(page.getByRole("list", { name: "Top places" })).toContainText(NAME);
    await page.getByLabel("Rank by").selectOption("calls");
    await expect(page).toHaveURL(/metric=calls/);
  });

  test("leaderboard leaves people with nothing unranked and fits every width", async ({ page }, info) => {
    const person = (id: number, name: string, value: string) => ({ id, rank: id, name, role_name: "Sales Executive", branch: "Malappuram", value, previous: "0.00", delta: value, delta_pct: null, share: null });
    const entries = [person(1, "Asha", "9000.00"), person(2, "Binu", "5800.00"), person(3, "Cyril", "4000.00"), person(4, "Deepa", "1000.00"), person(5, "Esa", "0.00"), person(6, "Muhammad Abdul Rahman Kunhimohammed", "0.00")];
    await stub(page, ADMIN, { leaderboard: { ...LEADERBOARD, entries } });
    await page.goto("/dashboard/employee-analytics/leaderboard");
    await expect(page.getByRole("list", { name: "Top places" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("list", { name: "Ranking" }).getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("list", { name: "Not ranked" }).getByRole("listitem")).toHaveCount(2);
    await page.screenshot({ path: `test-results/ea-board-${info.project.name}.png` });
    for (const width of [280, 640, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await overflow(page), `overflow at ${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test("targets: edit, save only what changed, show confirmation", async ({ page }) => {
    let body: { month: string; rows: unknown[] } | null = null;
    let reads = 0;
    await stub(page, ADMIN, { targets: (_u, method, post) => { if (method === "PUT") { body = JSON.parse(post ?? "{}"); } else reads += 1; return TARGETS; } });
    await page.goto("/dashboard/employee-analytics/targets?metric=calls");
    const save = page.getByRole("button", { name: /Save/ });
    await expect(save).toBeDisabled();
    await page.locator("#t-5-calls").fill("120");
    await expect(page.getByRole("button", { name: "Save 1 change" })).toBeEnabled();
    await page.getByRole("button", { name: "Save 1 change" }).click();
    await expect(page.getByRole("status")).toContainText("Saved 1 target");
    expect(reads).toBe(1);  // the save reply is used; nothing is fetched a second time
    expect(body).toMatchObject({ rows: [{ employee_id: 5, metric: "calls", value: "120" }] });
  });

  test("targets for 50 people: paged, searchable, filled in together, edits kept across pages", async ({ page }, info) => {
    const employees = Array.from({ length: 50 }, (_, i) => ({ id: 100 + i, name: `Person ${String(i + 1).padStart(2, "0")}`, role_name: "Sales Executive", targets: {}, progress: [], attainment: null }));
    let body: { rows: unknown[] } | null = null;
    await stub(page, ADMIN, { targets: (_u, method, post) => { if (method === "PUT") body = JSON.parse(post ?? "{}"); return { ...TARGETS, employees }; } });
    await page.goto("/dashboard/employee-analytics/targets?metric=calls");
    const list = page.getByRole("list", { name: "Calls targets" });
    await expect(list.getByRole("listitem")).toHaveCount(10);
    await page.locator("#t-100-calls").fill("7");
    await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Next" }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator("#t-110-calls")).toBeVisible();
    await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Previous" }).click();
    await expect(page.locator("#t-100-calls")).toHaveValue("7");

    await page.getByLabel("Same target for 50").fill("120");
    await page.getByRole("button", { name: "Fill in" }).click();
    await expect(page.getByRole("button", { name: "Save 50 changes" })).toBeInViewport();
    await page.screenshot({ path: `test-results/ea-targets-${info.project.name}.png` });
    for (const width of [280, 768, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await overflow(page), `overflow at ${width}px`).toBeLessThanOrEqual(1);
    }
    await page.getByLabel("Find someone").fill("Person 4");
    await expect(list.getByRole("listitem")).toHaveCount(10);  // Person 40 to 49
    await page.getByRole("button", { name: "Save 50 changes" }).click();
    await expect.poll(() => body?.rows.length).toBe(50);
  });

  test("staff get their own analytics and no team views", async ({ page }) => {
    await stub(page, STAFF, { "employees/4/summary": SUMMARY(false) });
    await page.goto("/dashboard/employee-analytics/me");
    await expect(page.getByRole("heading", { name: "My analytics" })).toBeVisible();
    await expect(page.locator("#panel")).toContainText("₹1,25,000");
    await expect(page.getByRole("columnheader", { name: "Team average" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Employee analytics" })).toHaveCount(0);
    await page.goto("/dashboard/employee-analytics");
    await expect(page.getByText(/do not have access/i)).toBeVisible();
  });

  test("a server error shows a retry", async ({ page }) => {
    await stub(page, ADMIN, { directory: 500 });
    await page.goto("/dashboard/employee-analytics");
    await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toBeVisible();
  });

  test("fits a 280px screen", async ({ page }) => {
    await page.setViewportSize({ width: 280, height: 700 });
    await stub(page, ADMIN, { directory: DIRECTORY, "employees/4/summary": SUMMARY(true), "employees/4/activity": ACTIVITY });
    await page.goto("/dashboard/employee-analytics");
    await expect(page.getByRole("list", { name: "Team totals" })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await page.goto("/dashboard/employee-analytics/employee/4?tab=activity");
    await expect(page.getByRole("img", { name: "Activities by weekday and hour of day" })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });
});
