// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactRowMenu from "@/features/contacts/components/ContactRowMenu";

afterEach(cleanup);

const open = () => fireEvent.click(screen.getByRole("button", { name: "More actions for Anu" }));
const items = () => screen.getAllByRole("menuitem").map((item) => item.textContent);

describe("ContactRowMenu", () => {
  it("lists the same actions as the lead menu, without Convert", () => {
    render(<ContactRowMenu label="Anu" name="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} onFollowup={vi.fn()} onDelete={vi.fn()} />);
    open();
    expect(items()).toEqual(["Edit", "Activity Log", "Follow-up", "Delete"]);
  });

  it("hides Follow-up and Delete when the user may not use them", () => {
    render(<ContactRowMenu label="Anu" name="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} />);
    open();
    expect(items()).toEqual(["Edit", "Activity Log"]);
  });

  it("runs the chosen action", () => {
    const onActivityLog = vi.fn();
    render(<ContactRowMenu label="Anu" name="Anu" onEdit={vi.fn()} onActivityLog={onActivityLog} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Activity Log" }));
    expect(onActivityLog).toHaveBeenCalledOnce();
  });

  it("asks in a centred dialog and deletes only after Delete contact is chosen", async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<ContactRowMenu label="Anu" name="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} onDelete={onDelete} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).not.toHaveBeenCalled();
    // The menu is gone and a real dialog names who is removed.
    expect(screen.queryByRole("menu")).toBeNull();
    const dialog = screen.getByRole("dialog", { name: "Delete this contact?" });
    expect(dialog.textContent).toContain("Anu will be removed from your contacts.");
    // On a phone the dialog is centred, not a bottom sheet: its wrapper centres vertically.
    expect(dialog.parentElement!.className).toContain("items-center");
    expect(dialog.parentElement!.className).not.toContain("items-end");
    fireEvent.click(screen.getByRole("button", { name: "Delete contact" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("Cancel closes the dialog and deletes nothing", () => {
    const onDelete = vi.fn();
    render(<ContactRowMenu label="Anu" name="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} onDelete={onDelete} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("clicks inside the dialog do not reach the row underneath", () => {
    const onRowClick = vi.fn();
    render(<div onClick={onRowClick}><ContactRowMenu label="Anu" name="Anu" onEdit={vi.fn()} onActivityLog={vi.fn()} onDelete={vi.fn()} /></div>);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
