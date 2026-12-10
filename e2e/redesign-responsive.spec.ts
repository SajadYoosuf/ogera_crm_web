import { test, expect, type Page, type Route } from "@playwright/test";
import { mockApi, signInAs, ADMIN, type Viewer } from "./fixtures/api";

// Support, Employees, Attendance, Expense claims, My expenses, Settings and the date picker at phone, small-phone and tablet widths,
// with every dialog opened. Checks that nothing scrolls sideways and that tap targets are at least 44px
// tall on touch screens. The backend is stubbed; nothing is saved.

const SALES_EXEC: Viewer = { id: 7, name: "Sam Sales", email: "sam.sales@ogera.com", role: "sales_executive" };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const iso = (daysAgo: number, hour = 10) => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 11) + `${String(hour).padStart(2, "0")}:15:00`;

const TICKETS = [
  { id: 1, ticket_number: "TKT-0001", subject: "Water tank leaking after installation at the customer's house", description: "Customer says the tank drips at the outlet.", status: "open", priority: "urgent", category: "installation", contact_id: 4, contact_name: "Asha Menon", contact_phone: "+919876543210", assigned_to: 2, assignee_name: "Maya Manager", created_by: 1, creator_name: "Ada Admin", sla_breached: true, resolved_at: null, created_at: iso(3), updated_at: iso(1), age_seconds: 3 * 86400 },
  { id: 2, ticket_number: "TKT-0002", subject: "Invoice copy", description: null, status: "in_progress", priority: "low", category: null, contact_id: null, contact_name: null, contact_phone: null, assigned_to: null, assignee_name: null, created_by: 1, creator_name: "Ada Admin", sla_breached: false, resolved_at: null, created_at: iso(1), updated_at: iso(1), age_seconds: 86400 },
];
const COMMENTS = [{ id: 1, ticket_id: 1, author_id: 1, author_name: "Ada Admin", body: "Technician booked for tomorrow morning.", is_internal: true, created_at: iso(1) }];
const ATTENDANCE = [
  { employee_id: 3, name: "Ravi Kumar", status: "active", checkin_at: iso(0, 4), checkout_at: null, duration_minutes: null },
  { employee_id: 4, name: "Nisha Nair", status: "checked_out", checkin_at: iso(0, 3), checkout_at: iso(0, 11), duration_minutes: 480 },
  { employee_id: 5, name: "Arjun Das", status: "absent", checkin_at: null, checkout_at: null, duration_minutes: null },
];
const EXPENSES = [
  { id: 7, employee_id: 3, employee_name: "Ravi Kumar", title: "Petrol to Kottakkal site and back", category: "petrol", amount: "850.00", bill_photo_url: null, status: "pending", rejection_reason: null, reviewed_by: null, reviewed_by_name: null, reviewed_at: null, created_at: iso(2) },
  { id: 8, employee_id: 4, employee_name: "Nisha Nair", title: "Lunch with installer team", category: "food", amount: "420.00", bill_photo_url: null, status: "rejected", rejection_reason: "Bill photo is unreadable", reviewed_by: 1, reviewed_by_name: "Ada Admin", reviewed_at: iso(1), created_at: iso(3) },
];

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const LIVE_STAFF = [
  { userId: 11, name: "Shamil Ahmed", phone: "+919800000011", latitude: 10.99, longitude: 76.21, recordedAt: minutesAgo(1), state: "moving", colorIndex: 0 },
  { userId: 12, name: "Mish Al Hanan", phone: null, latitude: 10.98, longitude: 76.0, recordedAt: minutesAgo(300), state: "connection_lost", colorIndex: 1 },
  { userId: 13, name: "Ajmal", phone: "+919800000013", latitude: null, longitude: null, recordedAt: minutesAgo(30), state: "idle", colorIndex: 2, onDuty: true, missingSince: minutesAgo(30) },
];
// Pings every 5 minutes: a long stop, a drive, a slow-traffic "idle" ping, a second stop.
const ROUTE = [
  ...[180, 175, 170, 165].map((m) => ({ latitude: 10.95, longitude: 76.2, recordedAt: minutesAgo(m), state: "idle" })),
  { latitude: 10.96, longitude: 76.205, recordedAt: minutesAgo(160), state: "moving" },
  { latitude: 10.97, longitude: 76.207, recordedAt: minutesAgo(155), state: "idle" },
  { latitude: 10.98, longitude: 76.209, recordedAt: minutesAgo(150), state: "moving" },
  ...[145, 140, 135].map((m) => ({ latitude: 10.99, longitude: 76.21, recordedAt: minutesAgo(m), state: "idle" })),
];
const DAY_EVENTS = [{ type: "lead_added", timestamp: minutesAgo(142), label: "Asha Menon", lat: 10.99, lng: 76.21, entity_id: 5, entity_type: "lead" }];

