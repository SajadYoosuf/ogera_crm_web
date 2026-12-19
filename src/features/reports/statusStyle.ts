/** One colour set per lead-status slug, shared by the web badges, the bar chart and the PDF. Unknown slugs fall back to grey. */

export type StatusStyle = { bg: string; text: string; bar: string };

const STYLES: Record<string, StatusStyle> = {
  new: { bg: "#E0ECFF", text: "#1D4FB8", bar: "#3B82F6" },
  attempt_to_contact: { bg: "#FEF0CE", text: "#9A5B05", bar: "#F59E0B" },
  contact_in_future: { bg: "#E6E8FF", text: "#4338CA", bar: "#6366F1" },
  contacted: { bg: "#FBF3C4", text: "#8A6A00", bar: "#EAB308" },
  pre_qualified: { bg: "#DCF5E6", text: "#157A44", bar: "#22A862" },
  qualified: { bg: "#DCF5E6", text: "#157A44", bar: "#22A862" },
  not_qualified: { bg: "#EEF0F2", text: "#5F6672", bar: "#9AA0AC" },
  not_contacted: { bg: "#FFE7D4", text: "#B45309", bar: "#FB923C" },
  junk_lead: { bg: "#FDE2E6", text: "#B4233F", bar: "#F43F5E" },
  lost_lead: { bg: "#EEF0F2", text: "#5F6672", bar: "#8A8F9C" },
  lost: { bg: "#EEF0F2", text: "#5F6672", bar: "#8A8F9C" },
  converted: { bg: "#D5F3EE", text: "#0B6B5C", bar: "#0E9F8A" },
};

const FALLBACK: StatusStyle = { bg: "#EEF0F2", text: "#5F6672", bar: "#B6BBC5" };

export const statusStyle = (slug: string): StatusStyle => STYLES[slug] ?? FALLBACK;
