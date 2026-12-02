// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContactSalesTab from "@/features/contacts/components/ContactSalesTab";
import { getContactSales, type ContactSalesResponse } from "@/features/contacts/api/contacts";
import { ApiError } from "@/lib/api/auth";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "test-token" }) }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/features/contacts/api/contacts", async (orig) => ({
  ...(await orig<typeof import("@/features/contacts/api/contacts")>()),
  getContactSales: vi.fn(),
}));

const mockGetContactSales = vi.mocked(getContactSales);

function makeResponse(overrides: Partial<ContactSalesResponse> = {}): ContactSalesResponse {
  return {
    summary: { total_count: 2, lifetime_value: "3500.00", outstanding_balance: "1000.00" },
    items: [
      {
        id: 101, sale_no: "S-001", sold_at: "2026-11-01T10:00:00",
        source: "pipeline", order_status: "delivered", payment_status: "paid",
        customer: { id: 7, name: "Asha", phone: "+919000000007" },
        branch: { id: 1, name: "Malappuram" },
        created_by: { id: 3, name: "Anu Sales" },
        items_summary: "Steel Tank ×1", item_count: 1,
        total_amount: "2000.00", paid_amount: "2000.00", balance_due: "0.00",
        cancel_reason: null,
      },
      {
        id: 102, sale_no: "S-002", sold_at: "2026-10-15T09:00:00",
        source: "direct", order_status: "confirmed", payment_status: "partial",
        customer: { id: 7, name: "Asha", phone: "+919000000007" },
        branch: { id: 1, name: "Malappuram" },
        created_by: { id: 3, name: "Anu Sales" },
        items_summary: "Stand ×2", item_count: 1,
        total_amount: "1500.00", paid_amount: "500.00", balance_due: "1000.00",
        cancel_reason: null,
      },
    ],
    ...overrides,
  };
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("ContactSalesTab — not active", () => {
  it("does not fetch when active is false", () => {
    render(<ContactSalesTab contactId={7} active={false} />);
    expect(mockGetContactSales).not.toHaveBeenCalled();
  });

  it("renders nothing while inactive", () => {
    const { container } = render(<ContactSalesTab contactId={7} active={false} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("ContactSalesTab — loading", () => {
  beforeEach(() => {
    mockGetContactSales.mockReturnValue(new Promise(() => {})); // never resolves
  });

  it("shows the loading spinner while fetching", () => {
    render(<ContactSalesTab contactId={7} active />);
    expect(screen.getByText("Loading purchases…")).toBeTruthy();
  });
});

describe("ContactSalesTab — success with sales", () => {
  beforeEach(() => {
    mockGetContactSales.mockResolvedValue(makeResponse());
  });

  it("renders summary chips after load", async () => {
    render(<ContactSalesTab contactId={7} active />);
    expect(await screen.findByText("2 sales")).toBeTruthy();
    expect(screen.getByText(/₹3,500/)).toBeTruthy();
  });

  it("highlights outstanding chip in amber when balance > 0", async () => {
    render(<ContactSalesTab contactId={7} active />);
    const chip = await screen.findByText(/outstanding/);
    expect(chip.className).toMatch(/amber/);
  });

  it("renders a card for each sale", async () => {
    render(<ContactSalesTab contactId={7} active />);
    expect(await screen.findByText("S-001")).toBeTruthy();
    expect(screen.getByText("S-002")).toBeTruthy();
  });

  it("shows amber balance text on the card where balance_due > 0", async () => {
    render(<ContactSalesTab contactId={7} active />);
    await screen.findByText("S-002");
    // S-002 has balance_due "1000.00"
    const dueEl = screen.getByText(/due/);
    expect(dueEl.className).toMatch(/amber/);
  });

  it("does not show balance text on a fully paid card", async () => {
    render(<ContactSalesTab contactId={7} active />);
    await screen.findByText("S-001");
    // S-001 balance_due is "0.00" — no "due" text for it
    const dueEls = screen.queryAllByText(/due/);
    // only one (from S-002); none should belong to S-001
    expect(dueEls.length).toBe(1);
  });

  it("renders View → links pointing to /dashboard/sales/{id}", async () => {
    render(<ContactSalesTab contactId={7} active />);
    await screen.findByText("S-001");
    const links = screen.getAllByRole("link", { name: "View →" });
    const hrefs = links.map((l) => l.getAttribute("href"));
    expect(hrefs).toContain("/dashboard/sales/101");
    expect(hrefs).toContain("/dashboard/sales/102");
  });

  it("fires onCountLoaded with the total count", async () => {
    const onCountLoaded = vi.fn();
    render(<ContactSalesTab contactId={7} active onCountLoaded={onCountLoaded} />);
    await waitFor(() => expect(onCountLoaded).toHaveBeenCalledWith(2));
  });

  it("does not re-fetch when active toggles off then back on", async () => {
    const { rerender } = render(<ContactSalesTab contactId={7} active />);
    await screen.findByText("S-001");
    expect(mockGetContactSales).toHaveBeenCalledTimes(1);

    rerender(<ContactSalesTab contactId={7} active={false} />);
    rerender(<ContactSalesTab contactId={7} active />);

    await new Promise((r) => setTimeout(r, 20));
    expect(mockGetContactSales).toHaveBeenCalledTimes(1);
  });
});

describe("ContactSalesTab — all paid", () => {
  beforeEach(() => {
    mockGetContactSales.mockResolvedValue(
      makeResponse({ summary: { total_count: 1, lifetime_value: "2000.00", outstanding_balance: "0.00" } }),
    );
  });

  it("shows green All paid chip when outstanding is zero", async () => {
    render(<ContactSalesTab contactId={7} active />);
    const chip = await screen.findByText(/All paid/);
    expect(chip.className).toMatch(/green|\[#0E4D3A\]|\[#E6F4EC\]/);
  });
});

describe("ContactSalesTab — empty state", () => {
  beforeEach(() => {
    mockGetContactSales.mockResolvedValue(
      makeResponse({ summary: { total_count: 0, lifetime_value: "0.00", outstanding_balance: "0.00" }, items: [] }),
    );
  });

  it("shows the empty state message", async () => {
    render(<ContactSalesTab contactId={7} active />);
    expect(await screen.findByText("No purchases recorded yet.")).toBeTruthy();
  });

  it("does not render any sale cards", async () => {
    render(<ContactSalesTab contactId={7} active />);
    await screen.findByText("No purchases recorded yet.");
    expect(screen.queryByRole("link", { name: "View →" })).toBeNull();
  });

  it("fires onCountLoaded with 0", async () => {
    const onCountLoaded = vi.fn();
    render(<ContactSalesTab contactId={7} active onCountLoaded={onCountLoaded} />);
    await waitFor(() => expect(onCountLoaded).toHaveBeenCalledWith(0));
  });
});

describe("ContactSalesTab — error state", () => {
  it("shows an error message on API failure", async () => {
    mockGetContactSales.mockRejectedValue(new ApiError("server", "Could not load purchases.", 500));
    render(<ContactSalesTab contactId={7} active />);
    expect(await screen.findByText("Could not load purchases.")).toBeTruthy();
  });

  it("shows a fallback message for non-ApiError failures", async () => {
    mockGetContactSales.mockRejectedValue(new Error("Network error"));
    render(<ContactSalesTab contactId={7} active />);
    expect(await screen.findByText("Could not load purchase history.")).toBeTruthy();
  });
});
