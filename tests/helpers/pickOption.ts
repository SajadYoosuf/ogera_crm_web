import { expect } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

/**
 * Picks an option from one of the app's dropdowns the way a person does: opens it by its label with the
 * keyboard (Radix opens on Enter), then clicks the option in the list that appears. `name` is the trigger's
 * accessible name; `option` is the option's text. When the same dropdown appears twice (a phone card and a
 * desktop row), the first one is used.
 */
export async function pickOption(name: string | RegExp, option: string | RegExp) {
  const trigger = screen.getAllByRole("combobox", { name })[0];
  fireEvent.keyDown(trigger, { key: "Enter" });
  const list = await screen.findByRole("listbox");
  const item = within(list).getByRole("option", { name: option });
  fireEvent.pointerUp(item, { pointerType: "mouse", button: 0 });
  fireEvent.click(item);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
}
