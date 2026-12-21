// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PeoplePicker, { type Person } from "@/features/whatsapp-broadcast/PeoplePicker";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/features/leads/api/leads", () => ({
  listLeads: vi.fn().mockResolvedValue({ items: [{ id: 5, first_name: "Asha", last_name: "K", phone: "9876500001" }], total: 1 }),
}));
vi.mock("@/features/contacts/api/contacts", () => ({
  listContacts: vi.fn().mockResolvedValue({ items: [{ id: 9, name: "Ravi", phone: "9876500009" }], total: 1 }),
}));

describe("PeoplePicker", () => {
  afterEach(cleanup);

  it("ticks a lead and lets you remove it again", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<PeoplePicker chosen={[]} onChange={onChange} />);
    fireEvent.click(await screen.findByRole("checkbox"));
    const person: Person = { key: "lead-5", kind: "lead", id: 5, name: "Asha K", phone: "9876500001" };
    expect(onChange).toHaveBeenCalledWith([person]);
    rerender(<PeoplePicker chosen={[person]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove Asha K" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("switches to contacts", async () => {
    render(<PeoplePicker chosen={[]} onChange={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: "Contacts" }));
    await waitFor(() => expect(screen.getByText("Ravi")).toBeTruthy());
  });
});
