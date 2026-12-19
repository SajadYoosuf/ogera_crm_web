// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MissingLocationAlert } from "@/features/field-map/MissingLocationAlert";
import type { LiveStaff } from "@/lib/api/staff-locations";

const member: LiveStaff = {
  userId: 7,
  name: "Anu",
  phone: null,
  latitude: null,
  longitude: null,
  recordedAt: null,
  state: "connection_lost",
  colorIndex: 0,
  onDuty: true,
  missingSince: "2026-12-04T08:45:00",
};

describe("MissingLocationAlert", () => {
  afterEach(cleanup);

  it("renders nothing when everyone is sending", () => {
    const { container } = render(<MissingLocationAlert staff={[]} onSelect={vi.fn()} />);
    expect(container.innerHTML).toBe("");
  });

  it("names the staff member and selects them on click", () => {
    const onSelect = vi.fn();
    render(<MissingLocationAlert staff={[member]} onSelect={onSelect} />);
    expect(screen.getByText("Location not received from 1 checked-in staff")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Anu · since/ }));
    expect(onSelect).toHaveBeenCalledWith(7);
  });
});
