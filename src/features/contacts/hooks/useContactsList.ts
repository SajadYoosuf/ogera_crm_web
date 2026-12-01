"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { trace } from "@/lib/api/devlog";
import { getContactTypeCounts, listContacts, type ApiContactType, type ContactSort } from "@/features/contacts/api/contacts";
import { NO_FILTERS, PAGE_SIZE, fromApi, type Contact, type Filters } from "@/features/contacts/utils";
import { useAuth } from "@/context/AuthContext";

/** The contacts list: paging, search-as-you-type and filters, loaded from the API. */
export function useContactsList() {
  const { token } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<ContactSort>("newest");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  // Tab counts: totals for each contact type, unaffected by search and filters.
  const [typeCounts, setTypeCounts] = useState<Record<string, number>>({});
  const hasFilters = Object.values(filters).some(Boolean);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const loadContacts = useCallback(async () => {
    trace("log", "[contacts page] load triggered", { page, filters, search: submittedSearch, hasToken: !!token });
    if (!token) { setContacts([]); setTotal(0); setError("Sign in to load your contacts."); setIsLoading(false); return; }
    setIsLoading(true); setError("");
    try {
      const result = await listContacts(token, { skip: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE, sort, contact_type: (filters.type || undefined) as ApiContactType | undefined,
        partner_type: filters.type === "partner" ? filters.partnerType || undefined : undefined,
        lead_source_id: filters.source ? Number(filters.source) : undefined,
        district: filters.district || undefined,
        assigned_to: filters.assignedTo ? Number(filters.assignedTo) : undefined,
        created_by: filters.createdBy ? Number(filters.createdBy) : undefined,
        created_from: filters.createdFrom || undefined,
        created_to: filters.createdTo || undefined,
        search: submittedSearch || undefined,
      });
      setContacts(result.items.map(fromApi)); setTotal(result.total);
      // A failed count keeps the last numbers; it must not hide the list.
      getContactTypeCounts(token).then((counts) => setTypeCounts({ "": counts.all, consumer: counts.consumer, partner: counts.partner, dealer: counts.dealer ?? 0 })).catch(() => {});
    } catch (caught) {
      setContacts([]); setTotal(0);
      setError(caught instanceof ApiError ? caught.message : "Contacts could not be loaded. Please try again.");
    } finally { setIsLoading(false); }
  }, [page, filters, submittedSearch, sort, token]);

  useEffect(() => { const timer = window.setTimeout(() => { void loadContacts(); }, 0); return () => window.clearTimeout(timer); }, [loadContacts]);

  // Search as you type: wait for a short pause, then query the API from the first page.
  useEffect(() => {
    const term = search.trim();
    const timer = window.setTimeout(() => { setSubmittedSearch(term); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const changeFilter = (key: string, value: string) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); };
  // Partner type only applies to partners, so switching the contact type resets it.
  const changeType = (value: string) => { setFilters((current) => ({ ...current, type: value, partnerType: "" })); setPage(1); };
  // From and to are one filter: set both together so the list never queries a half-picked range.
  const setDateRange = (from: string, to: string) => { setFilters((current) => ({ ...current, createdFrom: from, createdTo: to })); setPage(1); };
  const changeSort = (value: ContactSort) => { setSort(value); setPage(1); };
  const clearFilters = () => { setFilters(NO_FILTERS); setPage(1); };
  const clearSearchAndFilters = () => { setSearch(""); setSubmittedSearch(""); clearFilters(); };

  return {
    contacts, total, totalPages, typeCounts, page, setPage, search, setSearch, submittedSearch, filters, hasFilters, sort,
    isLoading, error, loadContacts, changeFilter, changeType, setDateRange, changeSort, clearFilters, clearSearchAndFilters,
  };
}
