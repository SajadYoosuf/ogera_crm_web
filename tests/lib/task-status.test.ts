import { describe, expect, it } from "vitest";
import { normalizeInteraction, normalizeTaskStatus, type Interaction } from "@/lib/api/interactions";

describe("task status spelling", () => {
  it("reads every stored spelling as the one the app uses", () => {
    expect(normalizeTaskStatus("todo")).toBe("todo");
    expect(normalizeTaskStatus("to_do")).toBe("todo");
    expect(normalizeTaskStatus("pending")).toBe("todo");
    expect(normalizeTaskStatus("inprogress")).toBe("inprogress");
    expect(normalizeTaskStatus("in_progress")).toBe("inprogress");
    expect(normalizeTaskStatus("In Progress")).toBe("inprogress");
    expect(normalizeTaskStatus("completed")).toBe("completed");
    expect(normalizeTaskStatus(null)).toBe("todo");
  });

  it("fixes tasks only and leaves logs as they are", () => {
    const task = { id: 1, kind: "task", status: "in_progress" } as unknown as Interaction;
    const log = { id: 2, kind: "log", status: null } as unknown as Interaction;
    expect(normalizeInteraction(task).status).toBe("inprogress");
    expect(normalizeInteraction(log)).toBe(log);
  });
});
