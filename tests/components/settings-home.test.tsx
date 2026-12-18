// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SettingsView from "@/components/settings/SettingsView";

const auth = vi.hoisted(() => ({ role: "admin" }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t", user: { id: 1, name: "Ada Admin", email: "ada@example.com", role: auth.role } }) }));
vi.mock("@/components/NavbarUserSection", () => ({ default: () => null }));

afterEach(cleanup);

describe("Settings home", () => {
  it("links each section to its own page and narrows the list by search", () => {
    auth.role = "admin";
    render(<SettingsView />);
    expect(screen.getByRole("link", { name: /Lead Statuses/ }).getAttribute("href")).toBe("/dashboard/settings/lead-statuses");
    fireEvent.change(screen.getByLabelText("Search settings"), { target: { value: "branch" } });
    expect(screen.getByRole("link", { name: /Branches/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Lead Statuses/ })).toBeNull();
  });

  it("hides admin and manager sections from other staff", () => {
    auth.role = "sales_executive";
    render(<SettingsView />);
    expect(screen.getByRole("link", { name: /General/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Roles & Access/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Branches/ })).toBeNull();
  });
});