async function stubBackend(page: Page, viewer: Viewer = ADMIN) {
  // No map tiles or street lookups from the internet in tests.
  await page.route(/tile\.openstreetmap\.org|nominatim\.openstreetmap\.org/, (route) =>
    route.request().url().includes("nominatim")
      ? route.fulfill({ status: 200, headers: CORS, contentType: "application/json", body: JSON.stringify({ address: { road: "Valambur Road", town: "Perinthalmanna" } }) })
      : route.fulfill({ status: 404, body: "" }),
  );
  // The dev-only Next.js badge sits over bottom-left buttons on phones; it is not part of the app.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "nextjs-portal { display: none !important; }";
      document.head.append(style);
    });
  });
  await mockApi(page, { viewer });
  // Registered after mockApi, so these win; anything else falls through to mockApi.
  await page.route("**/api/v1/**", async (route: Route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    const json = (body: unknown) => route.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (path === "/tickets") return json({ items: TICKETS, total: TICKETS.length, skip: 0, limit: 25 });
    if (path === "/tickets/stats") return json({ open: 1, in_progress: 1, pending: 0, overdue: 1 });
    if (/^\/tickets\/\d+\/comments$/.test(path)) return json(COMMENTS);
    const ticket = path.match(/^\/tickets\/(\d+)$/);
    if (ticket) return json(TICKETS.find((t) => t.id === Number(ticket[1])));
    if (path.startsWith("/attendance/list")) return json(ATTENDANCE);
    if (path === "/staff/locations/live") return json(LIVE_STAFF);
    if (path === "/staff/locations/day-timeline") return json({ route: ROUTE, events: DAY_EVENTS });
    if (path === "/expenses") return json({ items: viewer.role === "admin" ? EXPENSES : EXPENSES.slice(0, 2), total: 2, pending_count: 1 });
    return route.fallback();
  });
}

