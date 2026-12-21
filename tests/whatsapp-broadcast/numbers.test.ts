import { describe, expect, it } from "vitest";
import { parseNumbers } from "@/features/whatsapp-broadcast/numbers";

describe("parseNumbers", () => {
  it("reads one number per line, with spaces and +91", () => {
    const r = parseNumbers("98765 43210\n+91 91234 56789\n");
    expect(r.rows.map((x) => x.phone)).toEqual(["9876543210", "919123456789"]);
  });

  it("finds the name next to the number", () => {
    const r = parseNumbers("Asha Nair, 98765 43210\n9123456789;Ravi");
    expect(r.rows).toEqual([{ phone: "9876543210", name: "Asha Nair" }, { phone: "9123456789", name: "Ravi" }]);
  });

  it("uses the header to find the columns", () => {
    const r = parseNumbers('Name,Email,Mobile Number\n"Nair, Asha",a@x.com,98765 43210');
    expect(r.rows).toEqual([{ phone: "9876543210", name: "Nair, Asha" }]);
  });

  it("skips short numbers and counts repeats once", () => {
    const r = parseNumbers("12345\n98765 43210\n+91 98765 43210\n\nabc");
    expect(r.rows).toHaveLength(1);
    expect(r.skipped).toBe(2);
    expect(r.duplicates).toBe(1);
  });

  it("returns nothing for empty text", () => {
    expect(parseNumbers("  \n ")).toEqual({ rows: [], skipped: 0, duplicates: 0 });
  });
});
