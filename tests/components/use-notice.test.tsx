// @vitest-environment jsdom
/** Settings banners also raise a toast, so a save is confirmed even when the banner is scrolled out of sight. */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const success = vi.fn();
const error = vi.fn();
vi.mock("@/components/ui", () => ({ toast: { success: (m: string) => success(m), error: (m: string) => error(m) } }));

import { useNotice } from "@/components/settings/useNotice";

beforeEach(() => { success.mockReset(); error.mockReset(); });

describe("useNotice", () => {
  it("keeps the banner and toasts a success", () => {
    const { result } = renderHook(() => useNotice());
    act(() => result.current[1]({ text: "Changes saved.", tone: "ok" }));
    expect(result.current[0]).toEqual({ text: "Changes saved.", tone: "ok" });
    expect(success).toHaveBeenCalledWith("Changes saved.");
    expect(error).not.toHaveBeenCalled();
  });

  it("toasts an error as an error", () => {
    const { result } = renderHook(() => useNotice());
    act(() => result.current[1]({ text: "Could not save.", tone: "error" }));
    expect(error).toHaveBeenCalledWith("Could not save.");
  });

  it("clearing the banner shows nothing", () => {
    const { result } = renderHook(() => useNotice());
    act(() => result.current[1]({ text: "Saved", tone: "ok" }));
    success.mockReset();
    act(() => result.current[1](null));
    expect(result.current[0]).toBeNull();
    expect(success).not.toHaveBeenCalled();
  });
});
