/**
 * Shared badges for sales screens: order status, payment status, and source.
 * Colours follow the design tokens (danger, brand green); the labels are the staff-facing words.
 */

import type { OrderStatus, PaymentStatus, SaleSource } from "../types";

const BASE = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Placed",
  confirmed: "Confirmed",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_CLASS: Record<OrderStatus, string> = {
  placed: "bg-sky-50 text-sky-700",
  confirmed: "bg-indigo-50 text-indigo-700",
  delivered: "bg-[#E6F4EC] text-[#0E4D3A]",
  cancelled: "bg-[#FDECEC] text-[#B42323]",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  partial: "Partly paid",
  paid: "Paid",
};

export const PAYMENT_STATUS_CLASS: Record<PaymentStatus, string> = {
  unpaid: "bg-[#FDECEC] text-[#B42323]",
  partial: "bg-amber-50 text-amber-700",
  paid: "bg-[#E6F4EC] text-[#0E4D3A]",
};

export const SALE_SOURCE_LABEL: Record<SaleSource, string> = {
  pipeline: "From pipeline",
  direct: "Direct",
};

export const SALE_SOURCE_CLASS: Record<SaleSource, string> = {
  pipeline: "bg-violet-50 text-violet-700",
  direct: "bg-slate-100 text-slate-600",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`${BASE} ${ORDER_STATUS_CLASS[status]}`}>{ORDER_STATUS_LABEL[status]}</span>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <span className={`${BASE} ${PAYMENT_STATUS_CLASS[status]}`}>{PAYMENT_STATUS_LABEL[status]}</span>;
}

export function SaleSourceBadge({ source }: { source: SaleSource }) {
  return <span className={`${BASE} ${SALE_SOURCE_CLASS[source]}`}>{SALE_SOURCE_LABEL[source]}</span>;
}
