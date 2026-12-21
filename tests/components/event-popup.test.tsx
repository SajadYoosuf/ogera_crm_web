// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EventPopup from "@/features/field-map/EventPopup";
import { getLead } from "@/features/leads/api/leads";
import { getContact } from "@/features/contacts/api/contacts";
import { reverseGeocode } from "@/features/field-map/geocode";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "tok" }) }));
vi.mock("@/features/leads/api/leads", () => ({ getLead: vi.fn() }));
vi.mock("@/features/contacts/api/contacts", () => ({ getContact: vi.fn() }));
vi.mock("@/features/field-map/geocode", async (orig) => ({ ...(await orig<typeof import("@/features/field-map/geocode")>()), reverseGeocode: vi.fn() }));

const event = { type: "lead_added" as const, timestamp: "2026-12-21T06:50:00Z", label: "Noushad", lat: 11.2588, lng: 75.7804, entity_id: 42, entity_type: "lead" as const };

describe("EventPopup", () => {
  beforeEach(() => { vi.mocked(reverseGeocode).mockReset(); vi.mocked(getLead).mockReset(); vi.mocked(getContact).mockReset(); });
  afterEach(() => cleanup());

  it("shows where the phone was, and the address saved on the lead", async () => {
    vi.mocked(reverseGeocode).mockResolvedValue("Palakkad Road, Perinthalmanna");
    vi.mocked(getLead).mockResolvedValue({ address: "Kolakkada Colony, Malappuram" } as never);
    render(<EventPopup event={event} />);
    expect(screen.getByText("Finding address…")).toBeTruthy();
    expect(await screen.findByText("Palakkad Road, Perinthalmanna")).toBeTruthy();
    expect(await screen.findByText("Kolakkada Colony, Malappuram")).toBeTruthy();
    expect(reverseGeocode).toHaveBeenCalledWith(11.2588, 75.7804);
    expect(getLead).toHaveBeenCalledWith("tok", 42);
  });

  it("links to the lead and to directions to the exact point", async () => {
    vi.mocked(reverseGeocode).mockResolvedValue("Somewhere");
    vi.mocked(getLead).mockResolvedValue({ address: null } as never);
    render(<EventPopup event={event} />);
    expect(screen.getByRole("link", { name: "Open lead" }).getAttribute("href")).toBe("/dashboard/leads/42");
    const directions = screen.getByRole("link", { name: "Directions" });
    expect(directions.getAttribute("href")).toContain("destination=11.2588,75.7804");
    expect(directions.getAttribute("rel")).toContain("noopener");
  });

  it("says so when the address cannot be found, and hides the saved address when there is none", async () => {
    vi.mocked(reverseGeocode).mockResolvedValue(null);
    vi.mocked(getLead).mockRejectedValue(new Error("403"));
    render(<EventPopup event={event} />);
    expect(await screen.findByText("Address unavailable")).toBeTruthy();
    await waitFor(() => expect(getLead).toHaveBeenCalled());
    expect(screen.queryByText(/Address on the lead/)).toBeNull();
  });

  it("uses the contact record for a contact", async () => {
    vi.mocked(reverseGeocode).mockResolvedValue("Road");
    vi.mocked(getContact).mockResolvedValue({ address: "12 Main St", district: "Kozhikode" } as never);
    render(<EventPopup event={{ ...event, type: "contact_added", entity_type: "contact", entity_id: 7 }} />);
    expect(await screen.findByText("12 Main St, Kozhikode")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open contact" }).getAttribute("href")).toBe("/dashboard/contacts/7");
  });
});
