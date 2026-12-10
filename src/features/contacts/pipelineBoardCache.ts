import type { PipelineContact, PipelineStageItem } from "./api/contacts";

/**
 * The last Deals board seen for each tab and filter set, kept for this browser tab's lifetime. Coming back to
 * Deals shows it at once and refreshes it quietly, instead of a blank board while thousands of contacts load again.
 */
export const boardCache = new Map<string, { stages: PipelineStageItem[]; contacts: PipelineContact[] }>();

/** Called on sign-out, and by tests. */
export function clearPipelineBoardCache(): void {
  boardCache.clear();
}
