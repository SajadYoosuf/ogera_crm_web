/**
 * Shared rules for the Deals board: which stages end a deal, when a deal counts as stuck, and the board's
 * summary figures. Everything works on the contacts the board already loaded, so no extra request is made.
 */

import type { PipelineContact, PipelineStageItem } from "./api/contacts";
import { todayIso } from "@/lib/shared/format";

export const WON_SLUG = "won";
/** Stages a deal reaches by succeeding: Won itself, and what follows a win for each deal type. */
export const WIN_SLUGS = new Set([WON_SLUG, "repeat_customer", "active_partner", "top_performer", "active_dealer"]);
/** Stages a deal leaves the board through without a sale. They are drawn as narrow side columns. */
export const CLOSED_SLUGS = new Set(["lost", "inactive", "inactive_dealer"]);

/** Days in one stage before a deal reads amber (slow) and red (stuck). */
export const SLOW_DAYS = 7;
export const STUCK_DAYS = 14;

const DAY_MS = 86_400_000;

export const isClosedStage = (slug: string) => CLOSED_SLUGS.has(slug);
export const isWinStage = (slug: string) => WIN_SLUGS.has(slug);
export const isOpenStage = (slug: string) => !WIN_SLUGS.has(slug) && !CLOSED_SLUGS.has(slug);

/** Whole days since an ISO time, never negative. NaN for a missing or bad time. */
export function daysSince(iso: string | null | undefined, now: number): number {
  if (!iso) return Number.NaN;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? Number.NaN : Math.max(0, Math.floor((now - time) / DAY_MS));
}

/** A deal's value in paise: the total of the products attached to it. */
export const dealCents = (contact: PipelineContact) => Math.round(Number(contact.products_total ?? "0") * 100) || 0;

/** Open, in a stage (not "No stage"), and not moved for STUCK_DAYS or more. */
export function isStuck(contact: PipelineContact, now: number): boolean {
  const stage = contact.lead_stage;
  if (!stage || !isOpenStage(stage.stage_slug)) return false;
  return daysSince(stage.changed_at, now) >= STUCK_DAYS;
}

export type DealFocus = "stuck" | "salePending" | null;

export function matchesFocus(contact: PipelineContact, focus: DealFocus, now: number): boolean {
  if (focus === "stuck") return isStuck(contact, now);
  if (focus === "salePending") return contact.sale_pending;
  return true;
}

export type DealSummary = {
  openCount: number;
  openCents: number;
  wonMonthCount: number;
  wonMonthCents: number;
  stuckCount: number;
  stuckCents: number;
  salePendingCount: number;
};

/** One pass over the board. Contacts with no stage yet count as open: they still have to be worked. */
export function summarise(contacts: PipelineContact[], now: number): DealSummary {
  const monthStart = Date.parse(`${todayIso().slice(0, 7)}-01T00:00:00+05:30`);
  const out: DealSummary = { openCount: 0, openCents: 0, wonMonthCount: 0, wonMonthCents: 0, stuckCount: 0, stuckCents: 0, salePendingCount: 0 };
  for (const contact of contacts) {
    const slug = contact.lead_stage?.stage_slug ?? "";
    const cents = dealCents(contact);
    if (contact.sale_pending) out.salePendingCount += 1;
    if (WIN_SLUGS.has(slug)) {
      if (Date.parse(contact.lead_stage!.changed_at) >= monthStart) {
        out.wonMonthCount += 1;
        out.wonMonthCents += cents;
      }
    } else if (!CLOSED_SLUGS.has(slug)) {
      out.openCount += 1;
      out.openCents += cents;
      if (isStuck(contact, now)) {
        out.stuckCount += 1;
        out.stuckCents += cents;
      }
    }
  }
  return out;
}

/** Columns keep the order set in Settings, except the closed stages, which move to the right edge. */
export function boardOrder(stages: PipelineStageItem[]): PipelineStageItem[] {
  return [...stages.filter((stage) => !CLOSED_SLUGS.has(stage.slug)), ...stages.filter((stage) => CLOSED_SLUGS.has(stage.slug))];
}
