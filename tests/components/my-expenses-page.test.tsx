// @vitest-environment jsdom
/**
 * My expenses: a person's claims as a statement, and sending a rejected one again.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MyExpensesView from "@/features/expenses/MyExpensesView";
import { getExpenseSummary, listExpenses, type Expense } from "@/features/expenses/api/expenses";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "tok", user: { id: 7, role: "sales_executive" }, isLoading: false }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/components/NavbarUserSection", () => ({ default: () => null }));
vi.mock("@/features/expenses/api/expenses", () => ({ listExpenses: vi.fn(), getExpenseSummary: vi.fn(), createExpense: vi.fn() }));

const claim = (over: Partial<Expense>): Expense => ({
  id: 1, employee_id: 7, employee_name: "Sam", title: "Petrol to site", category: "petrol", amount: "850.00", bill_photo_url: null,
  status: "pending", rejection_reason: null, reviewed_by: null, reviewed_by_name: null, reviewed_at: null, created_at: "2026-12-10T05:00:00", ...over,
});

beforeEach(() => {
  vi.mocked(getExpenseSummary).mockResolvedValue({
    pending_count: 1, pending_amount: "850.00", pending_people: 1, oldest_pending_at: null,
    approved_month_count: 0, approved_month_amount: "0", rejected_month_count: 1, rejected_month_amount: "420.00",
  });
  vi.mocked(listExpenses).mockResolvedValue({
    items: [claim({}), claim({ id: 2, title: "Team lunch", category: "food", amount: "420.00", status: "rejected", rejection_reason: "Bill is unreadable", created_at: "2026-11-28T05:00:00" })],
    total: 2, pending_count: 1,
  });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("My expenses", () => {
  it("groups claims by month and shows why one was rejected", async () => {
    render(<MyExpensesView />);
    await screen.findByText("Bill is unreadable");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["December 2026", "November 2026"]);
  });

  it("opens the form filled in when a rejected claim is sent again", async () => {
    render(<MyExpensesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Send again" }));
    expect((screen.getByLabelText(/What is this for/) as HTMLInputElement).value).toBe("Team lunch");
    expect((screen.getByLabelText(/Amount/) as HTMLInputElement).value).toBe("420.00");
  });

  it("asks the server for waiting claims from the summary figure", async () => {
    render(<MyExpensesView />);
    fireEvent.click(await screen.findByRole("button", { name: /Waiting for review/ }));
    await waitFor(() => expect(vi.mocked(listExpenses).mock.calls.at(-1)?.[1]).toMatchObject({ status: "pending", skip: 0 }));
  });
});
