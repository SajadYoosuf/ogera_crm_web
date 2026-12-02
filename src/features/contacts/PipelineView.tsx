"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import type { FilterOption } from "@/components/FilterSelect";
import PipelineTabBar, { type PipelineTab } from "./components/PipelineTabBar";
import PipelineBoard from "./components/PipelineBoard";
import PipelineFilterBar, { NO_PIPELINE_FILTERS, type PipelineFilterValues } from "./components/PipelineFilterBar";
import { useContactLookups } from "./hooks/useContactLookups";
import { useContactActions } from "./hooks/useContactActions";
import ContactDialogs from "./components/ContactDialogs";
import { REASON_SLUGS, LossReasonDialog, type LossDetails } from "./components/ContactPipelineBar";
import SalePromptModal from "./components/SalePromptModal";
import QuotationStagePrompt from "./components/QuotationStagePrompt";
import { ApiError } from "@/lib/api/auth";
import {
  listPipelineStages,
  listPipelineContacts,
  setContactStage,
  type ApiContact,
  type PipelineFilters,
  type PipelineStageItem,
  type PipelineContact,
} from "./api/contacts";
import { fromApi } from "./utils";
import { centsToRupees, sumProductCents, usePipelineProductTotals } from "./hooks/usePipelineProductTotals";
import { formatRupees } from "@/lib/shared/format";

const SEARCH_DELAY_MS = 300;

