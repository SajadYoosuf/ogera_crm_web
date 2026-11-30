import { test, expect, type Page } from "@playwright/test";
import { mockApi, signInAs, ADMIN } from "./fixtures/api";

// The Leads list at phone, tablet and desktop widths, with the leads API stubbed.
// Phone shows one card per lead; tablet and up show the table; the lower-priority
// columns appear from xl. Also covers keyboard closing of the bulk-assign dialog.

const lead = (id: number, first: string, last: string, status = "new") => ({
  id, first_name: first, last_name: last, phone: "+919876543210", email: null,
  source_id: 1, source_name: "Website", status, score: 40, tags: ["meta"],
  whatsapp_sent: false, assigned_to: null, assigned_name: null, created_by: 1,
  created_by_name: "Ada Admin", branch_id: null, branch_name: "calicut",
  created_at: "2026-11-30T10:00:00", updated_at: "2026-11-30T10:00:00",
  contact_id: null, converted_at: null, address: null, notes: null, raw_payload: null,
  phone_key: null, deleted_at: null,
});

const LEADS = [lead(1, "Asha", "Menon"), lead(2, "Ravi", "Kumar", "contacted")];

/**
 * The dev server's backend host comes from .env.local, which may differ from the
 * host mockApi() listens on, so these handlers match any backend host on port 8000.
 * The path is read with or without the /api/v1 prefix, so the spec works with either client base URL.
 * Registered after mockApi, so they win for every API call this page makes.
 */
const isBackendCall = (url: URL) => url.port === "8000";

async function mockLeads(page: Page, items = LEADS, failList = false) {
  await mockApi(page, { viewer: ADMIN });
  await page.route(isBackendCall, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (request.method() !== "GET") return json(200, {});

    if (path === "/leads") {
      if (failList) return json(500, { detail: "Server is busy" });
      return json(200, { items, total: items.length, skip: 0, limit: 20 });
    }
    if (path === "/leads/statuses") return json(200, [{ value: "new", label: "New" }, { value: "contacted", label: "Contacted" }]);
    const detail = path.match(/^\/leads\/(\d+)$/);
    if (detail) return json(200, items.find((item) => item.id === Number(detail[1])) ?? items[0]);
    if (path === "/employees") return json(200, { items: [{ id: 1, name: "Ada Admin", email: ADMIN.email, role: "admin", is_active: true }], total: 1, skip: 0, limit: 100 });
    if (path === "/branches" || path === "/lead-sources") return json(200, []);
    if (path.startsWith("/settings/enums/")) return json(200, []);
    return json(200, []);
  });
}

test.describe("phone (390 × 844)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("shows one card per lead and no table", async ({ page }) => {
    await signInAs(page);
    await mockLeads(page);
    await page.goto("/dashboard/leads");

    const list = page.getByRole("list", { name: "Leads" });
    await expect(list).toBeVisible();
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(page.getByRole("table")).toBeHidden();
    await expect(page.getByRole("button", { name: /^Asha Menon/ })).toBeVisible();
  });

  test("opens the lead from the card name and closes it with Escape", async ({ page }) => {
    await signInAs(page);
    await mockLeads(page);
    await page.goto("/dashboard/leads");

    await page.getByRole("button", { name: /^Asha Menon/ }).click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("shows the empty state when there are no leads", async ({ page }) => {
    await signInAs(page);
    await mockLeads(page, []);
    await page.goto("/dashboard/leads");
    await expect(page.getByRole("heading", { name: "No leads yet" })).toBeVisible();
  });

  test("shows an error with a retry action when the list fails", async ({ page }) => {
    await signInAs(page);
    await mockLeads(page, LEADS, true);
    await page.goto("/dashboard/leads");
    await expect(page.getByRole("heading", { name: "Unable to load leads" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

test.describe("tablet (834 × 1112)", () => {
  test.use({ viewport: { width: 834, height: 1112 } });

  test("shows the table with the lower-priority columns hidden", async ({ page }) => {
    await signInAs(page);
    await mockLeads(page);
    await page.goto("/dashboard/leads");

    const table = page.getByRole("table");
    await expect(table).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Name" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Tags" })).toBeHidden();
    await expect(page.getByRole("columnheader", { name: "Score" })).toBeHidden();
  });
});

test.describe("new lead branch", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const BRANCHES = [
    { id: 1, name: "Calicut", code: "calicut", is_active: true },
    { id: 2, name: "Malappuram", code: "malappuram", is_active: true },
  ];

  async function openAddLead(page: Page, branch: string | null) {
    await signInAs(page);
    await page.addInitScript((code) => {
      const user = JSON.parse(sessionStorage.getItem("ogera_user") ?? "{}");
      sessionStorage.setItem("ogera_user", JSON.stringify({ ...user, branch: code }));
    }, branch);
    await mockLeads(page);
    await page.route((url) => isBackendCall(url) && url.pathname.endsWith("/branches"), (route) =>
      route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(BRANCHES) }));
    await page.goto("/dashboard/leads");
    await page.getByRole("button", { name: "Add Lead" }).click();
    await expect(page.getByRole("dialog", { name: /New lead/ })).toBeVisible();
  }

  test("starts on the signed-in employee's branch", async ({ page }) => {
    await openAddLead(page, "malappuram");
    const dialog = page.getByRole("dialog", { name: /New lead/ });
    await expect(dialog.getByText("Malappuram", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Branch", { exact: true })).toBeVisible();
  });

  test("asks for a branch when the employee has none", async ({ page }) => {
    await openAddLead(page, null);
    const dialog = page.getByRole("dialog", { name: /New lead/ });
    await expect(dialog.getByText("Branch *", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Select a branch", { exact: true })).toBeVisible();
  });
});

test.describe("desktop (1440 × 900)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("shows every column, opens a lead from its name, and closes the bulk-assign dialog with Escape", async ({ page }) => {
    await signInAs(page);
    await mockLeads(page);
    await page.goto("/dashboard/leads");

    await expect(page.getByRole("columnheader", { name: "Tags" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Score" })).toBeVisible();

    await page.getByRole("button", { name: /^Asha Menon/ }).click();
    const detail = page.getByRole("dialog").first();
    await expect(detail).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(detail).toBeHidden();

    await page.getByRole("button", { name: "Bulk assign leads" }).click();
    const bulk = page.getByRole("dialog", { name: "Bulk assign leads" });
    await expect(bulk).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bulk).toBeHidden();
  });
});
