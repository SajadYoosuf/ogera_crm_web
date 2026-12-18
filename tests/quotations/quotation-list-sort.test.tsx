// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuotationList } from "@/features/quotations/components/QuotationList";

const listQuotations = vi.fn();

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/features/quotations/api/quotations", () => ({
  listQuotations: (...args: unknown[]) => listQuotations(...args),
}));

const lastQuery = () => listQuotations.mock.calls.at(-1)?.[1];

describe("quotation list sorting", () => {
  beforeEach(() => {
    listQuotations.mockReset().mockResolvedValue({ items: [], total: 25, page: 1, limit: 10 });
  });

  afterEach(cleanup);

  it("toggles the created date order and goes back to page 1", async () => {
    render(<QuotationList />);
    await screen.findByText("No quotations yet");
    const header = screen.getByRole("columnheader", { name: /created/i });
    const button = screen.getByRole("button", { name: /created/i });
    expect(header.getAttribute("aria-sort")).toBe("descending");
    expect(lastQuery().order).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(lastQuery().page).toBe(2));

    fireEvent.click(button);
    await waitFor(() => expect(lastQuery()).toMatchObject({ order: "asc", page: 1 }));
    expect(header.getAttribute("aria-sort")).toBe("ascending");

    fireEvent.click(button);
    await waitFor(() => expect(lastQuery().order).toBeUndefined());
    expect(header.getAttribute("aria-sort")).toBe("descending");
  });

  it("searches by contact after typing stops, from page 1", async () => {
    render(<QuotationList />);
    await screen.findByText("No quotations yet");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(lastQuery().page).toBe(2));
    const calls = listQuotations.mock.calls.length;

    const input = screen.getByRole("searchbox", { name: "Search by contact" });
    fireEvent.change(input, { target: { value: "ah" } });
    fireEvent.change(input, { target: { value: "ahmed " } });
    await waitFor(() => expect(lastQuery()).toMatchObject({ search: "ahmed", page: 1 }));
    // One request for the finished word, none for the half-typed one.
    expect(listQuotations.mock.calls.length).toBe(calls + 1);
    await screen.findByText("No quotations match “ahmed”.");

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    await waitFor(() => expect(lastQuery().search).toBeUndefined());
  });

  it("has no contact search inside one contact's quotes", () => {
    render(<QuotationList contactId={5} />);
    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});
