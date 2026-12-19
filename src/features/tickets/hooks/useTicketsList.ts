"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listTickets, type TicketListItem, type TicketPriority, type TicketStatus } from "../api/tickets";

export type TicketFilters = {
  status: TicketStatus | "";
  priority: TicketPriority | "";
  assignee_id: number | "";
  date_from: string;
  date_to: string;
};

const DEFAULT_FILTERS: TicketFilters = {
  status: "",
  priority: "",
  assignee_id: "",
  date_from: "",
  date_to: "",
};

export const PAGE_SIZE = 25;

export function useTicketsList() {
  const { token } = useAuth();

  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [filters, setFilters] = useState<TicketFilters>(DEFAULT_FILTERS);

  const abortRef = useRef<AbortController | null>(null);

  const loadTickets = useCallback(async () => {
    if (!token) return;
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setIsLoading(true);
    setError(null);
    try {
      const res = await listTickets(token, {
        skip: (page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
        status: filters.status || undefined,
        priority: filters.priority || undefined,
        assignee_id: filters.assignee_id || undefined,
        search: submittedSearch.trim() || undefined,
        date_from: filters.date_from || undefined,
        date_to: filters.date_to || undefined,
      });
      setTickets(res.items);
      setTotal(res.total);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Could not load tickets.");
    } finally {
      setIsLoading(false);
    }
  }, [token, page, filters, submittedSearch]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  function submitSearch(value: string) {
    setSubmittedSearch(value);
    setPage(1);
  }

  function changeFilter<K extends keyof TicketFilters>(key: K, value: TicketFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function clearFilters() {
    setFilters(DEFAULT_FILTERS);
    setSearch("");
    setSubmittedSearch("");
    setPage(1);
  }

  const hasFilters =
    !!filters.status ||
    !!filters.priority ||
    !!filters.assignee_id ||
    !!filters.date_from ||
    !!filters.date_to;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return {
    tickets,
    total,
    page,
    totalPages,
    isLoading,
    error,
    search,
    setSearch,
    submittedSearch,
    submitSearch,
    filters,
    changeFilter,
    clearFilters,
    hasFilters,
    setPage,
    loadTickets,
  };
}
