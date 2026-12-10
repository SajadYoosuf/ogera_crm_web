// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SegmentedControl } from "@/components/ui";

function TypeTabs() {
  const [value, setValue] = useState("consumer");
  return (
    <>
      <SegmentedControl label="Contact type" value={value} onValueChange={setValue} options={[{ value: "", label: "All" }, { value: "consumer", label: "Consumer" }]} />
      <output>{value === "" ? "all" : value}</output>
    </>
  );
}

afterEach(cleanup);

describe("SegmentedControl", () => {
  it("selects an option whose value is empty, such as All", () => {
    render(<TypeTabs />);
    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    expect(screen.getByRole("status").textContent).toBe("all");
    expect(screen.getByRole("radio", { name: "All" }).getAttribute("data-state")).toBe("on");
  });

  it("keeps the chosen option when it is clicked again", () => {
    render(<TypeTabs />);
    fireEvent.click(screen.getByRole("radio", { name: "Consumer" }));
    expect(screen.getByRole("status").textContent).toBe("consumer");
  });
});
