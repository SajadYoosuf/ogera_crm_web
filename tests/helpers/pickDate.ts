import { expect } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { formatDateKey, MONTHS } from "@/components/ui/Calendar";

/**
 * Picks a day in a DateField the way a person does: opens the field by its label, steps the calendar to the
 * month and clicks the day. `key` is "YYYY-MM-DD".
 */
export async function pickDate(label: string, key: string) {
  const [year, month] = key.split("-").map(Number);
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${label}: `) }));
  // The calendar opens in its own dialog, on top of any form dialog already open: the last one.
  const dialog = (await screen.findAllByRole("dialog")).at(-1)!;
  await waitFor(() => within(dialog).getByRole("grid"));
  const wanted = year * 12 + (month - 1);
  for (let i = 0; i < 120; i++) {
    const [, monthName, y] = /, (\w+) (\d{4})$/.exec(within(dialog).getByRole("grid").getAttribute("aria-label") ?? "") ?? [];
    const shown = Number(y) * 12 + MONTHS.indexOf(monthName);
    if (shown === wanted) break;
    fireEvent.click(within(dialog).getByRole("button", { name: shown > wanted ? "Previous month" : "Next month" }));
  }
  fireEvent.click(within(dialog).getByRole("gridcell", { name: new RegExp(`^${formatDateKey(key, true)}`) }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: new RegExp(label, "i") })).toBeNull());
}
