import type { DealStatus } from "./types";

/** Colours for the three deal statuses, shared by the web badges, the charts and the PDF. */
export const DEAL_STYLE: Record<DealStatus, { bg: string; text: string; bar: string }> = {
  open: { bg: "#E0ECFF", text: "#1D4FB8", bar: "#3B82F6" },
  won: { bg: "#DCF5E6", text: "#157A44", bar: "#22A862" },
  lost: { bg: "#FDE2E6", text: "#B4233F", bar: "#F43F5E" },
};
