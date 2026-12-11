"use client";

import { Phone, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import type { FilterGroup } from "@/components/FilterPanel";
import DateRangePicker from "@/components/DateRangePicker";
import ContactExportModal from "@/features/contacts/components/ContactExportModal";
import ContactImportModal from "@/features/contacts/components/ContactImportModal";
import ContactRowMenu from "@/features/contacts/components/ContactRowMenu";
import ContactsMoreMenu from "@/features/contacts/components/ContactsMoreMenu";
import ContactsFilterMenu from "@/features/contacts/components/ContactsFilterMenu";
import ContactsSortMenu from "@/features/contacts/components/ContactsSortMenu";
import ContactsBulkAssignModal from "@/features/contacts/components/BulkAssignModal";
import ContactDialogs from "@/features/contacts/components/ContactDialogs";
import { ContactSummaryStrip } from "@/features/contacts/components/ContactSummaryStrip";
import LeadActivityLogModal from "@/features/leads/components/LeadActivityLogModal";
import LeadFollowupModal from "@/features/leads/components/LeadFollowupModal";
import { useFollowupSettings } from "@/features/settings/hooks/useFollowupSettings";
import { isLeadHead } from "@/lib/shared/roles";
import { useCanDo } from "@/hooks/usePermission";
import { useContactLookups } from "@/features/contacts/hooks/useContactLookups";
import { useContactsList } from "@/features/contacts/hooks/useContactsList";
import { useContactActions } from "@/features/contacts/hooks/useContactActions";
import { useAuth } from "@/context/AuthContext";
import { type ApiContactType } from "@/features/contacts/api/contacts";
import { KIND_LABELS, PAGE_SIZE, TYPE_TABS, type Contact } from "@/features/contacts/utils";
import { Button, Card, PersonChip, EmptyState, ErrorState, Input, SegmentedControl, Skeleton, StatusPill, Table, TableWrap, Td, Th, THead, Tr, UiIcon, type StatusTone } from "@/components/ui";

const KIND_TONE: Record<string, StatusTone> = { consumer: "info", partner: "brand", dealer: "warning" };
const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

const initialOf = (contact: Contact) => (contact.name || contact.phone).charAt(0).toUpperCase();
// Page buttons with ellipses (1 2 3 … 57), so long lists keep a short pager.
function pageItems(page: number, totalPages: number): (number | "…")[] {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const items: (number | "…")[] = [1];
  if (page > 3) items.push("…");
  for (let current = Math.max(2, page - 1); current <= Math.min(totalPages - 1, page + 1); current += 1) items.push(current);
  if (page < totalPages - 2) items.push("…");
  items.push(totalPages);
  return items;
}

/** Contacts screen: layout and derived options. State and API calls live in the contacts hooks. */
export default function ContactsView() {
  const lookups = useContactLookups();
  const { leadSources, partnerTypes, districtNames, employees, canAssign } = lookups;
  const {
    contacts, total, totalPages, typeCounts, page, setPage, search, setSearch, submittedSearch, filters, hasFilters, sort,
    isLoading, error, loadContacts, changeFilter, changeType, setDateRange, changeSort, clearFilters, clearSearchAndFilters,
  } = useContactsList();
  const actions = useContactActions({
    leadSources, consumerFields: lookups.consumerFields, partnerFields: lookups.partnerFields,
    onChanged: () => { void loadContacts(); setSummaryKey((k) => k + 1); },
  });
  const { openEditor, openDetail, removeContact } = actions;
  // Bumped after a contact changes, so the summary strip refetches its counts.
  const [summaryKey, setSummaryKey] = useState(0);
  const { user } = useAuth();
  // Same rule as the Leads page: only admin and manager get import, export and bulk assign.
  const canManage = isLeadHead(user);
  const can = useCanDo();
  const canExportContacts = canManage && can("contacts", "export");
  const canImportContacts = canManage && can("contacts", "import");
  const canAssignContacts = canManage && can("contacts", "assign");
  const canCreateContact = can("contacts", "create");
  const [ioDialog, setIoDialog] = useState<"import" | "export" | null>(null);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  // Popups opened from a row menu, without opening the contact first.
  const [activityContact, setActivityContact] = useState<Contact | null>(null);
  const [followupContact, setFollowupContact] = useState<Contact | null>(null);
  const { settings: followupSettings } = useFollowupSettings();
  const canCreateFollowup = isLeadHead(user) || followupSettings.allow_staff_create_followup;
  const canDelete = isLeadHead(user);
  const goToPage = (next: number) => { setPage(next); };

  const employeeFilterOptions = useMemo(() => employees.map((employee) => ({ value: String(employee.id), label: employee.name })), [employees]);
  const filterGroups: FilterGroup[] = [
    { key: "source", label: "Lead source", value: filters.source, options: leadSources.map((item) => ({ value: String(item.id), label: item.name })) },
    { key: "district", label: "District", value: filters.district, options: districtNames.map((name) => ({ value: name, label: name })) },
    // Only admins and managers can read the employee list, so only they get the people filters.
    ...(canAssign ? [
      { key: "assignedTo", label: "Assigned to", value: filters.assignedTo, options: employeeFilterOptions },
      { key: "createdBy", label: "Created by", value: filters.createdBy, options: employeeFilterOptions },
    ] : []),
  ];

  // Type is a tab, so the panel holds the rest; partner type only appears for partners.
  const allFilterGroups: FilterGroup[] = [
    ...filterGroups,
    ...(filters.type === "partner" ? [{ key: "partnerType", label: "Partner type", value: filters.partnerType, options: partnerTypes }] : []),
  ];
  const activeChips = allFilterGroups
    .filter((group) => group.value)
    .map((group) => ({ key: group.key, label: group.label, value: group.options.find((option) => option.value === group.value)?.label ?? group.value }));

  // Created by / Assigned to are admin and manager columns, so they only show once the employee list loads.
  // Five columns, each one idea: who, where they are in the pipeline, where they are and came from, who owns them, when added.
  const tableColumns = ["Contact", "Stage", "Location", ...(canAssign ? ["Owner"] : []), "Added"];
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);
  const hasNonTypeFilters = Object.entries(filters).some(([k, v]) => k !== "type" && Boolean(v));
  const genuinelyEmpty = (typeCounts[filters.type || ""] ?? -1) === 0 && !submittedSearch && !hasNonTypeFilters;
  const emptyTypeLabel = filters.type ? (KIND_LABELS[filters.type] ?? filters.type) : "";

  const rowMenu = (contact: Contact) => (
    <ContactRowMenu
      label={contact.name || contact.phone}
      onEdit={() => openEditor(contact)}
      onActivityLog={() => setActivityContact(contact)}
      onFollowup={canCreateFollowup ? () => setFollowupContact(contact) : undefined}
      onDelete={canDelete ? () => removeContact(contact) : undefined}
    />
  );

  const kindPill = (contact: Contact) => <StatusPill tone={KIND_TONE[contact.kind] ?? "neutral"} dot={false}>{KIND_LABELS[contact.kind] ?? contact.kind}</StatusPill>;
  const callLink = (contact: Contact) => contact.phone ? (
    <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${contact.name || contact.phone}`} title="Call" className="inline-flex size-9 items-center justify-center rounded-control text-navy-500 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:size-8">
      <Phone aria-hidden="true" className="size-4" />
    </a>
  ) : null;
  // Stage as a pill whose colour says how far along: won green, lost red, negotiating and quoted amber, early stages blue, not started grey.
  const stagePill = (contact: Contact) => {
    if (!contact.stage) return <span className="text-[13px] text-navy-400">Not started</span>;
    const tone: StatusTone = contact.stage === "won" || contact.stage === "repeat_customer" ? "success"
      : contact.stage === "lost" ? "danger"
      : contact.stage === "negotiating" || contact.stage === "quoted" ? "warning"
      : contact.stage === "new_lead" ? "neutral" : "info";
    return <StatusPill tone={tone} className="capitalize">{contact.stage.replaceAll("_", " ")}</StatusPill>;
  };
  const avatar = (contact: Contact, size = "size-9") => <span aria-hidden="true" className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-brand-50 text-[13px] font-semibold text-brand-700 ring-1 ring-brand-100`}>{initialOf(contact)}</span>;
  const nameText = (contact: Contact) => <span className={`font-medium ${contact.name ? "text-navy-900" : "italic text-navy-500"}`}>{contact.name || "Unnamed contact"}</span>;

  return (
    <div className="flex min-h-full flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Contacts</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        {/* Page actions live here, not in the top bar: the top bar is for search, alerts and the account on every page. */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-navy-500">
            {isLoading && !total ? "Loading contacts…" : hasFilters || submittedSearch ? <><span className="font-medium text-navy-800">{total.toLocaleString()}</span> matching contacts</> : <><span className="font-medium text-navy-800">{(typeCounts[""] ?? total).toLocaleString()}</span> contacts across consumers, partners and dealers</>}
          </p>
          <div className="flex items-center gap-2">
            {(canImportContacts || canExportContacts || canAssignContacts) && (
              <ContactsMoreMenu
                onImport={canImportContacts ? () => setIoDialog("import") : undefined}
                onExport={canExportContacts ? () => setIoDialog("export") : undefined}
                onBulkAssign={canAssignContacts ? () => setIsBulkAssignOpen(true) : undefined}
              />
            )}
            {canCreateContact && (
              <Button variant="primary" onClick={() => openEditor(undefined, filters.type || undefined)} leadingIcon={<svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>}>Add contact</Button>
            )}
          </div>
        </div>
        <ContactSummaryStrip reloadKey={summaryKey} showUnassigned={canAssign} />

        <Card padded={false} accent className="flex flex-col overflow-visible">
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center">
              <div className="max-w-full overflow-x-auto">
                <SegmentedControl
                  label="Contact type"
                  value={filters.type}
                  onValueChange={changeType}
                  options={TYPE_TABS.map((tab) => ({ value: tab.value, label: <>{tab.label}<span className={`ml-1.5 text-xs tabular-nums ${filters.type === tab.value ? "text-brand-700" : "text-navy-400"}`}>{(typeCounts[tab.value] ?? 0).toLocaleString()}</span></> }))}
                />
              </div>
              <Input
                aria-label="Search contacts"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or phone…"
                leading={<UiIcon name="search" className="size-4" />}
                trailing={search ? <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="rounded-md p-1 text-navy-400 hover:text-navy-800"><UiIcon name="close" className="size-3.5" /></button> : undefined}
                wrapperClassName="w-full md:w-64"
              />
            </div>

            <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto xl:flex-nowrap">
              <DateRangePicker label="Created" bare from={filters.createdFrom} to={filters.createdTo} onChange={setDateRange} emptyLabel="All time" className="w-full sm:w-auto" />
              <ContactsSortMenu value={sort} onChange={changeSort} />
              <ContactsFilterMenu groups={allFilterGroups} onChange={changeFilter} onClear={clearFilters} />
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-navy-100 bg-navy-50/50 px-4 py-2.5">
              {activeChips.map((chip) => (
                <button key={chip.key} type="button" onClick={() => changeFilter(chip.key, "")} aria-label={`Remove ${chip.label} filter: ${chip.value}`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 pl-3 pr-2 text-xs font-medium text-brand-800 transition-colors hover:bg-brand-100">
                  <span className="text-brand-600">{chip.label}</span>
                  {chip.value}
                  <UiIcon name="close" className="size-3" />
                </button>
              ))}
              <button type="button" onClick={clearFilters} className="px-2 text-xs font-medium text-navy-500 transition-colors hover:text-navy-900">Clear all</button>
            </div>
          )}

          <div className="overflow-hidden rounded-b-card">
            {error ? (
              <div className="p-4"><ErrorState title="Unable to load contacts" description={error} onRetry={() => void loadContacts()} /></div>
            ) : isLoading && contacts.length === 0 ? (
              <div aria-busy="true" aria-label="Loading contacts" className="divide-y divide-navy-100">
                {Array.from({ length: PAGE_SIZE }, (_, row) => (
                  <div key={row} className="flex items-center gap-4 px-5 py-3.5">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="ml-auto hidden h-3.5 w-24 md:block" />
                    <Skeleton className="hidden h-3.5 w-28 lg:block" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </div>
                ))}
              </div>
            ) : contacts.length === 0 ? (
              <EmptyState
                icon="inbox"
                title={genuinelyEmpty ? (emptyTypeLabel ? `No ${emptyTypeLabel.toLowerCase()} contacts yet` : "No contacts yet") : "No matches found"}
                description={genuinelyEmpty ? (emptyTypeLabel ? `Add your first ${emptyTypeLabel.toLowerCase()} contact to get started.` : "Add your first contact to start building your deals.") : "Try a different search term or adjust your filters."}
                action={genuinelyEmpty
                  ? (canCreateContact ? <Button variant="primary" onClick={() => openEditor(undefined, filters.type || undefined)} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>Add your first contact</Button> : undefined)
                  : <Button onClick={clearSearchAndFilters}>Clear filters</Button>}
              />
            ) : (
              <>
                <TableWrap className="hidden lg:block">
                  <Table className="min-w-[860px]">
                    <THead>
                      <tr>
                        {tableColumns.map((column) => <Th key={column}>{column}</Th>)}
                        <Th className="w-px"><span className="sr-only">Actions</span></Th>
                      </tr>
                    </THead>
                    <tbody>
                      {contacts.map((contact) => (
                        <Tr key={contact.id} interactive onClick={() => openDetail(contact)} className="group">
                          <Td className="py-3">
                            <div className="flex items-center gap-3">
                              {avatar(contact)}
                              <div className="min-w-0">
                                <span className="block max-w-[16rem] truncate">{nameText(contact)}</span>
                                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-navy-500">
                                  <span className="tabular-nums">{contact.phone}</span>
                                  {kindPill(contact)}
                                </span>
                              </div>
                            </div>
                          </Td>
                          <Td>{stagePill(contact)}</Td>
                          <Td className="py-3">
                            <span className="block max-w-[13rem] truncate capitalize text-navy-800">{[contact.branch, contact.district].filter(Boolean).join(", ") || <span className="normal-case text-navy-400">No location</span>}</span>
                            <span className="block max-w-[13rem] truncate text-xs text-navy-500">{contact.source || "No source"}</span>
                          </Td>
                          {canAssign && <Td><PersonChip name={contact.assignedTo} /></Td>}
                          <Td className="py-3">
                            <span className="block whitespace-nowrap text-[13px] tabular-nums text-navy-800">{DATE_FORMAT.format(new Date(contact.createdAt))}</span>
                            {contact.createdBy && <span className="block max-w-[9rem] truncate text-xs text-navy-500">by {contact.createdBy}</span>}
                          </Td>
                          <Td align="right" className="w-px py-1.5" onClick={(event) => event.stopPropagation()}>
                            <div className="flex items-center justify-end gap-0.5">{callLink(contact)}{rowMenu(contact)}</div>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>

                <ul className="m-0 grid list-none grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:hidden">
                  {contacts.map((contact) => (
                    <li key={contact.id} className="relative rounded-card border border-navy-200/70 bg-white shadow-card transition-[border-color,box-shadow] hover:border-brand-200 hover:shadow-glass">
                      <button type="button" onClick={() => openDetail(contact)} className="block w-full rounded-card p-4 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
                        <div className="flex items-center gap-3">
                          {avatar(contact, "size-10")}
                          <div className="min-w-0 flex-1 pr-16">
                            <h3 className="truncate text-sm leading-snug">{nameText(contact)}</h3>
                            <p className="mt-0.5 text-xs tabular-nums text-navy-500">{contact.phone}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {kindPill(contact)}
                          {contact.stage && stagePill(contact)}
                        </div>
                        <div className="mt-3 space-y-1 text-xs text-navy-500">
                          {contact.branch && <p className="truncate font-medium capitalize text-navy-700">{contact.branch}</p>}
                          <p className="truncate">{contact.address || contact.district || <span className="text-navy-300">Location not added</span>}</p>
                          {contact.source && <p className="truncate">{contact.source}</p>}
                          {canAssign && <p className="truncate">Assigned to {contact.assignedTo || "nobody"}</p>}
                        </div>
                        <p className="mt-3 border-t border-navy-100 pt-2.5 text-[11px] text-navy-400">{DATE_FORMAT.format(new Date(contact.createdAt))}</p>
                      </button>
                      <div className="absolute right-2 top-3 flex items-center">{callLink(contact)}{rowMenu(contact)}</div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {!error && !isLoading && total > 0 && (
              <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5" aria-label="Contacts pagination">
                <p className="text-sm text-navy-500">Showing <span className="font-medium text-navy-800">{rangeStart}–{rangeEnd}</span> of <span className="font-medium text-navy-800">{total.toLocaleString()}</span> contacts</p>
                <div className="flex items-center gap-1 rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60">
                  <button type="button" onClick={() => goToPage(page - 1)} disabled={page === 1} aria-label="Previous page"
                    className="flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8">
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                  </button>
                  {pageItems(page, totalPages).map((item, index) => item === "…"
                    ? <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-navy-400">…</span>
                    : (
                      <button key={item} type="button" onClick={() => goToPage(item)} aria-current={item === page ? "page" : undefined} aria-label={`Page ${item}`}
                        className={`flex size-9 items-center justify-center rounded-[10px] text-[13px] tabular-nums transition-colors sm:size-8 ${item === page ? "bg-brand-gradient font-semibold text-white shadow-brand" : "text-navy-600 hover:bg-white hover:text-navy-900 hover:shadow-card"}`}>
                        {item}
                      </button>
                    ))}
                  <button type="button" onClick={() => goToPage(page + 1)} disabled={page === totalPages} aria-label="Next page"
                    className="flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8">
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                  </button>
                </div>
              </nav>
            )}
          </div>
        </Card>
      </div>

      {activityContact && (
        <LeadActivityLogModal
          contactId={activityContact.id}
          contactName={activityContact.name || activityContact.phone}
          onSaved={() => setActivityContact(null)}
          onCancel={() => setActivityContact(null)}
        />
      )}
      {followupContact && (
        <LeadFollowupModal
          contactId={followupContact.id}
          contactName={followupContact.name || followupContact.phone}
          onSaved={() => setFollowupContact(null)}
          onCancel={() => setFollowupContact(null)}
        />
      )}


      <ContactDialogs actions={actions} lookups={lookups} />

      {ioDialog === "export" && (
        <ContactExportModal leadSources={leadSources} onClose={() => setIoDialog(null)}
          initial={{
            contact_type: (filters.type || undefined) as ApiContactType | undefined,
            partner_type: filters.type === "partner" ? filters.partnerType || undefined : undefined,
            lead_source_id: filters.source ? Number(filters.source) : undefined,
            district: filters.district || undefined,
            assigned_to: filters.assignedTo ? Number(filters.assignedTo) : undefined,
            created_by: filters.createdBy ? Number(filters.createdBy) : undefined,
            created_from: filters.createdFrom || undefined,
            created_to: filters.createdTo || undefined,
            search: submittedSearch || undefined,
          }}
          extraFilterCount={[filters.partnerType && filters.type === "partner", filters.district, filters.assignedTo, filters.createdBy, filters.createdFrom || filters.createdTo ? "date" : "", submittedSearch].filter(Boolean).length} />
      )}
      {ioDialog === "import" && <ContactImportModal leadSources={leadSources} onClose={() => setIoDialog(null)} onImported={() => { setPage(1); void loadContacts(); setSummaryKey((k) => k + 1); }} />}
      <ContactsBulkAssignModal
        isOpen={isBulkAssignOpen}
        onClose={() => setIsBulkAssignOpen(false)}
        onDone={() => { setPage(1); void loadContacts(); setSummaryKey((k) => k + 1); }}
      />
    </div>
  );
}
