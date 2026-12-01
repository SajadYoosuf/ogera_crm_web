// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ConvertLeadModal from "@/features/leads/components/ConvertLeadModal";
import type { useLeadConvert } from "@/features/leads/hooks/useLeadConvert";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/contacts/hooks/useDistrictNames", () => ({ useDistrictNames: () => [] }));

type Converter = ReturnType<typeof useLeadConvert>;

function converterWith(overrides: Partial<Converter>): Converter {
  return {
    isOpen: true,
    step: 1,
    pendingId: 1,
    lead: { first_name: "Asha", last_name: "Rao", phone: "9800000001", address: "Street" },
    form: { contact_type: "consumer", name: "Asha Rao", phone: "9800000001", address: "Street", district: "" },
    updateForm: vi.fn(),
    isConverting: false,
    convertError: "",
    result: null,
    openModal: vi.fn(),
    closeModal: vi.fn(),
    nextStep: vi.fn(),
    prevStep: vi.fn(),
    confirm: vi.fn(),
    ...overrides,
  } as Converter;
}

afterEach(cleanup);

describe("ConvertLeadModal", () => {
  it("keeps the Consumer / Partner contact type choice", () => {
    const updateForm = vi.fn();
    render(<ConvertLeadModal converter={converterWith({ updateForm })} />);

    expect(screen.getByText("Contact type")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Partner" }));
    expect(updateForm).toHaveBeenCalledWith({ contact_type: "partner" });
  });

  it("does not ask for a partner type when Partner is chosen", () => {
    render(<ConvertLeadModal converter={converterWith({
      form: { contact_type: "partner", name: "Asha Rao", phone: "9800000001", address: "Street", district: "" },
    })} />);

    expect(screen.queryByRole("combobox", { name: "Partner type" })).toBeNull();
    expect(screen.queryByText(/Partner type/)).toBeNull();
  });
});
