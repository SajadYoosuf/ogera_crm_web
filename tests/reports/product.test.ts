import { describe, expect, it } from "vitest";
import { parseProductState, serializeProductState } from "@/features/reports/product/query";
import { rate, variantText } from "@/features/reports/product/format";

describe("product report", () => {
  it("orders a reversed range, drops a bad employee and round-trips", () => {
    const state = parseProductState(new URLSearchParams("from=2026-12-09&to=2026-12-01&employee=7"));
    expect(state).toEqual({ from: "2026-12-01", to: "2026-12-09", employee: 7 });
    expect(parseProductState(serializeProductState(state))).toEqual(state);
    expect(parseProductState(new URLSearchParams("employee=x"), "2026-12-09").employee).toBeUndefined();
  });

  it("formats rates and variant text", () => {
    expect(rate(33.3)).toBe("33.3%");
    expect(rate(null)).toBe("—");
    expect(variantText([])).toBe("");
    expect(variantText([{ label: "Material", value: "Steel" }, { label: "Size", value: "1000L" }])).toBe("Material: Steel · Size: 1000L");
  });
});
