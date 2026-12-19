// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactRowMenu from "@/features/contacts/components/ContactRowMenu";

afterEach(cleanup);

const open = () => fireEvent.click(screen.getByRole("button", { name: "More actions for Anu" }));
const items = () => screen.getAllByRole("menuitem").map((item) => item.textContent);

describe("ContactRowMenu", () => {
  it("lists the same actions as the lead menu, without Convert", () => {
    render(<ContactRowMenu label="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} onFollowup={vi.fn()} onDelete={vi.fn()} />);
    open();
    expect(items()).toEqual(["Edit", "Activity Log", "Follow-up", "Delete"]);
  });

  it("hides Follow-up and Delete when the user may not use them", () => {
    render(<ContactRowMenu label="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} />);
    open();
    expect(items()).toEqual(["Edit", "Activity Log"]);
  });

  it("runs the chosen action", () => {
    const onActivityLog = vi.fn();
    render(<ContactRowMenu label="Anu" onEdit={vi.fn()} onActivityLog={onActivityLog} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Activity Log" }));
    expect(onActivityLog).toHaveBeenCalledOnce();
  });

  it("deletes only after the inline confirmation", () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<ContactRowMenu label="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} onDelete={onDelete} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect(onDelete).toHaveBeenCalledOnce();
  });
});
