"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getTicketStats, type TicketStatsResponse } from "../api/tickets";

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: number | undefined;
  accent?: "red" | "amber" | "blue" | "green";
}) {
  const colorMap = {
    red:   { bg: "#FEE2E2", text: "#B91C1C" },
    amber: { bg: "#FFF7E6", text: "#B45309" },
    blue:  { bg: "#EEF4FF", text: "#1D5BBF" },
    green: { bg: "#ECFDF5", text: "#047857" },
  };
  const color = accent ? colorMap[accent] : { bg: "#F3F4F6", text: "#3A3E4A" };

  return (
    <div
      style={{ backgroundColor: color.bg }}
      className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-3.5 text-center"
    >
      <span style={{ color: color.text }} className="text-[22px] font-bold tabular-nums leading-none">
        {value ?? "—"}
      </span>
      <span className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-[#6B7080]">{label}</span>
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
    <div className="rounded-2xl border border-[#E7E7EA] bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[14.5px] font-bold text-[#1A1C21]">Support Tickets</h2>
        <Link
          href="/dashboard/tickets"
          className="text-xs font-semibold text-[#0E4D3A] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
        >
          View all →
        </Link>
      </div>

      {loading ? (
        <div className="flex gap-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[72px] flex-1 animate-pulse rounded-xl bg-[#ECECF0]" />
          ))}
        </div>
      ) : (
        <div className="flex gap-2.5">
          <StatTile label="Open" value={stats?.open} accent="blue" />
          <StatTile label="In Progress" value={stats?.in_progress} accent="amber" />
          <StatTile label="Pending" value={stats?.pending} />
          <StatTile label="Overdue" value={stats?.overdue} accent="red" />
        </div>
      )}
    </div>
  );
}
