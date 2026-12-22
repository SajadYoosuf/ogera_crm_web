// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { canConvertLead } from "@/features/leads/api/leads";
import { createdAtClass, leadDisplayName, NEW_LEAD_WARN_HOURS } from "@/features/leads/leadDisplay";
import { useDialog } from "@/features/leads/hooks/useDialog";
import LeadCard from "@/features/leads/components/LeadCard";

// canConvertLead decides whether "Convert" is offered on a row, a card and the modal.
describe("canConvertLead", () => {
  it("offers Convert for an open lead", () => {
    expect(canConvertLead({ status: "new", contact_id: null })).toBe(true);
  });

  it("hides Convert for a converted lead or one linked to a contact", () => {
    expect(canConvertLead({ status: "converted", contact_id: null })).toBe(false);
    expect(canConvertLead({ status: "contacted", contact_id: 7 })).toBe(false);
  });

  it("hides Convert for a lost lead", () => {
    expect(canConvertLead({ status: "lost_lead", contact_id: null })).toBe(false);
  });
});

describe("leadDisplay helpers", () => {
  it("falls back to the lead id when there is no name", () => {
    expect(leadDisplayName({ first_name: null, last_name: null }, 42)).toBe("Lead #42");
    expect(leadDisplayName({ first_name: "Asha", last_name: "Menon" })).toBe("Asha Menon");
  });

  it("colours a new lead that has waited past the warning threshold", () => {
    const old = new Date(Date.now() - (NEW_LEAD_WARN_HOURS + 2) * 3_600_000).toISOString();
    expect(createdAtClass(old, "new")).toContain("text-warning-600");
    expect(createdAtClass(old, "contacted")).toBe("text-navy-500");
  });
});

afterEach(() => cleanup());

function DialogProbe({ onClose, active, busy }: { onClose: () => void; active: boolean; busy?: boolean }) {
  const ref = useDialog<HTMLDivElement>(onClose, { active, busy });
  return <div ref={ref} tabIndex={-1} role="dialog" aria-label="probe"><input aria-label="field" /></div>;
}

describe("useDialog", () => {
  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<DialogProbe onClose={onClose} active />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not close on Escape while busy", () => {
    const onClose = vi.fn();
    render(<DialogProbe onClose={onClose} active busy />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does nothing while inactive", () => {
    const onClose = vi.fn();
    render(<DialogProbe onClose={onClose} active={false} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("moves focus into the dialog when it opens", () => {
    render(<DialogProbe onClose={() => {}} active />);
    expect(document.activeElement).toBe(screen.getByRole("dialog", { name: "probe" }));
  });
});

const baseLead = {
  id: 9, first_name: "Asha", last_name: "Menon", phone: "+919876543210", email: null,
  source_id: 1, source_name: "Website", status: "new", tags: ["meta"],
  whatsapp_sent: false, assigned_to: null, assigned_name: null, created_by: 1,
  created_by_name: "Sajad", branch_id: null, branch_name: "calicut",
  created_at: "2026-11-30T10:00:00", updated_at: "2026-11-30T10:00:00",
};

describe("LeadCard", () => {
  it("opens the lead from its name button", () => {
    const onOpen = vi.fn();
    render(
      <ul>
        <LeadCard
          lead={baseLead} statuses={[{ value: "new", label: "New" }]} canManage={false} employees={[]}
          isStatusUpdating={false} statusJustUpdated={false} isAssigneeUpdating={false}
          onOpen={onOpen} onStatusChange={() => {}} onAssignChange={() => {}}
          actionMenu={<span>menu</span>}
        />
      </ul>,
    );
    // The name button's label starts with the name; the status control also mentions it, so anchor the match.
    const nameButton = screen.getByRole("button", { name: /^Asha Menon/ });
    fireEvent.click(nameButton);
    expect(onOpen).toHaveBeenCalledTimes(1);
    // The "not sent" default is left out: the line only speaks when there is news.
    expect(screen.queryByText(/WhatsApp/)).toBeNull();
  });

  const cardFor = (lead: typeof baseLead & Record<string, unknown>, onOpen = () => {}) => (
    <ul>
      <LeadCard
        lead={lead} statuses={[{ value: "new", label: "New" }]} canManage={false} employees={[]}
        isStatusUpdating={false} statusJustUpdated={false} isAssigneeUpdating={false}
        onOpen={onOpen} onStatusChange={() => {}} onAssignChange={() => {}} actionMenu={<span>menu</span>}
      />
    </ul>
  );

  it("puts a Call button on the row, dialling the cleaned-up number, without opening the lead", () => {
    const onOpen = vi.fn();
    render(cardFor({ ...baseLead, phone: "+91 98765-43210" }, onOpen));
    const call = screen.getByRole("link", { name: "Call Asha Menon" });
    expect(call.getAttribute("href")).toBe("tel:+919876543210");
    fireEvent.click(call);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("has no Call button for a lead without a phone number", () => {
    render(cardFor({ ...baseLead, phone: null as unknown as string }));
    expect(screen.queryByRole("link", { name: /^Call/ })).toBeNull();
    expect(screen.getByText("No phone number")).toBeTruthy();
  });

  it("says WhatsApp sent only when it was sent", () => {
    render(cardFor({ ...baseLead, whatsapp_sent: true }));
    expect(screen.getByText(/WhatsApp sent/)).toBeTruthy();
  });

  it("shows the assignee control only to managers", () => {
    const withManage = (canManage: boolean) => (
      <ul>
        <LeadCard
          lead={baseLead} statuses={[]} canManage={canManage} employees={[{ id: 1, name: "Sajad" }]}
          isStatusUpdating={false} statusJustUpdated={false} isAssigneeUpdating={false}
          onOpen={() => {}} onStatusChange={() => {}} onAssignChange={() => {}} actionMenu={null}
        />
      </ul>
    );
    const { unmount } = render(withManage(false));
    expect(screen.queryByText("Assigned to")).toBeNull();
    unmount();
    render(withManage(true));
    expect(screen.getByText("Assigned to")).toBeTruthy();
  });
});
