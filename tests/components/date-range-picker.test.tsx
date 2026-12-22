// @vitest-environment jsdom
/** Picking a range: the person is told each step, sees the whole range, and nothing is applied until Apply. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DateRangePicker from "@/components/DateRangePicker";

beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});
afterEach(cleanup);

function open(onChange = vi.fn()) {
  render(<DateRangePicker label="Created" from="" to="" onChange={onChange} bare emptyLabel="All time" />);
  fireEvent.click(screen.getByRole("button", { name: /Created: All time/ }));
  return onChange;
}
const day = (n: number) => screen.getAllByRole("gridcell", { name: String(n) })[0];

describe("DateRangePicker", () => {
  it("tells the person what to do at each step", () => {
    open();
    expect(screen.getByRole("status").textContent).toMatch(/Step 1 of 2/);
    fireEvent.click(day(1));
    expect(screen.getByRole("status").textContent).toMatch(/Step 2 of 2.*start is 1 /);
  });

  it("does not apply when the end date is tapped: it shows the range and waits for Apply", () => {
    const onChange = open();
    fireEvent.click(day(1));
    fireEvent.click(day(3));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toMatch(/3 days.*Apply/);
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const [from, to] = onChange.mock.calls[0];
    expect(from < to).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Apply is off until both dates are chosen", () => {
    open();
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(day(1));
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("Cancel applies nothing", () => {
    const onChange = open();
    fireEvent.click(day(1));
    fireEvent.click(day(3));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a quick range still applies in one tap", () => {
    const onChange = open();
    fireEvent.click(screen.getByRole("button", { name: "Last 7 days" }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("tapping a third date starts a new range", () => {
    const onChange = open();
    fireEvent.click(day(1));
    fireEvent.click(day(3));
    fireEvent.click(day(5));
    expect(screen.getByRole("status").textContent).toMatch(/Step 2 of 2/);
    expect(onChange).not.toHaveBeenCalled();
  });
});