export default function PipelineView() {
  const { token } = useAuth();
  const lookups = useContactLookups();
  const { leadSources, branches, employees, canAssign } = lookups;
  const [tab, setTab] = useState<PipelineTab>("consumer");
  const [filters, setFilters] = useState<PipelineFilterValues>(NO_PIPELINE_FILTERS);
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [stages, setStages] = useState<PipelineStageItem[]>([]);
  const [contacts, setContacts] = useState<PipelineContact[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<PipelineTab, number>>({ consumer: 0, partner: 0, dealer: 0 });
  const requestSeq = useRef(0);

  const hasFilters = Object.values(filters).some(Boolean);

  // Search waits for a short pause after typing, so the board is not reloaded on every key.
  useEffect(() => {
    const term = filters.search.trim();
    const timer = window.setTimeout(() => setSubmittedSearch(term), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const apiFilters = useMemo<PipelineFilters>(() => ({
    search: submittedSearch || undefined,
    lead_source_id: filters.source ? Number(filters.source) : undefined,
    assigned_to: filters.assignedTo ? Number(filters.assignedTo) : undefined,
    branch_id: filters.branch ? Number(filters.branch) : undefined,
    created_from: filters.from || undefined,
    created_to: filters.to || undefined,
  }), [submittedSearch, filters.source, filters.assignedTo, filters.branch, filters.from, filters.to]);

  const load = useCallback(
    async (contactType: PipelineTab, options: { silent?: boolean } = {}) => {
      if (!token) return;
      // Only the newest request may update the board, so a slow earlier response cannot overwrite newer filters.
      const seq = ++requestSeq.current;
      // A silent reload (after a change in the detail modal) keeps the current board on screen instead of showing the spinner.
      if (!options.silent) {
        setIsLoading(true);
        setError(null);
      }
      // Settled separately: the stage columns must still show when only the contacts request fails.
      const [stagesResult, contactsResult] = await Promise.allSettled([
        listPipelineStages(token, contactType),
        listPipelineContacts(token, contactType, apiFilters),
      ]);
      if (seq !== requestSeq.current) return;
      const loadedContacts = contactsResult.status === "fulfilled" ? contactsResult.value : [];
      // Cleared on failure, so another tab's columns are never left on screen.
      setStages(stagesResult.status === "fulfilled" ? stagesResult.value : []);
      setContacts(loadedContacts);
      setCounts((prev) => ({ ...prev, [contactType]: loadedContacts.length }));
      if (stagesResult.status === "rejected") setError("Failed to load pipeline. Please try again.");
      else if (contactsResult.status === "rejected") setError("Failed to load contacts. Please try again.");
      setIsLoading(false);
    },
    [token, apiFilters],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(tab); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, tab]);

  // Edit, delete and the detail modal are the same as on the Contacts page. Any change reloads the board quietly.
  const actions = useContactActions({
    leadSources,
    consumerFields: lookups.consumerFields,
    partnerFields: lookups.partnerFields,
    onChanged: () => load(tab, { silent: true }),
  });

  const productTotals = usePipelineProductTotals(contacts);
  const boardTotalCents = sumProductCents(contacts, productTotals);

  // Drag and drop: a card dropped on a column moves the contact to that stage. Lost and Inactive need a
  // loss reason, so those drops open the reason form first, as the contact modal does.
  const [pendingMove, setPendingMove] = useState<{ contact: PipelineContact; stage: PipelineStageItem } | null>(null);
  const [moveBusy, setMoveBusy] = useState(false);
  const [moveError, setMoveError] = useState("");
  // FE-34: set when a move lands on Won; the modal offers to create the sale.
  const [salePrompt, setSalePrompt] = useState<{ id: number; name: string } | null>(null);
  // US-A1-02: set when a move lands on quotation stage; the modal offers to draft a quote.
  const [quotationPrompt, setQuotationPrompt] = useState<{ id: number; name: string } | null>(null);
  const router = useRouter();

  async function moveContact(contact: PipelineContact, stage: PipelineStageItem, details?: LossDetails) {
    if (!token) return;
    setMoveBusy(true);
    setMoveError("");
    try {
      const result = await setContactStage(token, contact.id, stage.id, details);
      setPendingMove(null);
      if (result.sale_prompt) setSalePrompt({ id: contact.id, name: contact.name });
      if (result.quotation_prompt) setQuotationPrompt({ id: contact.id, name: contact.name });
      await load(tab, { silent: true });
    } catch (err) {
      setMoveError(err instanceof ApiError ? err.message : "Could not move the contact. Try again.");
    } finally {
      setMoveBusy(false);
    }
  }

  function handleDrop(contactId: number, stage: PipelineStageItem) {
    const contact = contacts.find((item) => item.id === contactId);
    if (!contact || contact.lead_stage?.stage_id === stage.id) return;
    if (REASON_SLUGS.has(stage.slug)) {
      setMoveError("");
      setPendingMove({ contact, stage });
      return;
    }
    void moveContact(contact, stage);
  }

  const handleTabChange = (next: PipelineTab) => {
    setTab(next);
  };

  const sourceOptions: FilterOption[] = leadSources.map((item) => ({ value: String(item.id), label: item.name }));
  const branchOptions: FilterOption[] = branches.map((item) => ({ value: String(item.id), label: item.name }));
  const employeeOptions: FilterOption[] = employees
    .filter((employee) => employee.is_active)
    .map((employee) => ({ value: String(employee.id), label: employee.name }));

  return (
    <div className="flex flex-col h-full">
      {/* Page header */}
      {/* On small screens the page starts below the fixed menu button (pt-16) and the tabs take the full width. */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-gray-200 bg-white/80 px-4 pb-3 pt-16 backdrop-blur-sm sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:py-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-[#1A1C21]">Pipeline</h1>
          <p className="mt-0.5 text-sm text-[#6B7080]">Track contacts through your sales pipeline</p>
        </div>
        <div className="w-full lg:w-[300px]">
          <PipelineTabBar active={tab} onChange={handleTabChange} />
        </div>
      </div>

      {/* Filter header: search, created date, lead source, branch, employee */}
      <PipelineFilterBar
        values={filters}
        onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
        onClear={() => setFilters(NO_PIPELINE_FILTERS)}
        sourceOptions={sourceOptions}
        branchOptions={branchOptions}
        employeeOptions={employeeOptions}
        canAssign={canAssign}
      />

      {/* Count row */}
      <div className="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 border-b border-gray-100 sm:px-6 sm:py-3 sm:gap-x-6">
        <span className="text-sm text-[#6B7080]">
          <span className="font-semibold tabular-nums text-[#1A1C21]">{counts[tab]}</span> contacts
        </span>
        {stages.length > 0 && (
          <span className="text-sm text-[#6B7080]">
            <span className="font-semibold tabular-nums text-[#1A1C21]">{stages.length}</span> stages
          </span>
        )}
        {contacts.length > 0 && (
          <span className="text-sm text-[#6B7080]">
            Needed <span className="font-semibold tabular-nums text-[#0E4D3A]">{formatRupees(centsToRupees(boardTotalCents))}</span>
          </span>
        )}
        {!isLoading && !error && hasFilters && contacts.length === 0 && (
          <span className="text-sm text-[#6B7080]">No contacts match these filters.</span>
        )}
      </div>

      {/* Board area */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3 sm:px-6 sm:py-4">
        {isLoading && (
          <div className="flex h-full items-center justify-center">
            <div className="flex items-center gap-3 text-[#6B7080]">
              <svg className="h-5 w-5 animate-spin text-[#0E4D3A]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.4 0 0 5.4 0 12h4z" />
              </svg>
              Loading pipeline…
            </div>
          </div>
        )}

        {!isLoading && error && (
          <div role="alert" className="mb-3 flex justify-center">
            <div className="rounded-xl border border-red-200 bg-red-50 px-6 py-4 text-sm text-red-700">
              {error}
              <button
                type="button"
                onClick={() => load(tab)}
                className="ml-3 font-semibold underline"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {moveError && !pendingMove && (
          <p role="alert" className="mb-2 text-center text-sm text-red-600">{moveError}</p>
        )}

        {!isLoading && stages.length > 0 && (
          <PipelineBoard
            stages={stages}
            contacts={contacts}
            productTotals={productTotals}
            onCardClick={(c) => actions.openDetail(fromApi(c as unknown as ApiContact))}
            onDropContact={handleDrop}
          />
        )}

        {!isLoading && !error && stages.length === 0 && (
          <p className="py-10 text-center text-sm text-[#6B7080]">
            No stages are set up for this pipeline. An admin can add them in Settings.
          </p>
        )}
      </div>

      {pendingMove && (
        <LossReasonDialog
          stageLabel={pendingMove.stage.label}
          busy={moveBusy}
          error={moveError}
          onCancel={() => { setPendingMove(null); setMoveError(""); }}
          onSubmit={(details) => void moveContact(pendingMove.contact, pendingMove.stage, details)}
        />
      )}

      {salePrompt && (
        <SalePromptModal
          contactName={salePrompt.name}
          onCreate={() => router.push(`/dashboard/sales/new?contactId=${salePrompt.id}&source=pipeline`)}
          onLater={() => setSalePrompt(null)}
        />
      )}

      {quotationPrompt && (
        <QuotationStagePrompt
          contactName={quotationPrompt.name}
          onCreate={() => {
            setQuotationPrompt(null);
            router.push(`/dashboard/contacts/${quotationPrompt.id}/quotations/new`);
          }}
          onLater={() => setQuotationPrompt(null)}
        />
      )}

      <ContactDialogs actions={actions} lookups={lookups} />
    </div>
  );
}
