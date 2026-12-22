// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLeadsList } from "@/features/leads/hooks/useLeadsList";
import { listLeads } from "@/features/leads/api/leads";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "tok", user: { id: 1 } }) }));
vi.mock("@/features/leads/api/leads", async (orig) => ({
  ...(await orig<typeof import("@/features/leads/api/leads")>()),
  listLeads: vi.fn(),
}));

const KEY = "ogera.leads.list";

describe("useLeadsList remembers where the user left the list", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.mocked(listLeads).mockReset();
    vi.mocked(listLeads).mockResolvedValue({ items: [], total: 0 } as never);
  });
  afterEach(() => cleanup());

  it("starts fresh when nothing was saved", async () => {
    const { result } = renderHook(() => useLeadsList());
    await waitFor(() => expect(listLeads).toHaveBeenCalled());
    expect(result.current.search).toBe("");
    expect(result.current.page).toBe(1);
    expect(vi.mocked(listLeads).mock.calls[0][1]).toMatchObject({ skip: 0, search: undefined });
  });

  it("restores search, filter and page, and asks the server for exactly that", async () => {
    window.sessionStorage.setItem(KEY, JSON.stringify({
      search: "anitha mo", page: 3, scrollTop: 0,
      filters: { status: "qualified", source_id: "", assigned_to: "", created_by: "7", date_from: "", date_to: "" },
    }));
    const { result } = renderHook(() => useLeadsList());
    await waitFor(() => expect(listLeads).toHaveBeenCalled());
    // The first request already carries the saved values (no flash of the unfiltered list).
    expect(vi.mocked(listLeads).mock.calls[0][1]).toMatchObject({ skip: 40, status: "qualified", created_by: 7, search: "anitha mo" });
    expect(result.current.search).toBe("anitha mo");
    // The search box settling does not send the user back to page 1.
    await new Promise((r) => setTimeout(r, 400));
    expect(result.current.page).toBe(3);
  });

  it("sends the Created by filter to the server, and clears it with the other filters", async () => {
    const { result } = renderHook(() => useLeadsList());
    await waitFor(() => expect(listLeads).toHaveBeenCalled());
    act(() => result.current.changeFilter("created_by", "7"));
    await waitFor(() => expect(vi.mocked(listLeads).mock.calls.at(-1)?.[1]).toMatchObject({ created_by: 7 }));
    expect(result.current.hasFilters).toBe(true);
    act(() => result.current.clearFilters());
    await waitFor(() => expect(vi.mocked(listLeads).mock.calls.at(-1)?.[1]?.created_by).toBeUndefined());
  });

  it("saves a change the user makes", async () => {
    const { result } = renderHook(() => useLeadsList());
    await waitFor(() => expect(listLeads).toHaveBeenCalled());
    act(() => result.current.setPage(2));
    await waitFor(() => expect(JSON.parse(window.sessionStorage.getItem(KEY) ?? "{}").page).toBe(2));
  });

  it("ignores broken saved data", async () => {
    window.sessionStorage.setItem(KEY, "{not json");
    const { result } = renderHook(() => useLeadsList());
    await waitFor(() => expect(listLeads).toHaveBeenCalled());
    expect(result.current.page).toBe(1);
  });
});
