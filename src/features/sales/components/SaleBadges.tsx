/**
 * Shared badges for sales screens: order status, payment status, and source.
 * One tone per meaning, as on every other screen; the labels are the staff-facing words.
 */

import { StatusPill, type StatusTone } from "@/components/ui";
import type { OrderStatus, PaymentStatus, SaleSource } from "../types";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Placed",
  confirmed: "Confirmed",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const ORDER_TONE: Record<OrderStatus, StatusTone> = { placed: "info", confirmed: "warning", delivered: "success", cancelled: "danger" };

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  partial: "Partly paid",
  paid: "Paid",
};
const PAYMENT_TONE: Record<PaymentStatus, StatusTone> = { unpaid: "danger", partial: "warning", paid: "success" };

export const SALE_SOURCE_LABEL: Record<SaleSource, string> = {
  pipeline: "From a deal",
  direct: "Direct",
};
const SOURCE_TONE: Record<SaleSource, StatusTone> = { pipeline: "brand", direct: "neutral" };

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <StatusPill tone={ORDER_TONE[status]}>{ORDER_STATUS_LABEL[status]}</StatusPill>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <StatusPill tone={PAYMENT_TONE[status]}>{PAYMENT_STATUS_LABEL[status]}</StatusPill>;
}

export function SaleSourceBadge({ source }: { source: SaleSource }) {
  return <StatusPill tone={SOURCE_TONE[source]} dot={false}>{SALE_SOURCE_LABEL[source]}</StatusPill>;
}
