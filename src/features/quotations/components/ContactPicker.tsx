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
  "min-h-11 w-full rounded-control border border-navy-200 bg-white px-3 text-sm text-navy-800 shadow-xs outline-none transition-[border-color,box-shadow] hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20 disabled:bg-navy-50 disabled:text-navy-500 sm:min-h-9";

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

      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      {loading && <SpinnerRow label="Searching…" />}

      {!loading && !error && results.length === 0 && (
        <p className="rounded-card border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">
          No contacts match. Try another name or phone number.
        </p>
      )}

      {results.length > 0 && (
        <ul className="divide-y divide-navy-100 overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onPick(c)}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-brand-50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-navy-900">{c.name || c.phone}</span>
                  <span className="block text-xs text-navy-500">
                    {[c.phone, c.branch?.name, c.district].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="text-xs font-medium text-brand-700">Select</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
