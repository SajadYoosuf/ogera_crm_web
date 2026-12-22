"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { EmptyState, ErrorState, Input, SegmentedControl, Skeleton, UiIcon, toast } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import type { FilterGroup } from "@/components/FilterPanel";
import PipelineBoard from "./components/PipelineBoard";
import ContactsFilterMenu from "./components/ContactsFilterMenu";
import { DealSummaryStrip } from "./components/DealSummaryStrip";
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
  type PipelineFilters,
  type PipelineStageItem,
  type PipelineContact,
} from "./api/contacts";
import { boardCache } from "./pipelineBoardCache";
import { STUCK_DAYS, matchesFocus, summarise, type DealFocus } from "./dealStages";

const SEARCH_DELAY_MS = 300;

export type PipelineTab = "consumer" | "partner" | "dealer";

const TABS: { value: PipelineTab; label: string }[] = [
  { value: "consumer", label: "Consumer" },
  { value: "partner", label: "Partner" },
  { value: "dealer", label: "Dealer" },
];

type PipelineFilterValues = { search: string; source: string; assignedTo: string; branch: string; from: string; to: string };
const NO_PIPELINE_FILTERS: PipelineFilterValues = { search: "", source: "", assignedTo: "", branch: "", from: "", to: "" };
type PanelKey = "source" | "branch" | "assignedTo";

