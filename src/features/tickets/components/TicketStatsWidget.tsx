"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getTicketStats, type TicketStatsResponse } from "../api/tickets";

function StatTile({ label, value, accent }: { label: string; value: number | undefined; accent?: "red" | "amber" | "blue" }) {
  const tone = accent === "red" ? "bg-danger-50 text-danger-600" : accent === "amber" ? "bg-warning-50 text-warning-600" : accent === "blue" ? "bg-info-50 text-info-600" : "bg-navy-50 text-navy-700";
  return (
    <div className={`flex flex-1 flex-col items-center justify-center rounded-control px-3 py-3.5 text-center ${tone}`}>
      <span className="text-2xl font-semibold tabular-nums leading-none tracking-[-0.02em]">{value ?? "—"}</span>
      <span className="mt-1.5 text-[13px] font-medium text-navy-600">{label}</span>
    </div>
  );
}

export default function TicketStatsWidget() {
  const { token } = useAuth();
  const [stats, setStats] = useState<TicketStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    getTicketStats(token)
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <section className="rounded-card border border-navy-200/80 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold tracking-[-0.006em] text-navy-900">Support tickets</h2>
        <Link
          href="/dashboard/tickets"
          className="rounded-md text-[13px] font-medium text-brand-700 hover:text-brand-800 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
        >
          View all
        </Link>
      </div>

      {loading && !stats ? (
        <div className="flex gap-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[76px] flex-1 animate-pulse rounded-control bg-navy-100" />
          ))}
        </div>
      ) : (
        <div className="flex gap-2.5">
          <StatTile label="Open" value={stats?.open} accent="blue" />
          <StatTile label="In progress" value={stats?.in_progress} accent="amber" />
          <StatTile label="Pending" value={stats?.pending} />
          <StatTile label="Overdue" value={stats?.overdue} accent="red" />
        </div>
      )}
    </section>
  );
}