const SHOTS = process.env.SHOT_DIR;
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${page.viewportSize()?.width}-${name}.png`, fullPage: false });
}

/** No sideways page scroll, and (on touch) every visible control in the page or dialog is at least 44px tall. */
async function expectFits(page: Page, scope: string, touch: boolean) {
  // Dialogs open with a short scale-up; measured mid-animation a 44px control reads 43px. Wait it out.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  const result = await page.evaluate(({ scope, touch }) => {
    const root = document.querySelector(scope) ?? document.body;
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const small = touch
      ? [...root.querySelectorAll<HTMLElement>("button, a[href], input:not([type=checkbox]):not([type=hidden]), select, textarea, [role=radio], [role=combobox]")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          // Skip hidden, inline text links and controls a wider ancestor makes tappable.
          if (!r.width || !r.height || !el.offsetParent || el.closest("[aria-hidden=true]")) return false;
          // "Generate" sits 2px inside the 44px password field, so the finger lands on a 44px band anyway.
          if (el.getAttribute("aria-label") === "Generate a strong password") return false;
          // The kit checkbox draws an 18px box but has an invisible 44px hit area around it (::after).
          if (el.getAttribute("role") === "checkbox") return false;
          // The settings on/off switch draws a 24px track inside a 44px row, with a 44px hit area (::after).
          if (el.getAttribute("role") === "switch") return false;
          // A subject link inside a table row: the whole row is the tap target.
          if (el.closest("tr[tabindex], tr[role=button], tr.cursor-pointer")) return false;
          // Leaflet's credit line ("Leaflet | © OpenStreetMap") is required small print, not a control.
          if (el.closest(".leaflet-control-attribution")) return false;
          return r.height < 43.5;
        })
        .map((el) => `${(el.getAttribute("aria-label") || el.textContent?.trim() || el.outerHTML.slice(0, 140)).trim().slice(0, 140)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`)
      : [];
    // A table that only fits by scrolling sideways hides columns (often the actions) on that device.
    const clipped = [...document.querySelectorAll<HTMLElement>("table")]
      .filter((table) => table.offsetParent && table.parentElement && table.parentElement.scrollWidth > table.parentElement.clientWidth + 1)
      .map((table) => `${table.parentElement!.scrollWidth} > ${table.parentElement!.clientWidth}`);
    return { overflow, small, clipped };
  }, { scope, touch });
  expect(result.overflow, "page scrolls sideways").toBeLessThanOrEqual(0);
  expect(result.small, "tap targets under 44px").toEqual([]);
  expect(result.clipped, "tables cut off at the right edge").toEqual([]);
}

for (const size of [
  { name: "phone", width: 375, height: 812, touch: true },
  { name: "small phone", width: 320, height: 640, touch: true },
  { name: "tablet", width: 820, height: 1180, touch: true },
  { name: "tablet landscape", width: 1180, height: 820, touch: true },
  { name: "laptop", width: 1280, height: 800, touch: false },
]) {
  test.describe(`${size.name} (${size.width})`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: size.width < 768 });

    test("Support: list, ticket detail and New ticket", async ({ page }) => {
      await signInAs(page);
      await stubBackend(page);
      await page.goto("/dashboard/tickets");
      await expect(page.getByRole("heading", { name: "Support" })).toBeVisible();
      await expect(page.getByText("Water tank leaking", { exact: false }).locator("visible=true").first()).toBeVisible();
      await expectFits(page, "main", size.touch);
      await shot(page, "support");

      await page.getByText("Water tank leaking", { exact: false }).locator("visible=true").first().click();
      const detail = page.getByRole("dialog");
      await expect(detail.getByText("Technician booked")).toBeVisible();
      await expect(detail.getByRole("combobox", { name: "Assigned to" })).toHaveValue("2");
      await expectFits(page, "[role=dialog]", size.touch);
      await shot(page, "ticket-detail");
      await page.keyboard.press("Escape");
      await expect(detail).toBeHidden();

      await page.getByRole("button", { name: "New ticket" }).click();
      const create = page.getByRole("dialog", { name: "New ticket" });
      await expect(create.getByLabel("Subject")).toBeFocused();
      await expectFits(page, "[role=dialog]", size.touch);
      await shot(page, "new-ticket");
      await create.getByRole("button", { name: "Cancel" }).click();
      await expect(create).toBeHidden();
    });

    test("Employees: list, detail, Add and Delete dialogs", async ({ page }) => {
      await signInAs(page);
      await stubBackend(page);
      await page.goto("/dashboard/employees");
      await expect(page.getByRole("heading", { name: "Employees" })).toBeVisible();
      await expectFits(page, "main", size.touch);
      await shot(page, "employees");

      await page.getByRole("button", { name: "Add employee" }).click();
      const add = page.getByRole("dialog");
      await expect(add).toBeVisible();
      await expectFits(page, "[role=dialog]", size.touch);
      await shot(page, "add-employee");
      await page.keyboard.press("Escape");
      await expect(add).toBeHidden();

      const deleteButton = page.getByRole("button", { name: /^Delete / }).locator("visible=true").first();
      await deleteButton.click();
      const confirm = page.getByRole("alertdialog");
      await expect(confirm.getByRole("button", { name: /Delete/ })).toHaveCSS("color", "rgb(255, 255, 255)");
      await expectFits(page, "[role=alertdialog]", size.touch);
      await shot(page, "delete-employee");
      await confirm.getByRole("button", { name: "Cancel" }).click();
      await expect(confirm).toBeHidden();
    });

    test("Attendance: summary and list", async ({ page }) => {
      await signInAs(page);
      await stubBackend(page);
      await page.goto("/dashboard/attendance");
      await expect(page.getByText("Ravi Kumar").locator("visible=true").first()).toBeVisible();
      await expect(page.getByText("so far").locator("visible=true").first()).toBeVisible();
      await expectFits(page, "main", size.touch);
      await shot(page, "attendance");
    });

    test("Expense claims: list and Reject dialog", async ({ page }) => {
      await signInAs(page);
      await stubBackend(page);
      await page.goto("/dashboard/expenses");
      await expect(page.getByText("Ravi Kumar").locator("visible=true").first()).toBeVisible();
      await expectFits(page, "main", size.touch);
      await shot(page, "expenses");

      await page.getByRole("button", { name: "Reject", exact: true }).locator("visible=true").first().click();
      const reject = page.getByRole("dialog", { name: "Reject claim" });
      await expect(reject.getByLabel(/Rejection note/)).toBeFocused();
      await expect(reject.getByRole("button", { name: "Reject claim" })).toHaveCSS("color", "rgb(255, 255, 255)");
      await expectFits(page, "[role=dialog]", size.touch);
      await shot(page, "reject-claim");
      await reject.getByRole("button", { name: "Cancel" }).click();
      await expect(reject).toBeHidden();
    });

    test("Settings: every section, and the section picker below lg", async ({ page }) => {
      await signInAs(page);
      await stubBackend(page);
      await page.goto("/dashboard/settings");
      await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
      const labels = ["General", "Account", "Integrations", "WhatsApp", "WhatsApp Templates", "Lead Statuses", "Lead Sources", "Products & Fields", "Deal Stages", "Follow-ups", "Branches", "Districts", "Roles & Access"];
      const sidebar = size.width >= 1024;
      for (const label of labels) {
        if (sidebar) {
          await page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: label, exact: true }).click();
        } else {
          await page.getByRole("button", { name: /Change$/ }).click();
          const sheet = page.getByRole("dialog", { name: "Settings sections" });
          await expectFits(page, "[role=dialog]", size.touch);
          await sheet.getByRole("button", { name: label, exact: true }).click();
          await expect(sheet).toBeHidden();
        }
        await expect(page.getByRole("region", { name: label })).toBeVisible();
        // Let the section's requests settle so the check sees its real layout, not the skeleton.
        await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
        await expectFits(page, "main", size.touch);
        await shot(page, `settings-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`);
      }
    });

    test("Date picker: opens, picks today, clears", async ({ page }) => {
      await signInAs(page);
      await stubBackend(page);
      await page.goto("/dashboard/expenses");
      await expect(page.getByText("Ravi Kumar").locator("visible=true").first()).toBeVisible();
      await page.getByRole("button", { name: /^From/ }).click();
      const picker = page.getByRole("dialog");
      await expect(picker.getByRole("grid")).toBeVisible();
      await expectFits(page, "[role=dialog]", size.touch);
      await shot(page, "date-picker");
      await picker.getByRole("button", { name: "Today" }).click();
      await expect(picker).toBeHidden();
      await expect(page.getByRole("button", { name: /^From: / })).not.toHaveAccessibleName(/Any day/);
      await page.getByRole("button", { name: "Clear from" }).click();
      await expect(page.getByRole("button", { name: /^From: Any day/ })).toBeVisible();
    });

    test("Field map: team, sheet, one person's day", async ({ page }) => {
      test.setTimeout(60_000);
      await signInAs(page);
      await stubBackend(page);
      await page.goto("/dashboard/field-map");
      await expect(page.getByRole("heading", { name: "Field map" })).toBeVisible();
      const staff = page.getByRole("list", { name: "Field staff" });
      // The map's code loads on demand; the first visit in dev also compiles it.
      await expect(staff.getByRole("button", { name: /Shamil Ahmed/ })).toBeVisible({ timeout: 30_000 });
      await expect(page.locator(".leaflet-container")).toBeVisible();

      // The map fills the screen under the top bar: the page never scrolls, so a finger on the map moves the map.
      const layout = await page.evaluate(() => {
        const main = document.getElementById("main-content")!;
        const map = document.querySelector(".leaflet-container")!.getBoundingClientRect();
        return { pageScroll: main.scrollHeight - main.clientHeight, mapHeight: map.height, mapWidth: map.width, bottom: map.bottom, viewport: innerHeight };
      });
      expect(layout.pageScroll, "page scrolls under the map").toBeLessThanOrEqual(0);
      expect(layout.mapHeight).toBeGreaterThan(300);
      expect(Math.round(layout.bottom)).toBe(layout.viewport);
      await expect(page.locator(".fm-pin")).toHaveCount(2);
      await expectFits(page, "main", size.touch);
      await shot(page, "field-map");

      // Filter chips double as the legend.
      await page.getByRole("radio", { name: /No location/ }).click();
      await expect(staff.getByRole("button")).toHaveCount(1);
      await page.getByRole("radio", { name: /^All/ }).click();

      if (size.width < 1024) {
        // Phones and tablets: the list is a bottom sheet over the map; tapping the handle opens it fully and back.
        const handle = page.getByRole("button", { name: "Show more of the list" });
        await handle.click();
        await expect(page.getByRole("button", { name: "Show more map" })).toHaveAttribute("aria-expanded", "true");
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
        await shot(page, "field-map-sheet-open");
        await page.getByRole("button", { name: "Show more map" }).click();
      }

      await staff.getByRole("button", { name: /Shamil Ahmed/ }).click();
      await expect(page.getByRole("heading", { name: "Shamil Ahmed" })).toBeVisible();
      const day = page.getByRole("list", { name: "The day, in order" });
      // 4 idle pings = one stop; the "idle" ping in traffic folds into the drive; then the visit and the last stop.
      await expect(day.getByRole("listitem")).toHaveCount(4);
      await expect(day.getByText("On the move")).toHaveCount(1);
      await expect(page.getByRole("link", { name: "Call Shamil Ahmed" })).toHaveAttribute("href", "tel:+919800000011");
      await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(3); // route casing, route, start marker
      await expectFits(page, "main", size.touch);
      await shot(page, "field-map-day");

      await day.getByRole("button", { name: "Show on map" }).click();
      await page.getByRole("button", { name: "Previous day" }).click();
      await expect(page.getByRole("button", { name: "Today" })).toBeVisible();
      await page.getByRole("button", { name: "All staff" }).click();
      await expect(staff.getByRole("button", { name: /Shamil Ahmed/ })).toBeVisible();
    });

    test("My expenses: list and New claim", async ({ page }) => {
      await signInAs(page, SALES_EXEC);
      await stubBackend(page, SALES_EXEC);
      await page.goto("/dashboard/my-expenses");
      await expect(page.getByRole("heading", { name: "My expenses" })).toBeVisible();
      await expect(page.getByText("Bill photo is unreadable")).toBeVisible();
      await expectFits(page, "main", size.touch);
      await shot(page, "my-expenses");

      await page.getByRole("button", { name: "New claim" }).click();
      const create = page.getByRole("dialog", { name: "New expense claim" });
      await expect(create.getByLabel(/What is this for/)).toBeFocused();
      await expectFits(page, "[role=dialog]", size.touch);
      await shot(page, "new-expense");
      await create.getByRole("button", { name: "Cancel" }).click();
      await expect(create).toBeHidden();
    });
  });
}
