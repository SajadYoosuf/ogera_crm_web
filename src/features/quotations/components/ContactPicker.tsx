"use client";

/**
 * ContactPicker — search the contacts the signed-in person can see and choose one.
 * Used on the global "New quote" page, where no contact is set yet.
 *
 * The results are one scrollable list: the next page loads when the list is scrolled to the end
 * (or with "Show more"), so a long contact book can be browsed without typing. Arrow keys move
 * through the list and Enter picks.
 */

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { listContacts, type ApiContact } from "@/features/contacts/api/contacts";
import { Button, Input, Skeleton, StatusPill, UiIcon } from "@/components/ui";

type Props = {
  onPick: (contact: ApiContact) => void;
};

const PAGE_SIZE = 25;
const SEARCH_DELAY_MS = 300;

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "?";

const typeLabel = (type: string) => type.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function ContactPicker({ onPick }: Props) {
  const { token } = useAuth();
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApiContact[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const requestId = useRef(0);
  const listRef = useRef<HTMLUListElement>(null);
  const sentinelRef = useRef<HTMLLIElement>(null);

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(term.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [term]);

  const load = useCallback(
    async (skip: number) => {
      if (!token) return;
      const id = ++requestId.current;
      if (skip === 0) setLoading(true);
      else setLoadingMore(true);
      setError(null);
      try {
        const page = await listContacts(token, { search: query || undefined, contact_type: "consumer", skip, limit: PAGE_SIZE }); // quotes are for consumers only
        if (id !== requestId.current) return; // a newer search has started
        setResults((prev) => (skip === 0 ? page.items : [...prev, ...page.items]));
        setTotal(page.total);
        if (skip === 0) {
          setActive(0);
          listRef.current?.scrollTo({ top: 0 });
        }
      } catch (e: unknown) {
        if (id === requestId.current) setError(e instanceof Error ? e.message : "Could not search contacts.");
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [token, query],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void load(0), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const hasMore = results.length < total;
  const busy = loading || loadingMore;

  // Load the next page when the end of the list scrolls into view.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = listRef.current;
    if (!sentinel || !root || !hasMore || busy) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void load(results.length);
      },
      { root, rootMargin: "120px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, busy, load, results.length]);

  function moveTo(index: number) {
    if (results.length === 0) return;
    const next = Math.max(0, Math.min(results.length - 1, index));
    setActive(next);
    listRef.current?.querySelector<HTMLElement>(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") { event.preventDefault(); moveTo(active + 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); moveTo(active - 1); }
    else if (event.key === "Enter" && results[active]) { event.preventDefault(); onPick(results[active]); }
  }

  const activeId = results[active] ? `contact-option-${results[active].id}` : undefined;

  return (
    <div className="space-y-3">
      <Input
        type="search"
        placeholder="Search by name or phone"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        onKeyDown={onKeyDown}
        autoFocus
        aria-label="Search contacts"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls="contact-picker-list"
        aria-activedescendant={activeId}
        leading={<UiIcon name="search" className="size-4" />}
      />

      <div className="flex items-center justify-between gap-3 text-xs text-navy-500" aria-live="polite">
        <span>
          {loading
            ? "Searching…"
            : error
              ? ""
              : total === 0
                ? ""
                : <>Showing <span className="font-medium text-navy-800 tabular-nums">{results.length}</span> of <span className="font-medium text-navy-800 tabular-nums">{total.toLocaleString("en-IN")}</span> {query ? "matching contacts" : "contacts"}</>}
        </span>
        <span className="hidden sm:inline">Use ↑ ↓ and Enter to choose</span>
      </div>

      {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-600">{error}</p>}

      {!loading && !error && results.length === 0 && (
        <p className="rounded-card border border-dashed border-navy-200 px-4 py-10 text-center text-sm text-navy-500">
          {query ? "No contacts match. Try another name or phone number." : "No consumer contacts yet. Add one first, then create its quote."}
        </p>
      )}

      {(results.length > 0 || loading) && (
        <ul
          ref={listRef}
          id="contact-picker-list"
          role="listbox"
          aria-label="Contacts"
          aria-busy={busy}
          className="m-0 max-h-[min(26rem,60vh)] list-none divide-y divide-navy-100 overflow-y-auto overscroll-contain rounded-card border border-navy-200/70 bg-white p-0 shadow-card"
        >
          {loading && results.length === 0
            ? Array.from({ length: 6 }).map((_, index) => (
                <li key={index} className="flex items-center gap-3 px-4 py-3" aria-hidden="true">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-56" /></div>
                </li>
              ))
            : results.map((c, index) => {
                const selected = index === active;
                const meta = [c.phone, c.branch?.name, c.district].filter(Boolean).join(" · ");
                return (
                  <li key={c.id} id={`contact-option-${c.id}`} role="option" aria-selected={selected} data-index={index}>
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => onPick(c)}
                      className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${selected ? "bg-brand-50" : "hover:bg-navy-50"}`}
                    >
                      <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold ${selected ? "bg-brand-600 text-white" : "bg-navy-100 text-navy-700"}`}>
                        {initials(c.name || c.phone)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-navy-900">{c.name || c.phone}</span>
                        <span className="block truncate text-xs text-navy-500">{meta}</span>
                      </span>
                      <span className="hidden shrink-0 sm:inline-flex">
                        <StatusPill tone={c.contact_type === "partner" ? "info" : "neutral"} dot={false} size="sm">{typeLabel(c.contact_type)}</StatusPill>
                      </span>
                      <UiIcon name="chevron" className={`size-4 shrink-0 -rotate-90 ${selected ? "text-brand-700" : "text-navy-300"}`} />
                    </button>
                  </li>
                );
              })}
          {hasMore && !loading && (
            <li ref={sentinelRef} className="flex justify-center px-4 py-3">
              <Button variant="ghost" size="sm" loading={loadingMore} onClick={() => void load(results.length)}>
                {loadingMore ? "Loading…" : "Show more"}
              </Button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
