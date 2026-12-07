"use client";

import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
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
import { KIND_LABELS, PAGE_SIZE, TYPE_TABS, typeTone, type Contact } from "@/features/contacts/utils";

// Contacts design: purple accent, pastel avatars and a 1px-border table card.
const ACCENT_BUTTON = "bg-[#0E4D3A] text-white transition-colors hover:bg-[#0E4D3A]";
// Soft shadow on the pinned Action column's left edge, so it reads as sitting on top of the scrolling columns.
const STICKY_EDGE = "shadow-[-8px_0_8px_-8px_rgba(16,24,40,0.18)]";
const AVATAR_TONES = ["bg-[#E7F5EE] text-[#0E4D3A]", "bg-[#E0F2FE] text-[#0B6AA8]", "bg-[#DCFCE7] text-[#167A44]", "bg-[#FEF3C7] text-[#9A6200]", "bg-[#FCE7F3] text-[#A8326E]"];
const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

const initialOf = (contact: Contact) => (contact.name || contact.phone).charAt(0).toUpperCase();
const avatarTone = (contact: Contact) => AVATAR_TONES[contact.id % AVATAR_TONES.length];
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
    onChanged: loadContacts,
  });
  const { openEditor, openDetail, removeContact } = actions;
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
  const submitSearch = (event: FormEvent<HTMLFormElement>) => event.preventDefault();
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
  const tableColumns = ["Contact", "Contact Type", "Contact Number", "Branch", "Location", "Source", "Stage", ...(canAssign ? ["Created by", "Assigned to"] : [])];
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

  return (
    <div className="flex min-h-full flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Contacts</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          {/* Import / export / bulk assign gated by role + fine-grained permission. */}
          {(canImportContacts || canExportContacts) && <ContactsMoreMenu onImport={canImportContacts ? () => setIoDialog("import") : undefined} onExport={canExportContacts ? () => setIoDialog("export") : undefined} />}
          {canAssignContacts && (
            <button
              type="button"
              onClick={() => setIsBulkAssignOpen(true)}
              aria-label="Bulk assign contacts"
              className="inline-flex h-10 items-center gap-1.5 rounded-[8px] border border-[#0E4D3A] px-3 text-sm font-medium text-[#0E4D3A] hover:bg-[#0E4D3A]/5 transition-colors sm:px-4"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span className="hidden sm:inline">Bulk Assign</span>
            </button>
          )}
          {canCreateContact && <button type="button" aria-label="Add Contact" onClick={() => openEditor(undefined, filters.type || undefined)} className={`inline-flex h-10 items-center gap-2 rounded-[8px] px-3 text-sm font-semibold sm:px-4 ${ACCENT_BUTTON}`}>
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            <span className="hidden sm:inline" aria-hidden="true">Add Contact</span>
          </button>}
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <section aria-label="Contact list" className="flex flex-col rounded-[14px] border border-[#E7E7EA] bg-white">
          {/* Toolbar: type tabs, search and filters */}
          <div className="flex flex-col gap-3 border-b border-[#EFEFF2] p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex w-full min-w-0 flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <div role="tablist" aria-label="Contact type" className="flex w-full max-w-full gap-0.5 overflow-x-auto rounded-[9px] bg-[#F3F3F5] p-[3px] sm:w-fit">
                {TYPE_TABS.map((tab) => {
                  const active = filters.type === tab.value;
                  return (
                    <button
                      key={tab.value || "all"}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => changeType(tab.value)}
                      className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-3 text-sm leading-none transition-colors sm:px-3.5 ${active ? "bg-white font-semibold text-[#1A1C21] shadow-sm" : "font-medium text-[#5F6473] hover:text-[#1A1C21]"}`}
                    >
                      {tab.label}
                      <span className={`text-xs font-medium leading-none tabular-nums ${active ? "text-[#0E4D3A]" : "text-[#8A8F9C]"}`}>{(typeCounts[tab.value] ?? 0).toLocaleString()}</span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={submitSearch} className="relative flex w-full sm:w-auto">
                <label className="sr-only" htmlFor="contact-search">Search contacts</label>
                <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8F9C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.75" cy="10.75" r="6.25" /><path d="m16 16 4.25 4.25" /></svg>
                <input
                  id="contact-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name or phone…"
                  className={`h-[38px] w-full rounded-[8px] border border-[#E1E1E6] bg-white pl-9 text-sm text-[#1A1C21] outline-none focus:outline-2 focus:outline-[#7EE2A8] sm:w-[260px] ${search ? "pr-9" : "pr-3"}`}
                />
                {search && (
                  <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#8A8F9C] hover:text-[#1A1C21]">
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
                  </button>
                )}
              </form>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap">
              {/* Same from-to picker as the Leads page. Shown to every role: staff see only their own contacts, and the range applies within that. */}
              <DateRangePicker
                label="Created" bare
                from={filters.createdFrom} to={filters.createdTo}
                onChange={setDateRange}
                emptyLabel="All time"
                className="w-auto"
              />
              <ContactsSortMenu value={sort} onChange={changeSort} />
              <ContactsFilterMenu groups={allFilterGroups} onChange={changeFilter} onClear={clearFilters} />
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-[#EFEFF2] px-4 py-3">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => changeFilter(chip.key, "")}
                  aria-label={`Remove ${chip.label} filter: ${chip.value}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#E7F5EE] pl-3 pr-2 text-xs font-semibold text-[#0E4D3A] transition-colors hover:bg-[#D3EEDF]"
                >
                  <span className="font-medium text-[#2F8F6A]">{chip.label}</span>
                  {chip.value}
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              ))}
              <button type="button" onClick={clearFilters} className="px-2 text-xs font-semibold text-[#6B7080] transition-colors hover:text-[#1A1C21]">Clear all</button>
            </div>
          )}

          {/* overflow-hidden is here (not on the section) so the filter dropdown above can escape the card boundary */}
          <div className="overflow-hidden rounded-b-[14px]">
          {error ? (
            <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              </span>
              <h2 className="mt-4 text-[15px] font-bold tracking-tight text-[#1A1C21]">Unable to load contacts</h2>
              <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#6B7080]">{error}</p>
              <button type="button" onClick={() => void loadContacts()} className="mt-5 inline-flex h-9 items-center justify-center rounded-lg border border-[#E1E1E6] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5]">Try again</button>
            </div>
          ) : isLoading ? (
            <div aria-busy="true" aria-label="Loading contacts" className="animate-pulse divide-y divide-[#EFEFF2]">
              {Array.from({ length: PAGE_SIZE }, (_, row) => (
                <div key={row} className="flex items-center gap-4 px-4 py-4">
                  <span className="h-8 w-8 shrink-0 rounded-full bg-[#ECECF0]" />
                  <span className="h-3.5 w-32 rounded bg-[#ECECF0]" />
                  <span className="hidden h-3.5 w-20 rounded bg-[#F3F3F5] md:block" />
                  <span className="hidden h-3.5 w-28 rounded bg-[#F3F3F5] lg:block" />
                  <span className="ml-auto h-5 w-20 rounded-full bg-[#F3F3F5]" />
                </div>
              ))}
            </div>
          ) : contacts.length === 0 ? (
            <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7F5EE] text-[#0E4D3A]">
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19" /><circle cx="10" cy="8" r="3.25" /><path d="M17.5 11.5h3M19 10v3" /></svg>
              </span>
              <h2 className="mt-4 text-[15px] font-bold tracking-tight text-[#1A1C21]">
                {genuinelyEmpty ? (emptyTypeLabel ? `No ${emptyTypeLabel.toLowerCase()} contacts yet` : "No contacts yet") : "No matches found"}
              </h2>
              <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#6B7080]">
                {genuinelyEmpty
                  ? (emptyTypeLabel ? `Add your first ${emptyTypeLabel.toLowerCase()} contact to get started.` : "Add your first contact to start building the pipeline.")
                  : "Try a different search term or adjust your filters."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {genuinelyEmpty
                  ? <button type="button" onClick={() => openEditor(undefined, filters.type || undefined)} className={`inline-flex h-9 items-center justify-center rounded-lg px-4 text-[13px] font-semibold ${ACCENT_BUTTON}`}>Add your first contact</button>
                  : <button type="button" onClick={clearSearchAndFilters} className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E1E1E6] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5]">Clear filters</button>}
              </div>
            </div>
          ) : (
            <>
              {/* Wide desktop: the monitoring table. Phones and tablets use the cards below. */}
              <div className="hidden overflow-x-auto xl:block">
                <table className="w-full min-w-[1180px] border-collapse text-sm">
                  <thead className="bg-[#F7F7F9] text-left text-[13px] font-medium text-[#4B5060]">
                    <tr>
                      {tableColumns.map((column) => (
                        <th key={column} scope="col" className="px-3 py-3 font-medium whitespace-nowrap">{column}</th>
                      ))}
                      {/* Action stays pinned to the right edge while the table scrolls sideways. */}
                      <th scope="col" className={`sticky right-0 z-10 bg-[#F7F7F9] px-4 py-3 text-center font-medium ${STICKY_EDGE}`}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contacts.map((contact) => {
                      return (
                        <tr key={contact.id} onClick={() => openDetail(contact)} className="group cursor-pointer border-t border-[#EFEFF2] transition-colors hover:bg-[#FAFAFB] [&_td]:py-3.5">
                          <td className="px-3">
                            <div className="flex items-center gap-2.5">
                              <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${avatarTone(contact)}`}>{initialOf(contact)}</span>
                              <span className={`whitespace-nowrap font-semibold ${contact.name ? "text-[#1A1C21]" : "italic text-[#6B7080]"}`}>{contact.name || "Unnamed contact"}</span>
                            </div>
                          </td>
                          <td className="px-3">
                            <span className={`inline-block rounded-[6px] px-2.5 py-[3px] text-xs font-semibold ${typeTone(contact)}`}>{KIND_LABELS[contact.kind] ?? contact.kind}</span>
                          </td>
                          <td className="whitespace-nowrap px-3 tabular-nums text-[#1A1C21]">{contact.phone}</td>
                          <td className="whitespace-nowrap px-3 capitalize text-[#3A3E4A]">{contact.branch || <span className="text-[#B4B8C2]">—</span>}</td>
                          <td className="px-3 text-[#6B7080]">
                            <span className="block max-w-[10rem] truncate">{contact.district || <span className="text-[#B4B8C2]">—</span>}</span>
                          </td>
                          <td className="whitespace-nowrap px-3 text-[#6B7080]">{contact.source || <span className="text-[#B4B8C2]">—</span>}</td>
                          <td className="whitespace-nowrap px-3 text-[#1A1C21] capitalize">{contact.stage ? contact.stage.replaceAll("_", " ") : <span className="text-[#B4B8C2]">—</span>}</td>
                          {canAssign && (
                            <td className="px-3 text-[#3A3E4A]">
                              {contact.createdBy ? (
                                <span className="block whitespace-nowrap">{contact.createdBy}</span>
                              ) : <span className="text-[#B4B8C2]">—</span>}
                            </td>
                          )}
                          {canAssign && (
                            <td className="whitespace-nowrap px-3 text-[#3A3E4A]">
                              {contact.assignedTo || <span className="text-[#8A8F9C]">Unassigned</span>}
                            </td>
                          )}
                          <td className={`sticky right-0 z-10 bg-white px-4 text-center transition-colors group-hover:bg-[#FAFAFB] ${STICKY_EDGE}`} onClick={(event) => event.stopPropagation()}>
                            {rowMenu(contact)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:hidden">
                {contacts.map((contact) => (
                  <article key={contact.id} className="relative rounded-xl border border-[#E7E7EA] bg-white transition-colors hover:border-[#7EE2A8]">
                    <button type="button" onClick={() => openDetail(contact)} className="block w-full rounded-xl p-4 text-left focus-visible:outline-2 focus-visible:outline-[#0E4D3A]">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${avatarTone(contact)}`}>{initialOf(contact)}</span>
                        <div className="min-w-0 flex-1 pr-9">
                          <h3 className={`truncate text-[14px] font-semibold leading-snug ${contact.name ? "text-[#1A1C21]" : "italic text-[#6B7080]"}`}>{contact.name || "Unnamed contact"}</h3>
                          <p className="mt-0.5 text-[12px] font-medium text-[#6B7080]">{contact.phone}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${typeTone(contact)}`}>{KIND_LABELS[contact.kind] ?? contact.kind}</span>
                      </div>
                      <div className="mt-3 space-y-1.5 text-[12px] text-[#6B7080]">
                        {contact.branch && <p className="truncate capitalize font-medium text-[#3A3E4A]">{contact.branch}</p>}
                        <p className="truncate">{contact.address || contact.district || <span className="text-[#B4B8C2]">Location not added</span>}</p>
                        {contact.source && <p className="truncate">{contact.source}</p>}
                        {canAssign && contact.createdBy && <p className="truncate">Created by {contact.createdBy}</p>}
                        {canAssign && <p className="truncate">Assigned to {contact.assignedTo || "nobody"}</p>}
                      </div>
                      <div className="mt-3 border-t border-[#EFEFF2] pt-2.5 text-[11px] font-medium text-[#8A8F9C]">
                        {DATE_FORMAT.format(new Date(contact.createdAt))}
                      </div>
                    </button>
                    <div className="absolute right-3 top-3.5">{rowMenu(contact)}</div>
                  </article>
                ))}
              </div>
            </>
          )}

          {!error && !isLoading && total > 0 && (
            <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEFF2] px-3 py-3 sm:px-4 sm:py-3.5" aria-label="Contacts pagination">
              <p className="text-sm text-[#3A3E4A]">Showing {rangeStart} to {rangeEnd} of {total.toLocaleString()} contacts</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => goToPage(page - 1)} disabled={page === 1} className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#E1E1E6] bg-white px-3 text-[13px] font-medium text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:cursor-not-allowed disabled:opacity-40">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
                  Previous
                </button>
                {pageItems(page, totalPages).map((item, index) => item === "…"
                  ? <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-[#8A8F9C]">…</span>
                  : (
                    <button key={item} type="button" onClick={() => goToPage(item)} aria-current={item === page ? "page" : undefined}
                      className={`flex h-9 w-9 items-center justify-center rounded-[8px] text-[13px] transition-colors ${item === page ? `${ACCENT_BUTTON} font-semibold` : "text-[#4B5060] hover:bg-[#F3F3F5]"}`}>
                      {item}
                    </button>
                  ))}
                <button type="button" onClick={() => goToPage(page + 1)} disabled={page === totalPages} className={`inline-flex h-9 items-center gap-1.5 rounded-[8px] px-3.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${ACCENT_BUTTON}`}>
                  Next
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
              </div>
            </nav>
          )}
          </div>
        </section>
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
      {ioDialog === "import" && <ContactImportModal leadSources={leadSources} onClose={() => setIoDialog(null)} onImported={() => { setPage(1); void loadContacts(); }} />}
      <ContactsBulkAssignModal
        isOpen={isBulkAssignOpen}
        onClose={() => setIsBulkAssignOpen(false)}
        onDone={() => { setPage(1); void loadContacts(); }}
      />
    </div>
  );
}
