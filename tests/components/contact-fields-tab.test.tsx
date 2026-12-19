// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContactFieldsTab from "@/components/settings/ContactFieldsTab";
import {
  createContactField,
  listAllContactFields,
  updateContactField,
  type ContactFieldDefinition,
} from "@/features/settings/api/contactFieldsSettings";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "tok" }) }));
vi.mock("@/features/settings/api/contactFieldsSettings", async (orig) => ({
  ...(await orig<typeof import("@/features/settings/api/contactFieldsSettings")>()),
  listAllContactFields: vi.fn(),
  createContactField: vi.fn(),
  updateContactField: vi.fn(),
}));

const consumerTank: ContactFieldDefinition = {
  id: 1,
  entity_type: "consumer",
  field_name: "tank_type",
  field_label: "Tank Type",
  field_type: "dropdown",
  options: ["Plastic", "Steel"],
  is_required: false,
  sort_order: 1,
  is_active: true,
};

beforeEach(() => {
  vi.mocked(listAllContactFields).mockResolvedValue([consumerTank]);
  vi.mocked(createContactField).mockImplementation(async (_t, body) => ({
    id: 99,
    sort_order: 9,
    is_active: true,
    options: body.options ?? null,
    field_label: body.field_label,
    field_name: body.field_name,
    field_type: body.field_type,
    entity_type: body.entity_type,
    is_required: body.is_required ?? false,
  }));
  vi.mocked(updateContactField).mockImplementation(async (_t, id, patch) => ({ ...consumerTank, id, ...patch }) as ContactFieldDefinition);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

async function openConsumerAddForm() {
  // The consumer panel renders first, so its "Add Field" button is the first one.
  fireEvent.click((await screen.findAllByRole("button", { name: "Add Field" }))[0]);
}

// The open add form's own submit button (the panel's opener is replaced while the form is open).
function submitAddForm() {
  const btn = document.querySelector<HTMLButtonElement>('form button[type="submit"]');
  if (!btn) throw new Error("Add form submit button not found");
  fireEvent.click(btn);
}

describe("ContactFieldsTab", () => {
  it("generates the field key from the display label and sends no key input", async () => {
    render(<ContactFieldsTab />);
    await openConsumerAddForm();

    fireEvent.change(screen.getByLabelText("Display label"), { target: { value: "Tank Age (years)" } });
    expect(screen.getByText("tank_age_years")).toBeTruthy();
    expect(screen.queryByLabelText(/Field key/)).toBeNull();

    submitAddForm();
    await waitFor(() => expect(createContactField).toHaveBeenCalledWith("tok", {
      entity_type: "consumer",
      field_label: "Tank Age (years)",
      field_name: "tank_age_years",
      field_type: "text",
      is_required: false,
    }));
  });

  it("makes the key unique when a label clashes with an existing key", async () => {
    render(<ContactFieldsTab />);
    await openConsumerAddForm();
    fireEvent.change(screen.getByLabelText("Display label"), { target: { value: "Tank Type" } });
    expect(screen.getByText("tank_type_2")).toBeTruthy();
  });

  it("requires at least one option for a dropdown and adds options as chips", async () => {
    render(<ContactFieldsTab />);
    await openConsumerAddForm();
    fireEvent.change(screen.getByLabelText("Display label"), { target: { value: "Colour" } });
    fireEvent.click(screen.getByRole("radio", { name: "Dropdown" }));

    submitAddForm();
    expect(await screen.findByText("Add at least one option for the dropdown.")).toBeTruthy();
    expect(createContactField).not.toHaveBeenCalled();

    const optionInput = screen.getByLabelText("Add an option");
    fireEvent.change(optionInput, { target: { value: "Red, Blue" } });
    fireEvent.keyDown(optionInput, { key: "Enter" });
    expect(screen.getByRole("button", { name: "Remove option Red" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove option Blue" })).toBeTruthy();

    submitAddForm();
    await waitFor(() => expect(createContactField).toHaveBeenCalledWith("tok", expect.objectContaining({
      field_name: "colour",
      field_type: "dropdown",
      options: ["Red", "Blue"],
    })));
  });

  it("sends only the changed fields when editing an existing field", async () => {
    render(<ContactFieldsTab />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Tank Type" }));

    const save = screen.getByRole("button", { name: "Save Changes" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.change(screen.getByDisplayValue("Tank Type"), { target: { value: "Tank Material" } });
    fireEvent.click(screen.getByLabelText("Required field"));
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    await waitFor(() => expect(updateContactField).toHaveBeenCalledWith("tok", 1, {
      field_label: "Tank Material",
      is_required: true,
    }));
  });

  it("hides a field with its switch", async () => {
    render(<ContactFieldsTab />);
    fireEvent.click(await screen.findByRole("switch", { name: "Show Tank Type on forms" }));
    await waitFor(() => expect(updateContactField).toHaveBeenCalledWith("tok", 1, { is_active: false }));
  });
});
