// @vitest-environment jsdom
/** The phone contact row: laid out like a lead row, Call on the row, owner only for heads. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactCard from "@/features/contacts/components/ContactCard";
import { SummaryChip, SummaryChipRow } from "@/components/ui";
import type { Contact } from "@/features/contacts/utils";

afterEach(cleanup);

const contact: Contact = {
  id: 7, kind: "consumer", name: "Asha Menon", phone: "+91 98765 43210", stage: "quoted",
  source: "Meta Ads", branch: "kozhikode", address: "Calicut", assignedTo: "Sajad", createdAt: "2026-12-20T10:00:00Z",
};

const card = (over: Partial<Parameters<typeof ContactCard>[0]> = {}) => (
  <ul>
    <ContactCard contact={contact} canAssign={false} onOpen={() => {}} actionMenu={<span>menu</span>}
      kindPill={<span>Consumer</span>} stagePill={<span>quoted</span>} {...over} />
  </ul>
);

describe("ContactCard", () => {
  it("shows name, phone, place and the pills", () => {
    render(card());
    expect(screen.getByText("Asha Menon")).toBeTruthy();
    expect(screen.getByText("+91 98765 43210")).toBeTruthy();
    expect(screen.getByText(/Calicut/)).toBeTruthy();
    expect(screen.getByText("Consumer")).toBeTruthy();
    expect(screen.getByText("quoted")).toBeTruthy();
  });

  it("has a Call link that dials the number and does not open the contact", () => {
    const onOpen = vi.fn();
    render(card({ onOpen }));
    const call = screen.getByRole("link", { name: "Call Asha Menon" });
    expect(call.getAttribute("href")).toBe("tel:+919876543210");
    fireEvent.click(call);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("opens the contact from the name", () => {
    const onOpen = vi.fn();
    render(card({ onOpen }));
    fireEvent.click(screen.getByRole("button", { name: /Asha Menon/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("shows the owner only to heads", () => {
    const { unmount } = render(card());
    expect(screen.queryByText("Owner")).toBeNull();
    unmount();
    render(card({ canAssign: true }));
    expect(screen.getByText("Sajad")).toBeTruthy();
  });

  it("copes with no name and no phone", () => {
    render(card({ contact: { ...contact, name: "", phone: "", address: undefined, district: undefined } }));
    expect(screen.getByText("Unnamed contact")).toBeTruthy();
    expect(screen.getByText("No phone number")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/Location not added/)).toBeTruthy();
  });
});

describe("SummaryChip", () => {
  it("is a link when given an href, a toggle button when given a click, plain otherwise", () => {
    const onClick = vi.fn();
    render(
      <SummaryChipRow label="Summary">
        <SummaryChip label="In the pipeline" value="5" href="/dashboard/pipeline" ariaLabel="Open the board" />
        <SummaryChip label="Qualified" value="9" active ariaLabel="Show qualified" onClick={onClick} />
        <SummaryChip label="Won" value="3" />
      </SummaryChipRow>,
    );
    expect(screen.getByRole("link", { name: "Open the board" }).getAttribute("href")).toBe("/dashboard/pipeline");
    const toggle = screen.getByRole("button", { name: "Show qualified" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Won")).toBeTruthy();
  });
});
