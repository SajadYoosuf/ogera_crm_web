"use client";

/**
 * ContactDetailModal — opened by clicking a contact row. Mirrors LeadDetailModal.
 *
 * Header (always visible): name, type, phone, branch, Delete. Under it: the pipeline bar.
 * Tabs:
 *   Details & Timeline — contact details, the Products attached to the contact (attach, edit, detach),
 *                        and the timeline
 *   Activity Log       — every logged activity, with New activity at the top right
 *   Follow-ups         — every scheduled task with status and priority, with New follow-up at the top right
 *   Quotations         — the contact's quotes, with New quote (opens the quote create page)
 *
 * The Follow-ups tab is read-only, the same as the lead modal's tab. Changing a follow-up is done
 * on the Tasks page.
 */

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { Button, Drawer, StatusPill, Tabs, type TabItem } from "@/components/ui";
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

type Tab = "details" | "activity" | "followups" | "quotations" | "purchases";

const TAB_LABELS: Record<Tab, string> = {
  details: "Details & Timeline",
  activity: "Activity Log",
  followups: "Follow-ups",
  quotations: "Quotations",
  purchases: "Purchases",
};

type Props = {
  contact: Contact | null;
  /** Tab to show when the dialog opens. Defaults to Details & Timeline. */
  initialTab?: Tab;
  onClose: () => void;
  /** Open the edit form for this contact (opens the existing editor modal). */
  onEdit: (contact: Contact) => void;
  /** Open the delete confirmation for this contact. */
  onDelete: (contact: Contact) => void;
};

export default function ContactDetailModal({ contact, initialTab, onClose, onEdit, onDelete }: Props) {
  if (!contact) return null;
  return (
    <ContactDetailDialog
      key={contact.id}
      contact={contact}
      initialTab={initialTab}
      onClose={onClose}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}

function ContactDetailDialog({ contact, initialTab, onClose, onEdit, onDelete }: Props & { contact: Contact }) {
  const { token, user } = useAuth();
  const canEdit = true; // every signed-in person edits the contacts they hold; the server checks ownership
  // Delete is for head roles only (admin / manager).
  const canDelete = isLeadHead(user);
  const telHref = contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : null;
  const { settings: followupSettings } = useFollowupSettings();
  const canCreateFollowup = isLeadHead(user) || followupSettings.allow_staff_create_followup;
  const [tab, setTab] = useState<Tab>(initialTab ?? "details");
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

  const phoneIcon = <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg>;
  const kindTone = contact.kind === "partner" ? "brand" : contact.kind === "dealer" ? "warning" : "info";
  const section = (title: string, action?: React.ReactNode) => (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
      {action}
    </div>
  );
  const emptyBox = (text: string) => <p className="rounded-card border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">{text}</p>;

  const tabs: TabItem[] = [
    {
      value: "details", label: "Overview",
      content: (
        <div className="flex flex-col gap-6">
          <section>{section("Details")}<ContactDetails contact={contact} /></section>
          <ContactProductsSection contactId={contact.id} refreshKey={refreshKey} onChanged={refreshAll} canEdit={canEdit} />
          <section>{section("Timeline")}<ContactTimeline contactId={contact.id} refreshKey={timelineKey} /></section>
        </div>
      ),
    },
    {
      value: "activity", label: "Activity", count: logs.length,
      content: (
        <>
          {section("Activity log", <Button size="sm" variant="primary" onClick={() => setShowLogModal(true)}>New activity</Button>)}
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
          {section("Follow-ups", canCreateFollowup ? <Button size="sm" variant="primary" onClick={() => setShowFollowupModal(true)}>New follow-up</Button> : undefined)}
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
    <>
      <Drawer open onClose={onClose} size="lg" title={contactName}
        description={<span className="flex flex-wrap items-center gap-x-2 gap-y-1"><StatusPill tone={kindTone} dot={false} size="sm">{KIND_LABELS[contact.kind] ?? contact.kind}</StatusPill><span className="tabular-nums">{contact.phone}</span>{contact.branch && <span className="capitalize">· {contact.branch}</span>}</span>}>
        <div className="-mx-1 flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            {telHref && <a href={telHref} className="inline-flex min-h-11 items-center gap-2 rounded-control border border-navy-200 bg-white px-4 text-sm font-medium text-navy-800 shadow-card transition-colors hover:border-navy-300 hover:bg-navy-50 sm:min-h-9">{phoneIcon}Call</a>}
            {contact.phone
              ? <WhatsAppButton
                  leadId={contact.leadId ?? undefined}
                  contactId={contact.leadId ? undefined : contact.id}
                  alreadySent={false}
                />
              : <Button disabled title="Contact has no phone number">WhatsApp</Button>
            }
            {canEdit && <Button onClick={() => onEdit(contact)}>Edit</Button>}
            {canDelete && <Button variant="danger" className="ml-auto" onClick={() => onDelete(contact)}>Delete</Button>}
          </div>
          <div className="rounded-card border border-navy-100 bg-navy-50/60 px-4 py-3">
            <ContactPipelineBar contact={contact} canMove={canEdit} onMoved={refreshTimeline} />
          </div>
          {listsError && <p role="alert" className="text-sm text-danger-600">{listsError}</p>}
          <Tabs items={tabs} value={tab} onValueChange={(value) => setTab(value as Tab)} />
        </div>
      </Drawer>

      {showLogModal && <LeadActivityLogModal contactId={contact.id} contactName={contactName} onSaved={handleInteractionSaved} onCancel={() => setShowLogModal(false)} />}
      {showFollowupModal && <LeadFollowupModal contactId={contact.id} contactName={contactName} onSaved={handleInteractionSaved} onCancel={() => setShowFollowupModal(false)} />}
    </>
  );
}

// ── Read-only details ──────────────────────────────────────────────────────────

function ContactDetails({ contact }: { contact: Contact }) {
  return (
    <dl className="rounded-card border border-navy-100 bg-white px-4">
      <DetailRow label="Phone" value={contact.phone} />
      <DetailRow label="Type" value={KIND_LABELS[contact.kind] ?? contact.kind} />
      {contact.partnerType && <DetailRow label="Partner type" value={contact.partnerType.replace(/_/g, " ")} />}
      <DetailRow label="Branch" value={contact.branch} />
      <DetailRow label="District" value={contact.district} />
      <DetailRow label="Address" value={contact.address} />
      <DetailRow label="Tags" value={contact.tags && contact.tags.length > 0 ? contact.tags.join(", ") : null} />
      <DetailRow label="Source" value={contact.source} />
      <DetailRow label="Stage" value={contact.stage ? contact.stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : null} />
      <DetailRow label="Assigned to" value={contact.assignedTo} />
      <DetailRow label="Created by" value={contact.createdBy} />
      <DetailRow label="Added" value={formatDateTime(contact.createdAt)} />
    </dl>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-4 border-b border-navy-100 py-2.5 text-sm last:border-0">
      <dt className="shrink-0 text-navy-500">{label}</dt>
      <dd className="min-w-0 break-words text-right text-navy-900">{value || "—"}</dd>
    </div>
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
