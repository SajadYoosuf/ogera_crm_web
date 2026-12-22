// @vitest-environment jsdom
/** Deals on a phone: Call and Move on the card, a stage list instead of dragging, and Stuck / Sale pending chips. */
import { DndContext } from "@dnd-kit/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PipelineCard from "@/features/contacts/components/PipelineCard";
import MoveStageModal from "@/features/contacts/components/MoveStageModal";
import { DealSummaryStrip } from "@/features/contacts/components/DealSummaryStrip";
import type { PipelineContact, PipelineStageItem } from "@/features/contacts/api/contacts";

afterEach(cleanup);

const deal: PipelineContact = {
  id: 9, name: "Asha Menon", phone: "+91 98765 43210", district: "Kozhikode", assigned_to: { id: 1, name: "Sajad" },
  lead_stage: { stage_id: 2, stage_slug: "quoted", stage_name: "Quoted", changed_at: "2026-12-20T10:00:00Z" },
  products_count: 2, products_total: "1000", sale_pending: false, created_at: "2026-12-01T10:00:00Z",
};
const stages: PipelineStageItem[] = [
  { id: 1, slug: "new_lead", label: "New Lead", order_index: 1, contact_type: "consumer" },
  { id: 2, slug: "quoted", label: "Quoted", order_index: 2, contact_type: "consumer" },
  { id: 3, slug: "lost", label: "Lost", order_index: 3, contact_type: "consumer" },
];

const card = (props: Partial<Parameters<typeof PipelineCard>[0]> = {}) => (
  <DndContext><PipelineCard contact={deal} now={Date.parse("2026-12-22T10:00:00Z")} showAge {...props} /></DndContext>
);

describe("PipelineCard phone buttons", () => {
  it("has a Call link that dials the number", () => {
    render(card({ onMove: () => {} }));
    expect(screen.getByRole("link", { name: "Call Asha Menon" }).getAttribute("href")).toBe("tel:+919876543210");
  });

  it("Move opens the stage list for this card and does not open the contact", () => {
    const onMove = vi.fn();
    const onOpen = vi.fn();
    render(card({ onMove, onOpen }));
    fireEvent.click(screen.getByRole("button", { name: "Move Asha Menon to another stage" }));
    expect(onMove).toHaveBeenCalledWith(deal);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("Call does not open the contact", () => {
    const onOpen = vi.fn();
    render(card({ onOpen, onMove: () => {} }));
    fireEvent.click(screen.getByRole("link", { name: "Call Asha Menon" }));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("has no Move button where a card cannot change stage", () => {
    render(card());
    expect(screen.queryByRole("button", { name: /Move Asha/ })).toBeNull();
  });
});

describe("MoveStageModal", () => {
  it("lists the stages and marks where the deal is now", () => {
    render(<MoveStageModal contact={deal} stages={stages} onPick={() => {}} onClose={() => {}} />);
    expect(screen.getAllByRole("option")).toHaveLength(3);
    expect(screen.getByRole("option", { name: /Quoted/ }).getAttribute("aria-selected")).toBe("true");
  });

  it("one tap on another stage moves the deal", () => {
    const onPick = vi.fn();
    render(<MoveStageModal contact={deal} stages={stages} onPick={onPick} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("option", { name: "New Lead" }));
    expect(onPick).toHaveBeenCalledWith(deal, stages[0]);
  });

  it("tapping the stage it is already in just closes", () => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    render(<MoveStageModal contact={deal} stages={stages} onPick={onPick} onClose={onClose} />);
    fireEvent.click(screen.getByRole("option", { name: /Quoted/ }));
    expect(onPick).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("is closed when there is no card", () => {
    render(<MoveStageModal contact={null} stages={stages} onPick={() => {}} onClose={() => {}} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("DealSummaryStrip chips", () => {
  const summary = { openCents: 500000, openCount: 4, wonMonthCents: 100000, wonMonthCount: 1, stuckCount: 3, stuckCents: 90000, salePendingCount: 2 };

  it("Stuck and Sale pending chips filter the board and toggle off again", () => {
    const onFocusChange = vi.fn();
    const { rerender } = render(<DealSummaryStrip summary={summary} focus={null} onFocusChange={onFocusChange} />);
    // The phone chips and the wide tiles are both in the page (CSS hides one), so take the first match.
    fireEvent.click(screen.getAllByRole("button", { name: /Stuck 14 days or more: 3\. Show only stuck deals/ })[0]);
    expect(onFocusChange).toHaveBeenCalledWith("stuck");
    rerender(<DealSummaryStrip summary={summary} focus="salePending" onFocusChange={onFocusChange} />);
    fireEvent.click(screen.getAllByRole("button", { name: /Won, sale not created: 2\. Show all deals/ })[0]);
    expect(onFocusChange).toHaveBeenLastCalledWith(null);
  });
});
