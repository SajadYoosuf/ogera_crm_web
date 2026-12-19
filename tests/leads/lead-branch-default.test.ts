import { describe, expect, it } from "vitest";
import { ownBranchId } from "@/features/leads/hooks/useLeadEditor";

const BRANCHES = [
  { id: 1, code: "calicut" },
  { id: 2, code: "malappuram" },
];

// A new lead starts on the signed-in employee's own branch. The session carries the branch as a code.
describe("ownBranchId", () => {
  it("matches the employee's branch code to the branch list", () => {
    expect(ownBranchId({ branch: "malappuram" }, BRANCHES)).toBe(2);
  });

  it("uses a numeric branch_id when the session has one", () => {
    expect(ownBranchId({ branch_id: 1, branch: "malappuram" }, BRANCHES)).toBe(1);
  });

  it("returns null when the employee has no branch", () => {
    expect(ownBranchId({ branch: null }, BRANCHES)).toBeNull();
    expect(ownBranchId({}, BRANCHES)).toBeNull();
    expect(ownBranchId(null, BRANCHES)).toBeNull();
  });

  it("returns null when the employee's branch code is not in the list", () => {
    expect(ownBranchId({ branch: "kochi" }, BRANCHES)).toBeNull();
  });
});
