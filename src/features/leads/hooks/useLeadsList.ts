"use client";

/**
 * useLeadsList — fetches the paginated lead list with filters and search.
 *
 * HOW IT WORKS:
 *   - Reads the JWT from sessionStorage (same pattern as contacts).
 *   - Re-fetches whenever page, filters, or search term changes.
 *   - Debounces search input by 300ms so we don't hit the API on every keystroke.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import {
  listLeads,
  type LeadListItem,
  type LeadStatus,
} from "@/features/leads/api/leads";

export const PAGE_SIZE = 20;

export type LeadFilters = {
  status: LeadStatus | "";
  source_id: number | "";
  assigned_to: string;
  /** Employee id (as text) of who added the lead. */
  created_by: string;
  /** YYYY-MM-DD, or "" for open-ended — passed to GET /leads as created_from/created_to. */
  date_from: string;
  date_to: string;
};

export const NO_FILTERS: LeadFilters = { status: "", source_id: "", assigned_to: "", created_by: "", date_from: "", date_to: "" };

/**
 * Where the user left the list (search, filters, page, scroll) is kept for this browser tab, so opening a lead
 * and coming back — by the back link, the browser back button, or after a call — shows the same list, not a fresh one.
 */
const SAVED_KEY = "ogera.leads.list";
type SavedList = { search: string; filters: LeadFilters; page: number; scrollTop: number };

function readSaved(): SavedList | null {
  try {
    const raw = window.sessionStorage.getItem(SAVED_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedList>;
    return {
      search: typeof saved.search === "string" ? saved.search : "",
      filters: { ...NO_FILTERS, ...(saved.filters ?? {}) },
      page: Number.isInteger(saved.page) && (saved.page as number) > 0 ? (saved.page as number) : 1,
      scrollTop: typeof saved.scrollTop === "number" ? saved.scrollTop : 0,
    };
  } catch {
    return null;
  }
}

function writeSaved(value: SavedList) {
  try { window.sessionStorage.setItem(SAVED_KEY, JSON.stringify(value)); } catch { /* storage full or blocked: not important */ }
}

export function useLeadsList() {
  const { token } = useAuth();
  const [leads, setLeads] = useState<LeadListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [filters, setFilters] = useState<LeadFilters>(NO_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  // False until the saved list state has been read, so the first fetch uses the restored values.
  const [restored, setRestored] = useState(false);
  const submittedRef = useRef("");
  const scrollToRestore = useRef(0);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- browser storage can only be read after the page has loaded (reading it during render would not match the server HTML) */
    const saved = readSaved();
    if (saved) {
      submittedRef.current = saved.search.trim();
      setSearch(saved.search);
      setSubmittedSearch(saved.search.trim());
      setFilters(saved.filters);
      setPage(saved.page);
      scrollToRestore.current = saved.scrollTop;
    }
    setRestored(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const scroller = () => document.getElementById("main-content");

  // Save the list state whenever it changes, and the scroll position while the user scrolls.
  useEffect(() => {
    if (!restored) return;
    writeSaved({ search, filters, page, scrollTop: scroller()?.scrollTop ?? 0 });
  }, [restored, search, filters, page]);
  useEffect(() => {
    if (!restored) return;
    const el = scroller();
    if (!el) return;
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const saved = readSaved();
        if (saved) writeSaved({ ...saved, scrollTop: el.scrollTop });
      }, 150);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.clearTimeout(timer); el.removeEventListener("scroll", onScroll); };
  }, [restored]);

  // Once the restored rows are on screen, scroll back to where the user was.
  useEffect(() => {
    if (isLoading || !scrollToRestore.current) return;
    const top = scrollToRestore.current;
    scrollToRestore.current = 0;
    window.requestAnimationFrame(() => scroller()?.scrollTo({ top }));
  }, [isLoading, leads]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Object.values(filters).some(Boolean);

  const loadLeads = useCallback(async () => {
    if (!restored) return;
    if (!token) {
      setLeads([]);
      setTotal(0);
      setError("Sign in to load leads.");
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const result = await listLeads(token, {
        skip: (page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
        status: filters.status || undefined,
        source_id: filters.source_id !== "" ? filters.source_id : undefined,
        assigned_to: filters.assigned_to ? Number(filters.assigned_to) : undefined,
        created_by: filters.created_by ? Number(filters.created_by) : undefined,
        date_from: filters.date_from || undefined,
        date_to: filters.date_to || undefined,
        search: submittedSearch || undefined,
      });
      setLeads(result.items);
      setTotal(result.total);
    } catch (caught) {
      setLeads([]);
      setTotal(0);
      setError(caught instanceof ApiError ? caught.message : "Leads could not be loaded. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [page, filters, submittedSearch, token, restored]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadLeads(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLeads]);

  // Debounce search
  useEffect(() => {
    const term = search.trim();
    const timer = window.setTimeout(() => {
      // Only a real change of the search goes back to page 1 (not the restore on load).
      if (term === submittedRef.current) return;
      submittedRef.current = term;
      setSubmittedSearch(term);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const changeFilter = (key: keyof LeadFilters, value: string | number) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  /** Sets date_from and date_to together — a date range is one filter, not two independent changes. */
  const setDateRange = (from: string, to: string) => {
    setFilters((f) => ({ ...f, date_from: from, date_to: to }));
    setPage(1);
  };

  const clearFilters = () => { setFilters(NO_FILTERS); setPage(1); };

  return {
    leads, total, totalPages, page, setPage,
    search, setSearch, submittedSearch, filters, hasFilters,
    isLoading, error, loadLeads, changeFilter, setDateRange, clearFilters,
  };
}
