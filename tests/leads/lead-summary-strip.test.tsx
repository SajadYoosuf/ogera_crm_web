// @vitest-environment jsdom
/** The Leads summary on a phone: one swipeable row of small chips (the full tiles show from md up). */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/features/leads/api/leads", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/leads/api/leads")>()),
  getLeadSummary: vi.fn().mockResolvedValue({ new: 642, new_stale: 5, qualified: 1695, contacted: 20, converted_month: 1, created_month: 9, unassigned: 29, lost: 3 }),
}));

import { LeadSummaryStrip } from "@/features/leads/components/LeadSummaryStrip";

afterEach(cleanup);

const chips = () => screen.getAllByRole("region", { name: "Leads summary" })[0];

describe("LeadSummaryStrip on a phone", () => {
  it("shows the four figures as chips", async () => {
    render(<LeadSummaryStrip reloadKey={0} status="" onStatusChange={() => {}} showUnassigned />);
    await waitFor(() => expect(chips().textContent).toContain("642"));
    for (const text of ["New, not called", "1,695", "Qualified", "Converted this month", "Unassigned", "29"]) expect(chips().textContent).toContain(text);
  });

  it("choosing a chip filters by that status, and choosing it again clears it", async () => {
    const onStatusChange = vi.fn();
    const { rerender } = render(<LeadSummaryStrip reloadKey={0} status="" onStatusChange={onStatusChange} showUnassigned />);
    await waitFor(() => expect(chips().textContent).toContain("642"));
    fireEvent.click(chips().querySelector('button[aria-label^="Qualified"]')!);
    expect(onStatusChange).toHaveBeenLastCalledWith("qualified");
    rerender(<LeadSummaryStrip reloadKey={0} status="qualified" onStatusChange={onStatusChange} showUnassigned />);
    const active = chips().querySelector('button[aria-label^="Qualified"]')!;
    expect(active.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(active);
    expect(onStatusChange).toHaveBeenLastCalledWith("");
  });

  it("staff, who cannot see unassigned leads, get Lost instead", async () => {
    render(<LeadSummaryStrip reloadKey={0} status="" onStatusChange={() => {}} showUnassigned={false} />);
    await waitFor(() => expect(chips().textContent).toContain("Lost"));
    expect(chips().textContent).not.toContain("Unassigned");
  });
});
