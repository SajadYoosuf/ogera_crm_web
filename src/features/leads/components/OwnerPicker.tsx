"use client";

/**
 * Who owns a lead, changeable in place: the owner's chip is the button; it opens a searchable list of
 * people, with "Unassigned" at the top. Search matters once a team has more than a dozen people.
 */

import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PersonChip, Popover, Spinner, cn } from "@/components/ui";

type Person = { id: number; name: string };

export function OwnerPicker({ ownerId, ownerName, people, busy, onChange, label }: {
  ownerId: number | null;
  ownerName?: string | null;
  people: Person[];
  busy?: boolean;
  onChange: (id: number | null) => void;
  /** Whose owner this is, for screen readers: "Owner of Priya Hassan". */
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const name = ownerName ?? people.find((p) => p.id === ownerId)?.name ?? null;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? people.filter((p) => p.name.toLowerCase().includes(q)) : people;
  }, [people, query]);

  const pick = (id: number | null) => {
    setOpen(false);
    setQuery("");
    if (id !== ownerId) onChange(id);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}
      align="start"
      trigger={
        <button
          type="button"
          aria-label={`${label}: ${name ?? "unassigned"}. Change owner`}
          disabled={busy}
          className="tap -mx-2 inline-flex max-w-[13rem] items-center gap-1.5 rounded-control px-2 py-1 transition-colors hover:bg-navy-100/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-60"
        >
          <PersonChip name={name} />
          {busy && <Spinner className="size-3.5 text-navy-400" />}
        </button>
      }
    >
      <div className="-m-2 w-64">
        <label className="relative block">
          <span className="sr-only">Find a person</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-navy-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a person"
            className="h-10 w-full rounded-control border border-navy-200 bg-white pl-8 pr-3 text-base text-navy-900 outline-none placeholder:text-navy-400 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20 sm:h-9 sm:text-sm"
          />
        </label>
        <ul role="listbox" aria-label="People" className="mt-1.5 max-h-64 overflow-y-auto">
          {!query && (
            <Option selected={ownerId == null} onSelect={() => pick(null)}><PersonChip name={null} /></Option>
          )}
          {shown.map((p) => (
            <Option key={p.id} selected={p.id === ownerId} onSelect={() => pick(p.id)}><PersonChip name={p.name} /></Option>
          ))}
          {shown.length === 0 && <li className="px-3 py-3 text-sm text-navy-500">Nobody by that name.</li>}
        </ul>
      </div>
    </Popover>
  );
}

function Option({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <li role="option" aria-selected={selected}>
      <button type="button" onClick={onSelect} className={cn("tap flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors", selected ? "bg-brand-50" : "hover:bg-navy-50")}>
        {children}
        {selected && <Check aria-hidden="true" className="size-4 shrink-0 text-brand-700" />}
      </button>
    </li>
  );
}
