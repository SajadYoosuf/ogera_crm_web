"use client";

/**
 * PeoplePicker — choose exactly who gets a broadcast: search leads or contacts, tick people, see who is chosen.
 * Used for a small test (just you and a colleague) or a hand-made list. Chosen people stay chosen while you search again.
 */

import { useEffect, useState } from "react";
import { Input, SegmentedControl, Skeleton, UiIcon } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { listContacts } from "@/features/contacts/api/contacts";
import { listLeads } from "@/features/leads/api/leads";

export type Person = { key: string; kind: "lead" | "contact"; id: number; name: string; phone: string };

export default function PeoplePicker({ chosen, onChange }: { chosen: Person[]; onChange: (next: Person[]) => void }) {
  const { token } = useAuth();
  const [kind, setKind] = useState<"lead" | "contact">("lead");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const rows: Person[] = kind === "lead"
          ? (await listLeads(token, { search: search.trim() || undefined, limit: 15 })).items.map((l) => ({
              key: `lead-${l.id}`, kind: "lead" as const, id: l.id, name: `${l.first_name ?? ""} ${l.last_name ?? ""}`.trim() || "Lead", phone: l.phone ?? "" }))
          : (await listContacts(token, { search: search.trim() || undefined, limit: 15 })).items.map((c) => ({
              key: `contact-${c.id}`, kind: "contact" as const, id: c.id, name: c.name, phone: c.phone }));
        if (!cancelled) { setResults(rows); setError(""); }
      } catch {
        if (!cancelled) setError("Could not load people. Try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [token, kind, search]);

  const has = (p: Person) => chosen.some((c) => c.key === p.key);
  const toggle = (p: Person) => onChange(has(p) ? chosen.filter((c) => c.key !== p.key) : [...chosen, p]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl label="People type" value={kind} onValueChange={(v) => setKind(v as "lead" | "contact")} options={[{ value: "lead", label: "Leads" }, { value: "contact", label: "Contacts" }]} className="w-auto" />
        <div className="min-w-0 flex-1 basis-48">
          <Input aria-label="Search people" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} leading={<UiIcon name="search" className="size-4 text-navy-500" />} />
        </div>
      </div>

      <ul aria-label="Search results" className="max-h-56 divide-y divide-navy-100 overflow-y-auto rounded-xl border border-navy-200">
        {loading && [0, 1, 2].map((n) => <li key={n} className="p-3"><Skeleton className="h-9 w-full" /></li>)}
        {!loading && error && <li role="alert" className="p-3 text-sm text-danger-600">{error}</li>}
        {!loading && !error && results.length === 0 && <li className="p-4 text-center text-sm text-navy-500">Nobody found.</li>}
        {!loading && results.map((p) => (
          <li key={p.key}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-navy-50">
              <input type="checkbox" checked={has(p)} onChange={() => toggle(p)} className="size-4 accent-[var(--color-brand-600)]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-navy-900">{p.name}</span>
                <span className="block truncate text-xs text-navy-500">{p.phone || "No phone number"}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      {chosen.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-navy-600">Chosen ({chosen.length})</p>
          <ul className="flex flex-wrap gap-1.5">
            {chosen.map((p) => (
              <li key={p.key}>
                <button type="button" onClick={() => toggle(p)} aria-label={`Remove ${p.name}`}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-brand-50 py-1 pl-3 pr-2 text-xs font-medium text-brand-700 hover:bg-brand-100">
                  {p.name} <UiIcon name="close" className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
