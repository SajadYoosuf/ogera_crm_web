// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContactDetailModal from "@/features/contacts/components/ContactDetailModal";
import { getContactSales, type ContactSalesResponse } from "@/features/contacts/api/contacts";
import type { Contact } from "@/features/contacts/utils";

// ── Stubs for heavy dependencies ─────────────────────────────────────────────

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: "test-token", user: { id: 3, name: "Anu", role: "sales_executive" } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

vi.mock("@/features/contacts/components/ContactPipelineBar", () => ({ default: () => <div data-testid="pipeline-bar" /> }));
vi.mock("@/features/contacts/components/ContactTimeline", () => ({ default: () => <div data-testid="timeline" /> }));
vi.mock("@/features/contacts/components/ContactProductsSection", () => ({ default: () => <div data-testid="products" /> }));
vi.mock("@/features/leads/hooks/useDialog", () => ({ useDialog: () => ({ current: null }) }));
vi.mock("@/features/settings/hooks/useFollowupSettings", () => ({ useFollowupSettings: () => ({ settings: { allow_staff_create_followup: false } }) }));
vi.mock("@/features/leads/components/WhatsAppButton", () => ({ default: () => null }));
vi.mock("@/lib/shared/roles", () => ({ isLeadHead: () => false }));

vi.mock("@/features/contacts/api/contactInteractions", () => ({
  listContactInteractions: vi.fn().mockResolvedValue([]),
  deleteContactInteraction: vi.fn(),
}));

vi.mock("@/features/contacts/api/contacts", async (orig) => ({
  ...(await orig<typeof import("@/features/contacts/api/contacts")>()),
  getContactSales: vi.fn(),
}));

const mockGetContactSales = vi.mocked(getContactSales);

// ── Test fixtures ─────────────────────────────────────────────────────────────

function makeContact(overrides: Partial<Contact> = {}): Contact {
  return {
    id: 7, kind: "consumer", name: "Asha", phone: "+919000000007",
    district: "Malappuram", address: null, branch: "Malappuram",
    source: null, stage: null, assignedTo: null, createdBy: null,
    createdByBranch: null, createdAt: "2026-10-01T09:00:00",
    partnerType: null, leadId: null, salePending: false,
    productsCount: 0, productsTotal: "0.00",
    ...overrides,
  };
}

function makeSalesResponse(overrides: Partial<ContactSalesResponse> = {}): ContactSalesResponse {
  return {
    summary: { total_count: 1, lifetime_value: "2000.00", outstanding_balance: "0.00" },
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
    ],
    ...overrides,
  };
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("ContactDetailModal — Purchases tab button", () => {
  it("renders the Purchases tab button", () => {
    mockGetContactSales.mockReturnValue(new Promise(() => {}));
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByRole("tab", { name: "Purchases" })).toBeTruthy();
  });

  it("does not fetch sales on modal open (before tab is clicked)", () => {
    mockGetContactSales.mockReturnValue(new Promise(() => {}));
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(mockGetContactSales).not.toHaveBeenCalled();
  });

  it("fetches sales only after the Purchases tab is clicked", async () => {
    mockGetContactSales.mockResolvedValue(makeSalesResponse());
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);

    expect(mockGetContactSales).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("tab", { name: "Purchases" }));
    await waitFor(() => expect(mockGetContactSales).toHaveBeenCalledOnce());
  });
});

describe("ContactDetailModal — Purchases tab content", () => {
  beforeEach(() => {
    mockGetContactSales.mockResolvedValue(makeSalesResponse());
  });

  it("renders sale cards after clicking the tab", async () => {
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Purchases" }));
    expect(await screen.findByText("S-001")).toBeTruthy();
  });

  it("updates tab label to Purchases · N after data loads", async () => {
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Purchases" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Purchases · 1" })).toBeTruthy());
  });

  // Note: ContactSalesTab unmounts on tab switch (conditional rendering), so it fetches again
  // on remount. The no-re-fetch-within-same-mount guarantee is tested in contact-sales-tab.test.tsx.
  it("hides sales content when switching to another tab", async () => {
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);

    fireEvent.click(screen.getByRole("tab", { name: "Purchases" }));
    await screen.findByText("S-001");

    fireEvent.click(screen.getByRole("tab", { name: "Details & Timeline" }));
    expect(screen.queryByText("S-001")).toBeNull();
  });
});

describe("ContactDetailModal — Purchases tab empty state", () => {
  it("shows empty state when the contact has no sales", async () => {
    mockGetContactSales.mockResolvedValue(
      makeSalesResponse({ summary: { total_count: 0, lifetime_value: "0.00", outstanding_balance: "0.00" }, items: [] }),
    );
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Purchases" }));
    expect(await screen.findByText("No purchases recorded yet.")).toBeTruthy();
  });

  it("sets tab label to Purchases · 0", async () => {
    mockGetContactSales.mockResolvedValue(
      makeSalesResponse({ summary: { total_count: 0, lifetime_value: "0.00", outstanding_balance: "0.00" }, items: [] }),
    );
    render(<ContactDetailModal contact={makeContact()} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Purchases" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Purchases · 0" })).toBeTruthy());
  });
});
