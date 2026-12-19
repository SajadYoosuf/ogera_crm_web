import type { PaymentStatus } from "./types";

/** Colours for the four payment statuses, shared by the web badges, the charts and the PDF. */
export const PAYMENT_STYLE: Record<PaymentStatus, { bg: string; text: string; bar: string }> = {
  paid: { bg: "#DCF5E6", text: "#157A44", bar: "#22A862" },
  partial: { bg: "#FEF0CE", text: "#9A5B05", bar: "#F59E0B" },
  unpaid: { bg: "#FDE2E6", text: "#B4233F", bar: "#F43F5E" },
  refunded: { bg: "#E6E8FF", text: "#4338CA", bar: "#6366F1" },
};
