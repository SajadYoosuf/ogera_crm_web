// @vitest-environment jsdom
/** The shared confirmation: centred on every screen, Cancel focused first, locked while it runs. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ui";

afterEach(cleanup);

const dialog = (over: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) => (
  <ConfirmDialog open title="Delete this lead?" description="Asha will be removed from your lists." confirmLabel="Delete lead" onConfirm={() => {}} onClose={() => {}} {...over} />
);

describe("ConfirmDialog", () => {
  it("is centred, not a bottom sheet, and names the action", () => {
    render(dialog());
    const box = screen.getByRole("dialog", { name: "Delete this lead?" });
    expect(box.parentElement!.className).toContain("items-center");
    expect(box.parentElement!.className).not.toContain("items-end");
    expect(box.textContent).toContain("Asha will be removed from your lists.");
    expect(screen.getByRole("button", { name: "Delete lead" })).toBeTruthy();
  });

  it("focuses the safe choice first", () => {
    render(dialog());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
  });

  it("confirm runs the action; Cancel only closes", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(dialog({ onConfirm, onClose }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete lead" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("locks while busy: Escape and Cancel do nothing", () => {
    const onClose = vi.fn();
    render(dialog({ busy: true, onClose }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
