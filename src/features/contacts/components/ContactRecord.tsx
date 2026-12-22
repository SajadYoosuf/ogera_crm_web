"use client";

/**
 * ContactRecord — the body of a contact's page (/dashboard/contacts/{id}), in the same shape as the quote
 * and sale pages: a dark band with who they are, how to reach them and their deal stage (click a stage to
 * move them), then the work on the left (history, activity, follow-ups, quotations, purchases) and the
 * next step, details and products of interest on the right.
 */

import { CalendarClock, CalendarPlus, NotebookPen, Pencil, Phone, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { Button, toast, ON_DARK_BUTTON, PersonChip, RECORD_BAND, RecordFacts, RecordPanel, Tabs, Tooltip, buttonClass, cn, type TabItem } from "@/components/ui";
import { KIND_LABELS, type Contact } from "@/features/contacts/utils";
import { isLeadHead } from "@/lib/shared/roles";
import { useFollowupSettings } from "@/features/settings/hooks/useFollowupSettings";
import { FollowupCard, formatDateTime, typeLabel } from "@/features/leads/components/FollowupCard";
import LeadActivityLogModal from "@/features/leads/components/LeadActivityLogModal";
import LeadFollowupModal from "@/features/leads/components/LeadFollowupModal";
import { SpinnerRow } from "@/components/Spinner";
import { deleteContactInteraction, listContactInteractions } from "@/features/contacts/api/contactInteractions";
import type { Interaction } from "@/lib/api/interactions";
import ContactPipelineBar from "@/features/contacts/components/ContactPipelineBar";
import ContactTimeline from "@/features/contacts/components/ContactTimeline";
import ContactProductsSection from "@/features/contacts/components/ContactProductsSection";
import WhatsAppButton from "@/features/leads/components/WhatsAppButton";
import ContactSalesTab from "@/features/contacts/components/ContactSalesTab";
import { QuotationList } from "@/features/quotations/components/QuotationList";

export type ContactTab = "history" | "activity" | "followups" | "quotations" | "purchases";
type Tab = ContactTab;

type Props = {
  contact: Contact;
  /** Tab to show first. Defaults to History. */
  initialTab?: Tab;
  /** Open the edit form for this contact. */
  onEdit: (contact: Contact) => void;
  /** Ask to delete this contact. */
  onDelete: (contact: Contact) => void;
};

export default function ContactRecord({ contact, initialTab, onEdit, onDelete }: Props) {
  const { token, user } = useAuth();
  const canEdit = true; // every signed-in person edits the contacts they hold; the server checks ownership
  // Delete is for head roles only (admin / manager).
  const canDelete = isLeadHead(user);
  const telHref = contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : null;
  const { settings: followupSettings } = useFollowupSettings();
  const canCreateFollowup = isLeadHead(user) || followupSettings.allow_staff_create_followup;
  const [tab, setTab] = useState<Tab>(initialTab ?? "history");
  const [purchasesCount, setPurchasesCount] = useState<number | null>(null);

  const [logs, setLogs] = useState<Interaction[]>([]);
  const [tasks, setTasks] = useState<Interaction[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [listsError, setListsError] = useState("");
  /** Bumped after an activity, follow-up or product change, so the lists and the products reload. */
  const [refreshKey, setRefreshKey] = useState(0);
  /** Bumped after a stage move. Only the timeline reloads: a stage move changes no activity, follow-up or product. */
  const [timelineKey, setTimelineKey] = useState(0);

  const [showLogModal, setShowLogModal] = useState(false);
  const [showFollowupModal, setShowFollowupModal] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    // One request for both lists; the kind field splits them (was two requests).
    listContactInteractions(token, contact.id)
      .then((all) => {
        if (cancelled) return;
        setLogs(all.filter((ia) => ia.kind === "log"));
        setTasks(all.filter((ia) => ia.kind === "task"));
        setListsError("");
      })
      .catch((err) => {
        if (!cancelled) setListsError(err instanceof ApiError ? err.message : "Could not load activity and follow-ups.");
      })
      .finally(() => {
        if (!cancelled) setListsLoading(false);
      });
    return () => { cancelled = true; };
  }, [contact.id, token, refreshKey]);

  // Activity and product changes also write timeline entries, so they reload the timeline too.
  const refreshAll = useCallback(() => {
    setRefreshKey((key) => key + 1);
    setTimelineKey((key) => key + 1);
  }, []);
  const refreshTimeline = useCallback(() => setTimelineKey((key) => key + 1), []);

  async function removeActivity(ia: Interaction) {
    if (!token) return;
    try {
      await deleteContactInteraction(token, contact.id, ia.id);
      toast.success("Activity deleted.");
      refreshAll();
    } catch (err) {
      setListsError(err instanceof ApiError ? err.message : "Could not delete the activity.");
    }
  }

  function handleInteractionSaved() {
    setShowLogModal(false);
    setShowFollowupModal(false);
    refreshAll();
  }

  const contactName = contact.name || contact.phone;
  const kindLabel = KIND_LABELS[contact.kind] ?? contact.kind;
  const emptyBox = (text: string) => <p className="rounded-control border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">{text}</p>;
  const toolbar = (text: string, action?: ReactNode) => (
    <div className="mb-3 flex items-center justify-between gap-3">
      <p className="text-sm text-navy-500">{text}</p>
      {action}
    </div>
  );
  const openTasks = tasks.filter((t) => t.status !== "completed");

  const tabs: TabItem[] = [
    { value: "history", label: "History", content: <ContactTimeline contactId={contact.id} refreshKey={timelineKey} /> },
    {
      value: "activity", label: "Activity", count: logs.length,
      content: (
        <>
          {toolbar("Calls, visits and messages, newest first.", <Button size="sm" onClick={() => setShowLogModal(true)} leadingIcon={<NotebookPen className="size-4" aria-hidden="true" />}>New activity</Button>)}
          {listsLoading && <SpinnerRow label="Loading activity…" />}
          {!listsLoading && logs.length === 0 && emptyBox("No activity logged yet.")}
          {logs.length > 0 && (
            <ul className="space-y-3">
              {logs.map((ia) => <ActivityCard key={ia.id} interaction={ia} onDelete={isLeadHead(user) && ia.source !== "lead" ? () => void removeActivity(ia) : undefined} />)}
            </ul>
          )}
        </>
      ),
    },
    {
      value: "followups", label: "Follow-ups", count: tasks.length,
      content: (
        <>
          {toolbar("Planned calls and visits.", canCreateFollowup ? <Button size="sm" onClick={() => setShowFollowupModal(true)} leadingIcon={<CalendarPlus className="size-4" aria-hidden="true" />}>New follow-up</Button> : undefined)}
          {listsLoading && <SpinnerRow label="Loading follow-ups…" />}
          {!listsLoading && tasks.length === 0 && emptyBox("No follow-ups scheduled.")}
          {tasks.length > 0 && <ul className="space-y-3">{tasks.map((t) => <FollowupCard key={t.id} task={t} compact />)}</ul>}
        </>
      ),
    },
    { value: "quotations", label: "Quotations", content: <QuotationList contactId={contact.id} newHref={`/dashboard/contacts/${contact.id}/quotations/new`} /> },
    { value: "purchases", label: "Purchases", count: purchasesCount ?? undefined, content: <ContactSalesTab contactId={contact.id} active={tab === "purchases"} onCountLoaded={setPurchasesCount} /> },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {listsError && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-600">{listsError}</p>}

      {/* Header band */}
      <section aria-label="Contact summary" className={cn("relative isolate overflow-clip rounded-card p-4 text-white shadow-lg sm:p-6", RECORD_BAND)}>
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <p className="text-sm text-white/65">{kindLabel} contact{contact.source ? ` from ${contact.source}` : ""}</p>
            <h2 className="break-words text-xl font-semibold tracking-[-0.015em] sm:text-[28px]">{contact.name || <span className="italic text-white/70">Unnamed contact</span>}</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/75">
              <span className="tabular-nums">{contact.phone}</span>
              {(contact.branch || contact.district) && <span className="capitalize">{[contact.branch, contact.district].filter(Boolean).join(", ")}</span>}
              <span className="inline-flex items-center gap-1.5">Owner <PersonChip name={contact.assignedTo} className="text-white [&>span:first-child]:bg-white/15 [&>span:first-child]:text-white" /></span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {telHref && <a href={telHref} className={buttonClass("primary", "md", "max-sm:flex-1")}><Phone className="size-4" aria-hidden="true" />Call</a>}
            {contact.phone
              ? <WhatsAppButton leadId={contact.leadId ?? undefined} contactId={contact.leadId ? undefined : contact.id} alreadySent={false} onDark />
              : <Tooltip label="Add a phone number to message this contact"><span tabIndex={0} className="inline-flex min-h-11 cursor-not-allowed items-center rounded-control border border-white/10 px-4 text-sm font-medium text-white/45 sm:min-h-9">Send WhatsApp</span></Tooltip>}
            {canEdit && <Button className={cn(ON_DARK_BUTTON, "max-sm:flex-1")} onClick={() => onEdit(contact)} leadingIcon={<Pencil className="size-4" aria-hidden="true" />}>Edit</Button>}
            {canDelete && (
              <Tooltip label="Delete contact">
                <button type="button" aria-label={`Delete ${contactName}`} onClick={() => onDelete(contact)}
                  className="inline-flex size-11 items-center justify-center rounded-control text-white/60 transition-colors hover:bg-danger-600/90 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 sm:size-9">
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </Tooltip>
            )}
          </div>
        </div>
        <div className="mt-5 border-t border-white/10 pt-4">
          <p className="mb-2 text-xs font-medium text-white/60">Deal stage</p>
          <ContactPipelineBar contact={contact} canMove={canEdit} onMoved={refreshTimeline} />
        </div>
      </section>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Next step: first on phones, top of the side column on desktop */}
        <section aria-label="Next step" className="relative overflow-hidden rounded-card border border-brand-600/30 bg-white p-4 shadow-card sm:p-5 lg:col-start-2 lg:row-start-1">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-gradient" />
          <p className="text-xs font-medium text-brand-700">Next step</p>
          {listsLoading ? (
            <p className="mt-1 text-sm text-navy-500">Loading…</p>
          ) : openTasks.length > 0 ? (
            <>
              <h2 className="mt-1 text-base font-semibold text-navy-900">{openTasks[0].title || typeLabel(openTasks[0].activity_type, openTasks[0].custom_label)}</h2>
              <p className={cn("mt-1 flex items-center gap-1.5 text-sm", openTasks[0].is_overdue ? "font-medium text-danger-600" : "text-navy-600")}>
                <CalendarClock className="size-4" aria-hidden="true" />
                {openTasks[0].due_at ? `${openTasks[0].is_overdue ? "Was due" : "Due"} ${formatDateTime(openTasks[0].due_at)}` : "No due time"}
              </p>
              {openTasks.length > 1 && <p className="mt-1 text-xs text-navy-500">{openTasks.length - 1} more open {openTasks.length === 2 ? "follow-up" : "follow-ups"}</p>}
            </>
          ) : (
            <>
              <h2 className="mt-1 text-base font-semibold text-navy-900">No follow-up planned</h2>
              <p className="mt-1 text-sm text-navy-600">Log what happened on the last call, then plan the next one.</p>
            </>
          )}
          <div className="mt-4 grid gap-2">
            <Button variant="primary" onClick={() => setShowLogModal(true)} leadingIcon={<NotebookPen className="size-4" aria-hidden="true" />}>Log activity</Button>
            {canCreateFollowup && <Button onClick={() => setShowFollowupModal(true)} leadingIcon={<CalendarPlus className="size-4" aria-hidden="true" />}>Plan follow-up</Button>}
          </div>
        </section>

        <section aria-label="Contact work" className="min-w-0 rounded-card border border-navy-200/70 bg-white px-4 pb-5 pt-2 shadow-card sm:px-5 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:self-start">
          <Tabs items={tabs} value={tab} onValueChange={(value) => setTab(value as Tab)} />
        </section>

        <RecordPanel title="Details" className="lg:col-start-2"><ContactDetails contact={contact} /></RecordPanel>
        <div className="lg:col-start-2 lg:self-start">
          <ContactProductsSection contactId={contact.id} refreshKey={refreshKey} onChanged={refreshAll} canEdit={canEdit} />
        </div>
      </div>

      {showLogModal && <LeadActivityLogModal contactId={contact.id} contactName={contactName} onSaved={handleInteractionSaved} onCancel={() => setShowLogModal(false)} />}
      {showFollowupModal && <LeadFollowupModal contactId={contact.id} contactName={contactName} onSaved={handleInteractionSaved} onCancel={() => setShowFollowupModal(false)} />}
    </div>
  );
}

