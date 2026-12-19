import { expect, test, type Page } from "@playwright/test";
import { ADMIN, mockApi, signInAs, type MockContact, type MockSaleItem } from "./fixtures/api";

const CONTACT: MockContact = {
  id: 10, contact_type: "consumer", name: "Asha Consumer", phone: "+919000000010",
  district: "Kozhikode", address: null, profession_type: null,
  lead_stage: null, lead_source: null, assigned_to: { id: 1, name: "Ada Admin" },
  created_by: null, created_at: "2026-10-01T09:00:00",
};

const SALE: MockSaleItem = {
  id: 1, sale_no: "S-001", sold_at: "2026-11-15T10:00:00",
  source: "direct",
  order_status: "delivered", payment_status: "paid",
  total_amount: "25000.00", balance_due: "0.00",
  items_summary: "SS Tank 500L × 1",
};

const UNPAID_SALE: MockSaleItem = {
  id: 2, sale_no: "S-002", sold_at: "2026-10-01T09:00:00",
  source: "pipeline",
  order_status: "placed", payment_status: "unpaid",
  total_amount: "12000.00", balance_due: "12000.00",
  items_summary: "SS Tank 300L × 1",
};

async function openContactDetail(page: Page, contact: MockContact, sales: Record<number, MockSaleItem[]> = {}) {
  await signInAs(page, ADMIN);
  const api = await mockApi(page, { viewer: ADMIN, contacts: [contact], sales });
  await page.goto("/dashboard/contacts");
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  await page.locator("article, tr").filter({ hasText: contact.name })
    .and(page.locator(":visible")).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  return api;
}

test.describe("contact detail modal — Purchases tab", () => {
  test("Purchases tab button is visible in the detail modal", async ({ page }) => {
    await openContactDetail(page, CONTACT, { [CONTACT.id]: [SALE] });
    await expect(page.getByRole("dialog").getByRole("tab", { name: /Purchases/i })).toBeVisible();
  });

  test("does not fetch sales before the Purchases tab is clicked", async ({ page }) => {
    const api = await openContactDetail(page, CONTACT, { [CONTACT.id]: [SALE] });
    // The detail modal opens on the Details tab — no sales request should fire yet.
    expect(api.callsTo("GET", `/contacts/${CONTACT.id}/sales`)).toHaveLength(0);
  });

  test("fetches sales and renders sale card after clicking Purchases tab", async ({ page }) => {
    const api = await openContactDetail(page, CONTACT, { [CONTACT.id]: [SALE] });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: /Purchases/i }).click();
    // Network call was made.
    await expect.poll(() => api.callsTo("GET", `/contacts/${CONTACT.id}/sales`).length).toBeGreaterThanOrEqual(1);
    // Sale card renders with the sale number and product summary.
    await expect(dialog.getByText("S-001")).toBeVisible();
    await expect(dialog.getByText("SS Tank 500L × 1")).toBeVisible();
  });

  test("tab label updates to 'Purchases · 1' once data loads", async ({ page }) => {
    await openContactDetail(page, CONTACT, { [CONTACT.id]: [SALE] });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: /Purchases/i }).click();
    await expect(dialog.getByRole("tab", { name: "Purchases · 1" })).toBeVisible();
  });

  test("shows green 'All paid' chip when outstanding balance is zero", async ({ page }) => {
    await openContactDetail(page, CONTACT, { [CONTACT.id]: [SALE] });
    await page.getByRole("dialog").getByRole("tab", { name: /Purchases/i }).click();
    await expect(page.getByRole("dialog").getByText("All paid")).toBeVisible();
  });

  test("shows amber outstanding chip when contact has an unpaid sale", async ({ page }) => {
    await openContactDetail(page, CONTACT, { [CONTACT.id]: [UNPAID_SALE] });
    await page.getByRole("dialog").getByRole("tab", { name: /Purchases/i }).click();
    // Amber chip shows the outstanding amount label.
    await expect(page.getByRole("dialog").getByText(/outstanding/i)).toBeVisible();
  });

  test("shows 'View →' link pointing to the sale detail page", async ({ page }) => {
    await openContactDetail(page, CONTACT, { [CONTACT.id]: [SALE] });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: /Purchases/i }).click();
    await expect(dialog.getByText("S-001")).toBeVisible();
    const viewLink = dialog.getByRole("link", { name: /view/i }).first();
    await expect(viewLink).toBeVisible();
    const href = await viewLink.getAttribute("href");
    expect(href).toMatch(/\/dashboard\/sales\/1/);
  });

  test("shows empty-state message when contact has no sales", async ({ page }) => {
    // Pass an empty sales map — the mock returns total_count=0 and items=[].
    await openContactDetail(page, CONTACT, {});
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: /Purchases/i }).click();
    await expect(dialog.getByText("No purchases recorded yet.")).toBeVisible();
  });

  test("tab label shows 'Purchases · 0' when contact has no sales", async ({ page }) => {
    await openContactDetail(page, CONTACT, {});
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: /Purchases/i }).click();
    await expect(dialog.getByRole("tab", { name: "Purchases · 0" })).toBeVisible();
  });
});
