"use client";

/**
 * ContactTimeline — history of a contact, newest first, from GET /contacts/{id}/timeline.
 * Pass a new `refreshKey` to reload (the parent bumps it after any change that writes a record log).
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getContactTimeline, type ContactTimelineItem } from "@/features/contacts/api/contacts";
import { formatDateTime } from "@/features/leads/components/FollowupCard";
import { SpinnerRow } from "@/components/Spinner";

export default function ContactTimeline({ contactId, refreshKey }: { contactId: number; refreshKey: number }) {
  const { token } = useAuth();
  const [items, setItems] = useState<ContactTimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getContactTimeline(token, contactId)
      .then((rows) => { if (!cancelled) { setItems(rows); setError(""); } })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load the timeline."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [contactId, token, refreshKey]);

  if (loading) return <SpinnerRow label="Loading timeline…" />;
  if (error) return <p className="text-sm text-red-500">{error}</p>;
  if (items.length === 0) {
    return <p className="rounded-xl border border-dashed border-[#DEE1E5] px-4 py-8 text-center text-sm text-gray-500">No history yet.</p>;
  }

  return (
    <ol className="space-y-4 border-l border-[#E1E4EA] pl-5">
      {items.map((ev) => (
        <li key={ev.id} className="relative">
          <span aria-hidden="true" className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#0E4D3A]" />
          <p className="text-sm font-semibold text-[#1A1C21]">{ev.label}</p>
          {ev.detail && <p className="mt-0.5 text-sm text-[#3A3E4A]">{ev.detail}</p>}
          <p className="mt-0.5 text-xs text-[#8A8F9C]">
            {formatDateTime(ev.created_at)}{ev.actor_name ? ` · ${ev.actor_name}` : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}