const FOCUS_LABEL: Record<Exclude<DealFocus, null>, string> = {
  stuck: `Stuck ${STUCK_DAYS}+ days`,
  salePending: "Sale pending",
};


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
  // Which tab the board on screen belongs to. Coming back to the page refetches in the background and keeps the
  // board; only a different tab (whose cards would be wrong) or an empty board shows the skeleton.
  const [boardTab, setBoardTab] = useState<PipelineTab | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Deals per tab, known once that tab has loaded.
  const [counts, setCounts] = useState<Partial<Record<PipelineTab, number>>>({});
  // "Stuck" or "Sale pending" from the summary strip: the board shows only those deals.
  const [focus, setFocus] = useState<DealFocus>(null);
  // When the board was loaded. Days in stage are measured from here, so every card agrees and memoised cards keep still.
  const [now, setNow] = useState(() => Date.now());
  // While a big board downloads: how many contacts are in so far, of how many.
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const requestSeq = useRef(0);
  const loadAbort = useRef<AbortController | null>(null);
  // The cache entry the board on screen came from, so a moved card is moved there too.
  const boardKey = useRef<string | null>(null);

  const hasFilters = Object.values(filters).some(Boolean);
  const showSkeleton = (isLoading && (boardTab !== tab || stages.length === 0)) || (boardTab === null && !error);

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
      loadAbort.current?.abort();
      const controller = new AbortController();
      loadAbort.current = controller;
      const cacheKey = `${token}|${contactType}|${JSON.stringify(apiFilters)}`;
      const cached = boardCache.get(cacheKey);
      // A board seen before shows at once and is refreshed quietly; so is a reload after a change in the detail modal.
      const silent = options.silent || Boolean(cached);
      boardKey.current = cacheKey;
      if (cached) {
        setStages(cached.stages);
        setContacts(cached.contacts);
        setBoardTab(contactType);
        setCounts((prev) => ({ ...prev, [contactType]: cached.contacts.length }));
      }
      if (!silent) {
        setIsLoading(true);
        setError(null);
      }
      const stagesRequest = listPipelineStages(token, contactType);
      // A first load fills the board in as pages arrive: the columns appear as soon as the stages are in.
      if (!silent) {
        stagesRequest.then((loaded) => { if (seq === requestSeq.current) setStages(loaded); }, () => undefined);
      }
      const onProgress = silent ? undefined : (loaded: PipelineContact[], total: number) => {
        if (seq !== requestSeq.current) return;
        setContacts(loaded);
        setBoardTab(contactType);
        setProgress(loaded.length < total ? { loaded: loaded.length, total } : null);
      };
      // Settled separately: the stage columns must still show when only the contacts request fails.
      const [stagesResult, contactsResult] = await Promise.allSettled([
        stagesRequest,
        listPipelineContacts(token, contactType, apiFilters, { onProgress, signal: controller.signal }),
      ]);
      if (seq !== requestSeq.current || controller.signal.aborted) return;
      setProgress(null);
      setNow(Date.now());
      if (stagesResult.status === "fulfilled" && contactsResult.status === "fulfilled") {
        boardCache.set(cacheKey, { stages: stagesResult.value, contacts: contactsResult.value });
      }
      const loadedContacts = contactsResult.status === "fulfilled" ? contactsResult.value : [];
      // Cleared on failure, so another tab's columns are never left on screen.
      setStages(stagesResult.status === "fulfilled" ? stagesResult.value : []);
      setContacts(loadedContacts);
      setBoardTab(contactType);
      setCounts((prev) => ({ ...prev, [contactType]: loadedContacts.length }));
      if (stagesResult.status === "rejected") setError("Failed to load deals. Please try again.");
      else if (contactsResult.status === "rejected") setError("Failed to load contacts. Please try again.");
      setIsLoading(false);
    },
    [token, apiFilters],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(tab); }, 0);
    return () => {
      window.clearTimeout(timer);
      // Hidden or unmounted: stop downloading. Showing the page again starts a fresh (quiet) load.
      loadAbort.current?.abort();
    };
  }, [load, tab]);

  // Edit, delete and the detail modal are the same as on the Contacts page. Any change reloads the board quietly.
  const actions = useContactActions({
    leadSources,
    consumerFields: lookups.consumerFields,
    partnerFields: lookups.partnerFields,
    onChanged: () => load(tab, { silent: true }),
  });

  const summary = useMemo(() => summarise(contacts, now), [contacts, now]);
  const visibleContacts = useMemo(() => (focus ? contacts.filter((contact) => matchesFocus(contact, focus, now)) : contacts), [contacts, focus, now]);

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

  // The card moves at once and the server is told afterwards. If the server refuses, the card goes back.
  async function moveContact(contact: PipelineContact, stage: PipelineStageItem, details?: LossDetails, undo = false) {
    if (!token) return;
    const patch = (changes: Partial<PipelineContact>) => {
      const update = (list: PipelineContact[]) => list.map((item) => (item.id === contact.id ? { ...item, ...changes } : item));
      setContacts(update);
      const entry = boardKey.current ? boardCache.get(boardKey.current) : undefined;
      if (entry) boardCache.set(boardKey.current!, { ...entry, contacts: update(entry.contacts) });
    };
    patch({ lead_stage: { stage_id: stage.id, stage_slug: stage.slug, stage_name: stage.label, changed_at: new Date().toISOString() } });
    setPendingMove(null);
    setMoveBusy(true);
    setMoveError("");
    try {
      const result = await setContactStage(token, contact.id, stage.id, details);
      if (result.sale_prompt) setSalePrompt({ id: contact.id, name: contact.name });
      if (result.quotation_prompt) setQuotationPrompt({ id: contact.id, name: contact.name });
      // The card already shows the new stage. The one other field a move changes is "Sale pending": on at Won
      // (no sale is made after this move yet), off anywhere else. So no reload of thousands of contacts per drop.
      patch({ sale_pending: stage.slug === "won" });
      // Say what happened. A stage can change by an accidental long-press, so offer Undo (back to the stage it left,
      // unless that stage asks for a reason, like Lost).
      const before = contact.lead_stage?.stage_id != null ? stages.find((s) => s.id === contact.lead_stage!.stage_id) : undefined;
      const who = contact.name || contact.phone;
      if (before && !REASON_SLUGS.has(before.slug) && !undo) {
        toast.success(`${who} moved to ${stage.label}.`, { action: { label: "Undo", onClick: () => void moveContact({ ...contact, lead_stage: { ...contact.lead_stage!, stage_id: stage.id, stage_slug: stage.slug, stage_name: stage.label } }, before, undefined, true) } });
      } else {
        toast.success(`${who} moved to ${stage.label}.`);
      }
    } catch (err) {
      patch({ lead_stage: contact.lead_stage, sale_pending: contact.sale_pending });
      const message = err instanceof ApiError ? err.message : "Could not move the contact. Try again.";
      setMoveError(message);
      toast.error(message);
    } finally {
      setMoveBusy(false);
    }
  }

  // Refs keep these two callbacks stable, so the memoised columns and cards do not re-render on every change.
  const contactsRef = useRef(contacts);
  useEffect(() => { contactsRef.current = contacts; });
  const moveRef = useRef(moveContact);
  useEffect(() => { moveRef.current = moveContact; });

  const handleDrop = useCallback((contactId: number, stage: PipelineStageItem) => {
    const contact = contactsRef.current.find((item) => item.id === contactId);
    if (!contact || contact.lead_stage?.stage_id === stage.id) return;
    if (REASON_SLUGS.has(stage.slug)) {
      setMoveError("");
      setPendingMove({ contact, stage });
      return;
    }
    void moveRef.current(contact, stage);
  }, [setMoveError, setPendingMove]);

  const openCard = useCallback((c: PipelineContact) => router.push(`/dashboard/contacts/${c.id}?from=deals`), [router]);

  const createSale = useCallback((c: PipelineContact) => router.push(`/dashboard/sales/new?contactId=${c.id}&source=pipeline`), [router]);

  // Source, branch and (for heads) owner sit in the Filter panel, as on the Contacts page.
  const filterGroups: FilterGroup[] = [
    { key: "source", label: "Lead source", value: filters.source, options: leadSources.map((item) => ({ value: String(item.id), label: item.name })) },
    { key: "branch", label: "Branch", value: filters.branch, options: branches.map((item) => ({ value: String(item.id), label: item.name })) },
    ...(canAssign ? [{
      key: "assignedTo",
      label: "Owner",
      value: filters.assignedTo,
      options: employees.filter((employee) => employee.is_active).map((employee) => ({ value: String(employee.id), label: employee.name })),
    }] : []),
  ];
  const setFilter = (key: string, value: string) => setFilters((current) => ({ ...current, [key as PanelKey]: value }));
  const clearPanel = () => setFilters((current) => ({ ...current, source: "", branch: "", assignedTo: "" }));
  const clearAll = () => { setFilters(NO_PIPELINE_FILTERS); setFocus(null); };
  const chips = filterGroups
    .filter((group) => group.value)
    .map((group) => ({ key: group.key, label: group.label, value: group.options.find((option) => option.value === group.value)?.label ?? group.value }));
  // The strip waits for the whole board, so its figures do not climb while pages arrive.
  const boardReady = !showSkeleton && boardTab === tab && !progress;

  return (
    // Phones: the page scrolls and the board has a fixed height under the summary. Wider: everything fits the screen.
    <div className="flex flex-col sm:h-full">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Deals</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="flex flex-col gap-4 px-4 py-4 sm:min-h-0 sm:flex-1 sm:px-7 sm:py-5">
        <DealSummaryStrip summary={boardReady ? summary : null} focus={focus} onFocusChange={setFocus} />

        <div className="shrink-0 rounded-card border border-navy-200/70 bg-white shadow-card">
          {/* Phone: type tabs, then search and Filter on one row, then the date range. From md up it is the wider toolbar. */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 sm:p-4 md:flex md:flex-col md:items-stretch md:gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="contents md:flex md:min-w-0 md:flex-row md:items-center md:gap-3">
              <div className="col-span-2 row-start-1 max-w-full overflow-x-auto md:col-auto md:row-auto">
                <SegmentedControl
                  label="Deal type"
                  value={tab}
                  onValueChange={(value) => setTab(value as PipelineTab)}
                  options={TABS.map((item) => ({
                    value: item.value,
                    label: (
                      <>
                        <span className="flex flex-col items-center py-0.5 leading-tight sm:flex-row sm:py-0">
                          {item.label}
                          {counts[item.value] !== undefined && (
                            <span aria-hidden="true" className={`text-xs tabular-nums sm:ml-1.5 ${tab === item.value ? "text-brand-700" : "text-navy-400"}`}>{counts[item.value]!.toLocaleString("en-IN")}</span>
                          )}
                        </span>
                      </>
                    ),
                  }))}
                />
              </div>
              <Input
                aria-label="Search deals"
                type="search"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                placeholder="Search deals"
                autoComplete="off"
                enterKeyHint="search"
                leading={<UiIcon name="search" className="size-4" />}
                wrapperClassName="w-full min-w-0 row-start-2 md:row-auto md:w-64 md:shrink-0"
              />
            </div>
            <div className="contents md:flex md:w-full md:items-center md:gap-2 xl:w-auto">
              {progress && (
                <span role="status" className="col-span-2 row-start-4 text-sm text-navy-500 md:col-auto md:row-auto md:mr-2">
                  Loading <span className="font-medium tabular-nums text-navy-900">{progress.loaded.toLocaleString("en-IN")}</span> of {progress.total.toLocaleString("en-IN")}…
                </span>
              )}
              <div className="col-span-2 row-start-3 min-w-0 md:contents">
                <DateRangePicker label="Created" bare from={filters.from} to={filters.to} onChange={(from, to) => setFilters((current) => ({ ...current, from, to }))} emptyLabel="Any date" className="min-w-0 flex-1 sm:w-auto sm:flex-none" />
              </div>
              <div className="col-start-2 row-start-2 md:col-auto md:row-auto"><ContactsFilterMenu title="Filter deals" groups={filterGroups} onChange={setFilter} onClear={clearPanel} /></div>
            </div>
          </div>

          {(chips.length > 0 || focus) && (
            <div className="flex flex-wrap items-center gap-2 border-t border-navy-100 bg-navy-50/50 px-4 py-2.5">
              {focus && (
                <button type="button" onClick={() => setFocus(null)} aria-label={`Show all deals, not only ${FOCUS_LABEL[focus].toLowerCase()}`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-warning-200 bg-warning-50 pl-3 pr-2 text-xs font-medium text-warning-600 transition-colors hover:bg-warning-200/60">
                  <span className="opacity-75">Only</span>
                  {FOCUS_LABEL[focus]}
                  <UiIcon name="close" className="size-3" />
                </button>
              )}
              {chips.map((chip) => (
                <button key={chip.key} type="button" onClick={() => setFilter(chip.key, "")} aria-label={`Remove ${chip.label} filter: ${chip.value}`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 pl-3 pr-2 text-xs font-medium text-brand-800 transition-colors hover:bg-brand-100">
                  <span className="text-brand-600">{chip.label}</span>
                  {chip.value}
                  <UiIcon name="close" className="size-3" />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="px-2 text-xs font-medium text-navy-500 transition-colors hover:text-navy-900">Clear all</button>
            </div>
          )}
        </div>

        <div className="flex h-[72svh] shrink-0 flex-col overflow-hidden sm:h-auto sm:min-h-0 sm:flex-1">
          {showSkeleton && (
            <div aria-busy="true" aria-label="Loading deals" className="flex h-full gap-3 overflow-hidden">
              {Array.from({ length: 5 }, (_, column) => (
                <div key={column} className="flex w-[272px] shrink-0 flex-col gap-2 rounded-card border border-navy-200/70 bg-navy-50/80 p-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-16" />
                  {Array.from({ length: 3 - (column % 2) }, (_, card) => <Skeleton key={card} className="h-28 w-full" />)}
                </div>
              ))}
            </div>
          )}

          {!showSkeleton && error && <ErrorState title="Couldn't load deals" description={error} onRetry={() => void load(tab)} />}

          {!showSkeleton && !error && focus && visibleContacts.length === 0 && stages.length > 0 && (
            <p className="pb-2 text-center text-sm text-navy-500">
              No {FOCUS_LABEL[focus].toLowerCase()} deals here. <button type="button" onClick={() => setFocus(null)} className="font-medium text-brand-700 hover:underline">Show all deals</button>
            </p>
          )}
          {!showSkeleton && !error && !focus && hasFilters && contacts.length === 0 && stages.length > 0 && (
            <p className="pb-2 text-center text-sm text-navy-500">No deals match these filters.</p>
          )}

          {!showSkeleton && stages.length > 0 && (
            <PipelineBoard
              stages={stages}
              contacts={visibleContacts}
              now={now}
              openCents={summary.openCents}
              onCardClick={openCard}
              onDropContact={handleDrop}
              onCreateSale={createSale}
            />
          )}

          {!showSkeleton && !error && stages.length === 0 && (
            <EmptyState title="No stages yet" description="An admin can add the deal stages in Settings." />
          )}
        </div>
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