// ── Read-only details ──────────────────────────────────────────────────────────

function ContactDetails({ contact }: { contact: Contact }) {
  return (
    <RecordFacts items={[
      { label: "Type", value: KIND_LABELS[contact.kind] ?? contact.kind },
      ...(contact.partnerType ? [{ label: "Partner type", value: <span className="capitalize">{contact.partnerType.replace(/_/g, " ")}</span> }] : []),
      { label: "Branch", value: contact.branch && <span className="capitalize">{contact.branch}</span> },
      { label: "District", value: contact.district },
      { label: "Address", value: contact.address },
      { label: "Source", value: contact.source },
      { label: "Tags", value: contact.tags && contact.tags.length > 0 ? contact.tags.join(", ") : null },
      { label: "Added by", value: contact.createdBy },
      { label: "Added", value: formatDateTime(contact.createdAt) },
    ]} />
  );
}

// ── Activity card ──────────────────────────────────────────────────────────────

function ActivityCard({ interaction: ia, onDelete }: { interaction: Interaction; onDelete?: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="rounded-card border border-navy-100 bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">{typeLabel(ia.activity_type, ia.custom_label)}</span>
            {ia.source === "lead" && <span className="rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-600">Before conversion</span>}
            {ia.outcome && <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[11px] font-medium capitalize text-navy-600">{ia.outcome.replace(/_/g, " ")}</span>}
          </div>
          {ia.title && <p className="mt-1.5 text-sm font-semibold text-navy-900">{ia.title}</p>}
          {ia.notes && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-700">{ia.notes}</p>}
        </div>
        <span className="shrink-0 text-xs text-navy-400">{formatDateTime(ia.logged_at)}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-navy-400">{ia.done_by_name ? `Logged by ${ia.done_by_name}` : ""}</p>
        {onDelete && (confirming ? (
          <span className="flex items-center gap-1.5 text-xs">
            <span className="text-danger-600">Delete?</span>
            <button type="button" onClick={onDelete} className="rounded-md bg-danger-600 px-2 py-0.5 font-medium text-white">Yes</button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-md border border-navy-200 px-2 py-0.5">No</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="text-xs font-medium text-danger-600 hover:underline">Delete</button>
        ))}
      </div>
    </li>
  );
}
