// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ listProducts: vi.fn(), getProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn() }));
const push = vi.hoisted(() => vi.fn());
const role = vi.hoisted(() => ({ value: "admin" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/dashboard/products",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t", user: { role: role.value } }) }));
vi.mock("@/hooks/usePermission", () => ({ useCanDo: () => () => true }));
vi.mock("@/components/NavbarUserSection", () => ({ default: () => null }));
vi.mock("@/features/settings/api/fields", () => ({ listProductFields: () => Promise.resolve([]) }));
vi.mock("@/features/products/api/products", () => api);

import ProductDetailView from "@/features/products/ProductDetailView";
import ProductFormView from "@/features/products/ProductFormView";
import ProductsView from "@/features/products/ProductsView";

const tank = { id: 3, name: "Loft Tank", price: "1000.00", offer_price: "900.00", sku: "LT-1", description: null, is_active: true, data: {}, created_at: null, updated_at: null, list_fields: [] };

beforeEach(() => {
  role.value = "admin";
  api.listProducts.mockResolvedValue({ items: [tank], total: 1, skip: 0, limit: 25 });
  api.getProduct.mockResolvedValue(tank);
  api.createProduct.mockResolvedValue({ ...tank, id: 8 });
  api.updateProduct.mockResolvedValue({ ...tank, is_active: false });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Products", () => {
  it("lists each product with its offer and links to its page", async () => {
    render(<ProductsView />);
    const row = await screen.findByRole("link", { name: /Loft Tank/ });
    expect(row.getAttribute("href")).toBe("/dashboard/products/3");
    expect(row.textContent).toContain("₹900");
    expect(row.textContent).toContain("10% off");
  });

  it("hides adding from staff", async () => {
    role.value = "staff";
    render(<ProductsView />);
    await screen.findByRole("link", { name: /Loft Tank/ });
    expect(screen.queryByRole("link", { name: /Add product/ })).toBeNull();
  });

  it("asks before deactivating", async () => {
    render(<ProductDetailView id={3} />);
    fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));
    expect(api.updateProduct).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Deactivate" }).at(-1)!);
    await waitFor(() => expect(api.updateProduct).toHaveBeenCalledWith("t", 3, { is_active: false }));
  });

  it("refuses an offer above the price, then saves", async () => {
    render(<ProductFormView id={null} />);
    fireEvent.change(await screen.findByLabelText(/Product name/), { target: { value: "Pump" } });
    fireEvent.change(screen.getByLabelText(/^Price\b/, { selector: "input" }), { target: { value: "500" } });
    fireEvent.change(screen.getByLabelText(/Offer price/, { selector: "input" }), { target: { value: "600" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Add product" })[0]);
    expect(api.createProduct).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Offer price/, { selector: "input" }), { target: { value: "450" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Add product" })[0]);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard/products/8"));
    expect(api.createProduct.mock.calls[0][1]).toMatchObject({ name: "Pump", price: "500", offer_price: "450" });
  });
});
