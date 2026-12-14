// @vitest-environment jsdom
/**
 * Unit tests for the Employees page: pure utility functions and role-based filtering logic.
 * The page itself is not rendered end-to-end here — that is covered by e2e/employees.spec.ts.
 * These tests focus on the helpers and the memo logic that is easiest to verify in isolation.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ─── mocks ──────────────────────────────────────────────────────────────────
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/lib/api/employees", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/employees")>();
  return {
    ...actual,
    listAllEmployees: vi.fn().mockResolvedValue({ employees: [], total: 0 }),
    logEvent: vi.fn(),
  };
});
vi.mock("@/lib/api/settings", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/settings")>();
  const role = (id: number, slug: string, name: string) => ({ id, slug, name, description: null, is_system: false, is_active: true, employee_count: 0 });
  const items = [
    role(1, "admin", "Admin"), role(2, "manager", "Manager"), role(3, "team_lead", "Team Lead"),
    role(4, "sales_executive", "Sales Executive"), role(5, "tele_caller", "Tele Caller"),
    role(6, "field_executive", "Field Executive"), role(7, "support", "Support"),
  ];
  return { ...actual, listRoles: vi.fn().mockResolvedValue({ items, total: items.length }) };
});
vi.mock("@/context/AuthContext", () => ({
  useAuth: () => {
    const token = sessionStorage.getItem("ogera_access_token");
    const raw = sessionStorage.getItem("ogera_user");
    const user = raw ? JSON.parse(raw) : null;
    return { token, user, setSession: vi.fn(), clearSession: vi.fn() };
  },
}));

import { generatePassword, toIndianLocal } from "@/features/employees/form";

// ─── generatePassword ────────────────────────────────────────────────────────

describe("generatePassword", () => {
  it("produces a 12-character string by default", () => {
    expect(generatePassword()).toHaveLength(12);
  });

  it("always contains at least one uppercase letter, one lowercase letter, and one digit", () => {
    for (let i = 0; i < 20; i++) {
      const pwd = generatePassword();
      expect(pwd).toMatch(/[A-Z]/);
      expect(pwd).toMatch(/[a-z]/);
      expect(pwd).toMatch(/[2-9]/);
    }
  });

  it("never contains look-alike characters (0, O, l, I, 1)", () => {
    for (let i = 0; i < 30; i++) {
      expect(generatePassword()).not.toMatch(/[0O1lI]/);
    }
  });

  it("honours a custom length", () => {
    expect(generatePassword(16)).toHaveLength(16);
  });
});

// ─── toIndianLocal ───────────────────────────────────────────────────────────

describe("toIndianLocal", () => {
  it("returns empty string for null and undefined", () => {
    expect(toIndianLocal(null)).toBe("");
    expect(toIndianLocal(undefined)).toBe("");
  });

  it("strips +91 country code prefix", () => {
    expect(toIndianLocal("+919876543210")).toBe("9876543210");
  });

  it("strips spaces and dashes before normalising", () => {
    expect(toIndianLocal("+91 98765-43210")).toBe("9876543210");
  });

  it("strips 91 when the full string has 12+ digits starting with 91", () => {
    expect(toIndianLocal("919876543210")).toBe("9876543210");
  });

  it("strips a leading trunk 0 from an 11-digit string", () => {
    expect(toIndianLocal("09876543210")).toBe("9876543210");
  });

  it("does NOT strip 91 from a 10-digit string that starts with 91", () => {
    // '9100000000' is a valid number starting with 91, not a country code
    expect(toIndianLocal("9100000000")).toBe("9100000000");
  });

  it("caps output at 10 digits for very long inputs", () => {
    expect(toIndianLocal("12345678901234")).toHaveLength(10);
  });

  it("passes a valid 10-digit number through unchanged", () => {
    expect(toIndianLocal("9876543210")).toBe("9876543210");
  });
});

// ─── role-based filtering (memo logic) ───────────────────────────────────────
// These tests instantiate the page component with a mocked viewer and assert on what is rendered.

import EmployeesPage from "@/app/dashboard/employees/page";
import { listAllEmployees } from "@/lib/api/employees";
import type { Employee } from "@/lib/api/employees";

function mockEmployee(overrides: Partial<Employee>): Employee {
  return {
    id: Math.floor(Math.random() * 9000) + 1000,
    name: "Test Person",
    email: "test@example.com",
    role: "sales_executive",
    is_active: true,
    phone: null,
    deleted_at: null,
    created_at: "2026-01-01T00:00:00",
    updated_at: "2026-01-01T00:00:00",
    ...overrides,
  } as Employee;
}

const SEED: Employee[] = [
  mockEmployee({ id: 1, name: "Ada Admin", email: "ada@ogera.com", role: "admin" }),
  mockEmployee({ id: 2, name: "Maya Manager", email: "maya@ogera.com", role: "manager" }),
  mockEmployee({ id: 3, name: "Sam Sales", email: "sam@ogera.com", role: "sales_executive" }),
];

function setViewer(id: number, role: string) {
  sessionStorage.setItem("ogera_access_token", "tok");
  sessionStorage.setItem("ogera_user", JSON.stringify({ id, name: "Viewer", email: "v@test.com", role }));
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("EmployeesPage — admin viewer", () => {
  beforeEach(() => {
    setViewer(10, "admin");
    vi.mocked(listAllEmployees).mockResolvedValue({ employees: SEED, total: SEED.length });
  });

  it("renders manager-role employees in the list", async () => {
    render(<EmployeesPage />);
    // The component renders each name in multiple DOM nodes (row + detail), so use queryAllByText.
    await waitFor(() => expect(screen.queryAllByText("Maya Manager").length).toBeGreaterThan(0));
    expect(screen.queryAllByText("Maya Manager").length).toBeGreaterThan(0);
  });

  it("does NOT render admin-role employees (admin accounts are hidden from the list)", async () => {
    render(<EmployeesPage />);
    await waitFor(() => expect(screen.queryAllByText("Sam Sales").length).toBeGreaterThan(0));
    expect(screen.queryAllByText("Ada Admin")).toHaveLength(0);
  });
});

describe("EmployeesPage — manager viewer", () => {
  beforeEach(() => {
    setViewer(20, "manager");
    vi.mocked(listAllEmployees).mockResolvedValue({ employees: SEED, total: SEED.length });
  });

  it("does NOT render admin-role employees", async () => {
    render(<EmployeesPage />);
    await waitFor(() => expect(screen.queryAllByText("Sam Sales").length).toBeGreaterThan(0));
    expect(screen.queryAllByText("Ada Admin")).toHaveLength(0);
  });

  it("does NOT render manager-role employees", async () => {
    render(<EmployeesPage />);
    await waitFor(() => expect(screen.queryAllByText("Sam Sales").length).toBeGreaterThan(0));
    expect(screen.queryAllByText("Maya Manager")).toHaveLength(0);
  });

  it("still renders sales_executive employees", async () => {
    render(<EmployeesPage />);
    await waitFor(() => expect(screen.queryAllByText("Sam Sales").length).toBeGreaterThan(0));
    expect(screen.queryAllByText("Sam Sales").length).toBeGreaterThan(0);
  });
});
