"use client";

/**
 * ContactPicker — search the contacts the signed-in person can see and choose one.
 * Used on the global "New quote" page, where no contact is set yet.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listContacts, type ApiContact } from "@/features/contacts/api/contacts";
import { SpinnerRow } from "@/components/Spinner";

type Props = {
  onPick: (contact: ApiContact) => void;
};

const FIELD =
  "h-10 w-full rounded-lg border border-[#E5E7EA] bg-white px-3 text-sm text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15";

export function ContactPicker({ onPick }: Props) {
  const { token } = useAuth();
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<ApiContact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      listContacts(token, { search: term.trim() || undefined, limit: 10 })
        .then((r) => { if (!cancelled) setResults(r.items); })
        .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not search contacts."); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [token, term]);

  return (
    <div className="space-y-3">
      <input
        type="search"
        className={FIELD}
        placeholder="Search by name or phone…"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        autoFocus
        aria-label="Search contacts"
      />

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading && <SpinnerRow label="Searching…" />}

      {!loading && !error && results.length === 0 && (
        <p className="rounded-xl border border-dashed border-[#DEE1E5] px-4 py-8 text-center text-sm text-[#6B7080]">
          No contacts match. Try another name or phone number.
        </p>
      )}

      {results.length > 0 && (
        <ul className="divide-y divide-[#F0F0F4] overflow-hidden rounded-xl border border-[#E5E7EA] bg-white">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onPick(c)}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-[#F4FBF7]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[#1A1C21]">{c.name || c.phone}</span>
                  <span className="block text-xs text-[#6B7080]">
                    {[c.phone, c.branch?.name, c.district].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#0E4D3A]">Select</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
