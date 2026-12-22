// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import PipelineView from "@/features/contacts/PipelineView";
import { clearPipelineBoardCache } from "@/features/contacts/pipelineBoardCache";
import { listPipelineContacts, listPipelineStages, setContactStage } from "@/features/contacts/api/contacts";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "test-token" }) }));
// The board now uses the shared contact actions, which read the router for the editor.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/contacts/hooks/useContactLookups", () => ({
  useContactLookups: () => ({
    leadSources: [], branches: [], employees: [], canAssign: false, partnerTypes: [], districtNames: [],
    consumerFields: [], partnerFields: [], dealerFields: [],
  }),
}));
vi.mock("@/features/contacts/api/contacts", () => ({
  listPipelineStages: vi.fn(),
  listPipelineContacts: vi.fn(),
  setContactStage: vi.fn(),
}));

const stagesFor = (type: string) => [
  { id: 1, slug: "first", label: `${type} first stage`, order_index: 1, contact_type: type },
  { id: 2, slug: "second", label: `${type} second stage`, order_index: 2, contact_type: type },
];

// jsdom cannot perform a real pointer drag, so the DndContext is wrapped to hand the test its drag-end handler.
let dragEnd: ((event: { active: { id: number }; over: { id: number } | null }) => void) | undefined;
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/core")>();
  return { ...actual, DndContext: (props: { onDragEnd: typeof dragEnd; children: React.ReactNode }) => { dragEnd = props.onDragEnd; return <actual.DndContext {...(props as object)} />; } };
});

describe("PipelineView", () => {
  afterEach(cleanup);

  beforeEach(() => {
    clearPipelineBoardCache();
    vi.mocked(listPipelineStages).mockImplementation(async (_token, type) => stagesFor(type));
    vi.mocked(listPipelineContacts).mockResolvedValue([]);
    vi.mocked(setContactStage).mockClear();
  });

  it("shows the stage columns on every tab when there are no contacts", async () => {
    const user = userEvent.setup();
    render(<PipelineView />);

    expect(await screen.findByRole("heading", { name: "consumer first stage" })).toBeTruthy();
    expect(screen.getAllByText("No contacts")).toHaveLength(2);

    for (const [tab, type] of [["Partner", "partner"], ["Dealer", "dealer"]]) {
      await user.click(screen.getByRole("combobox", { name: "Deal type" }));
      await user.click(await screen.findByRole("option", { name: tab }));
      expect(await screen.findByRole("heading", { name: `${type} first stage` })).toBeTruthy();
      expect(screen.getByRole("heading", { name: `${type} second stage` })).toBeTruthy();
    }
  });

  it("keeps the columns visible when the contacts request fails", async () => {
    vi.mocked(listPipelineContacts).mockRejectedValue(new Error("down"));
    render(<PipelineView />);

    expect((await screen.findByRole("alert")).textContent).toContain("Failed to load contacts");
    expect(screen.getByRole("heading", { name: "consumer first stage" })).toBeTruthy();
  });

  it("moves a dropped card to the stage column it lands on", async () => {
    const card = {
      id: 7, name: "Asha", phone: "9800000000", district: "", assigned_to: null, created_at: "2026-11-01T00:00:00Z",
      lead_stage: { stage_id: 1, stage_slug: "first", stage_name: "first", changed_at: "2026-11-01T00:00:00Z" },
    };
    vi.mocked(listPipelineContacts).mockResolvedValue([card] as never);
    vi.mocked(setContactStage).mockResolvedValue({ stage_slug: "second", contact_id: 7, sale_prompt: false, quotation_prompt: false });
    render(<PipelineView />);

    await screen.findByLabelText(/consumer second stage/);
    act(() => dragEnd?.({ active: { id: 7 }, over: { id: 2 } }));

    await waitFor(() => expect(setContactStage).toHaveBeenCalledWith("test-token", 7, 2, undefined));
  });

  it("does not call the API when a card is dropped on its own stage", async () => {
    const card = {
      id: 7, name: "Asha", phone: "9800000000", district: "", assigned_to: null, created_at: "2026-11-01T00:00:00Z",
      lead_stage: { stage_id: 1, stage_slug: "first", stage_name: "first", changed_at: "2026-11-01T00:00:00Z" },
    };
    vi.mocked(listPipelineContacts).mockResolvedValue([card] as never);
    render(<PipelineView />);

    await screen.findByLabelText(/consumer first stage/);
    act(() => dragEnd?.({ active: { id: 7 }, over: { id: 1 } }));

    expect(setContactStage).not.toHaveBeenCalled();
  });

  it("shows an error and no columns when the stages request fails", async () => {
    vi.mocked(listPipelineStages).mockRejectedValue(new Error("down"));
    render(<PipelineView />);

    expect((await screen.findByRole("alert")).textContent).toContain("Failed to load deals");
    expect(screen.queryByRole("heading", { name: "consumer first stage" })).toBeNull();
  });
});
