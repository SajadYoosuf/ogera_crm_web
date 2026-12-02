"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { SpinnerRow } from "@/components/Spinner";
import { getContactSales, type ContactSalesResponse } from "@/features/contacts/api/contacts";
import { OrderStatusBadge, PaymentStatusBadge } from "@/features/sales/components/SaleBadges";
import { formatDateTimeIst } from "@/features/sales/detail";
import { formatRupees } from "@/lib/shared/format";
import { ApiError } from "@/lib/api/auth";

type Props = {
  contactId: number;
  active: boolean;
  onCountLoaded?: (count: number) => void;
};

export default function ContactSalesTab({ contactId, active, onCountLoaded }: Props) {
  const { token } = useAuth();
  const [data, setData] = useState<ContactSalesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const loaded = useRef(false);

  useEffect(() => {
    if (!active || loaded.current || !token) return;
    loaded.current = true;
    setLoading(true);
    getContactSales(token, contactId)
      .then((res) => {
        setData(res);
        onCountLoaded?.(res.summary.total_count);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Could not load purchase history.");
      })
      .finally(() => setLoading(false));
  }, [active, contactId, token, onCountLoaded]);

  if (loading) return <SpinnerRow label="Loading purchases…" />;
  if (error) return <p className="text-sm text-red-500">{error}</p>;
  if (!data) return null;

  const { summary, items } = data;
  const hasBalance = parseFloat(summary.outstanding_balance) > 0;

  return (
    <div className="space-y-4">
      {/* Summary chips */}
      <div className="flex flex-wrap gap-2">
        <SummaryChip label={`${summary.total_count} sale${summary.total_count !== 1 ? "s" : ""}`} />
        <SummaryChip label={`${formatRupees(summary.lifetime_value)} total`} />
        <SummaryChip
          label={hasBalance ? `${formatRupees(summary.outstanding_balance)} outstanding` : "₹0 · All paid"}
          highlight={hasBalance ? "amber" : "green"}
        />
      </div>

      {/* Empty state */}
      {items.length === 0 && (
        <p className="rounded-xl border border-dashed border-[#DEE1E5] px-4 py-8 text-center text-sm text-gray-500">
          No purchases recorded yet.
        </p>
      )}

      {/* Sale cards */}
      {items.length > 0 && (
        <ul className="space-y-3">
          {items.map((sale) => {
            const balanceDue = parseFloat(sale.balance_due) > 0;
            return (
              <li key={sale.id} className="rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#1A1C21]">{sale.sale_no}</span>
                      <span className="text-xs text-[#8A8F9C]">{formatDateTimeIst(sale.sold_at)}</span>
                    </div>
                    <p className="line-clamp-2 text-sm text-[#6B7080]">{sale.items_summary}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <OrderStatusBadge status={sale.order_status} />
                      <PaymentStatusBadge status={sale.payment_status} />
                      {balanceDue && (
                        <span className="text-xs font-semibold text-amber-600">
                          {formatRupees(sale.balance_due)} due
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="text-sm font-bold text-[#1A1C21]">{formatRupees(sale.total_amount)}</span>
                    <Link
                      href={`/dashboard/sales/${sale.id}`}
                      className="text-xs font-semibold text-[#0E4D3A] hover:underline"
                    >
                      View →
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SummaryChip({ label, highlight }: { label: string; highlight?: "amber" | "green" }) {
  const cls =
    highlight === "amber"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : highlight === "green"
        ? "bg-[#E6F4EC] text-[#0E4D3A] border-[#B8DFC9]"
        : "bg-[#F3F3F5] text-[#3A3E4A] border-[#DEE1E5]";
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}
