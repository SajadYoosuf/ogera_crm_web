// @vitest-environment jsdom
/** "Assign to…" list opened from the ⋮ menu on phones: one tap on a name picks the owner. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssignLeadModal from "@/features/leads/components/AssignLeadModal";
import RowActionMenu from "@/components/RowActionMenu";

afterEach(cleanup);

const people = [{ id: 1, name: "Sajad" }, { id: 2, name: "Fathima" }];

describe("AssignLeadModal", () => {
  it("lists everyone, marks the current owner, and picks with one tap", () => {
    const onPick = vi.fn();
    render(<AssignLeadModal open leadName="Asha" currentId={2} employees={people} onPick={onPick} onClose={() => {}} />);
    expect(screen.getByRole("option", { name: /Fathima/ }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("option", { name: "Sajad" }));
    expect(onPick).toHaveBeenCalledWith(1);
  });

  it("can unassign", () => {
    const onPick = vi.fn();
    render(<AssignLeadModal open leadName="Asha" currentId={1} employees={people} onPick={onPick} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("option", { name: "Unassigned" }));
    expect(onPick).toHaveBeenCalledWith(null);
  });
});

describe("RowActionMenu Assign to…", () => {
  const menu = (onAssign?: () => void) => (
    <RowActionMenu label="Lead actions" deleteQuestion="Delete?" onEdit={() => {}} onActivityLog={() => {}} onAssign={onAssign} />
  );

  it("appears only when an assign handler is given (staff get none)", () => {
    const { unmount } = render(menu());
    fireEvent.click(screen.getByRole("button", { name: "Lead actions" }));
    expect(screen.queryByRole("menuitem", { name: "Assign to…" })).toBeNull();
    unmount();
    render(menu(() => {}));
    fireEvent.click(screen.getByRole("button", { name: "Lead actions" }));
    expect(screen.getByRole("menuitem", { name: "Assign to…" })).toBeTruthy();
  });

  it("calls the handler when chosen", () => {
    const onAssign = vi.fn();
    render(menu(onAssign));
    fireEvent.click(screen.getByRole("button", { name: "Lead actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Assign to…" }));
    expect(onAssign).toHaveBeenCalledTimes(1);
  });
});
