// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ createQuotation: vi.fn(), updateQuotation: vi.fn(), apiCall: vi.fn(), listProducts: vi.fn() }));

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/lib/api/auth", () => ({ apiCall: api.apiCall }));
vi.mock("@/features/quotations/api/quotations", () => ({ createQuotation: api.createQuotation, updateQuotation: api.updateQuotation }));
vi.mock("@/features/products/api/products", () => ({ listProducts: api.listProducts }));

import { QuotationForm } from "@/features/quotations/components/QuotationForm";

const onSaved = vi.fn();
const renderForm = () => render(<QuotationForm contactId={7} onSaved={onSaved} onCancel={vi.fn()} />);
const save = () => fireEvent.click(screen.getAllByRole("button", { name: "Save draft" })[0]);

beforeEach(() => {
  api.apiCall.mockResolvedValue([{ product_id: 1, product_name: "Solar heater", quantity: "2.00", unit_price_snapshot: "1000.00" }]);
  api.createQuotation.mockResolvedValue({ id: 9 });
  api.listProducts.mockResolvedValue({ items: [{ id: 1, name: "Solar heater", price: "1000.00", offer_price: null, sku: null }], total: 1 });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("QuotationForm", () => {
  it("pre-loads the contact's products and saves them", async () => {
    renderForm();
    expect(await screen.findByText("Solar heater")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "One more of Solar heater" }));
    save();
    await waitFor(() => expect(api.createQuotation).toHaveBeenCalled());
    expect(api.createQuotation.mock.calls[0][1].items).toEqual([
      { product_id: 1, product_name: "Solar heater", quantity: "3", unit_price: "1000", discount: "0" },
    ]);
    expect(onSaved).toHaveBeenCalledWith({ id: 9 });
  });

  it("adds one more when a product already on the quote is picked again", async () => {
    renderForm();
    await screen.findByText("Solar heater");
    fireEvent.click(screen.getByRole("combobox", { name: "Add a product" }));
    fireEvent.click(await screen.findByRole("button", { name: /Solar heater.*₹1,000/ }));
    expect((screen.getByLabelText("Quantity") as HTMLInputElement).value).toBe("3");
  });

  it("stops a discount larger than the line amount", async () => {
    renderForm();
    await screen.findByText("Solar heater");
    fireEvent.change(screen.getByLabelText("Discount"), { target: { value: "5000" } });
    expect(screen.getByText("The discount is more than the line amount.")).toBeTruthy();
    save();
    expect(api.createQuotation).not.toHaveBeenCalled();
  });
});
