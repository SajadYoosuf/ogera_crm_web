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
import { useDialog } from "@/features/leads/hooks/useDialog";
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
  const dialogRef = useDialog<HTMLElement>(onClose);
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

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-end justify-center p-0 sm:items-center sm:p-4 bg-[rgba(17,18,20,0.45)] backdrop-blur-[3px]"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <section
        ref={dialogRef} tabIndex={-1}
        className="flex max-h-[90dvh] w-full max-w-[960px] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-[0_24px_64px_rgba(16,24,40,0.28)] outline-none"
        role="dialog" aria-modal="true" aria-labelledby="contact-detail-title"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#EFEFF2] px-6 py-4">
          <div className="min-w-0 space-y-2">
            <h2 id="contact-detail-title" className="truncate text-[19px] font-bold tracking-[-0.01em] text-[#1A1C21]">
              {contactName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[#3A3E4A]">
              <span className={`inline-flex items-center rounded-[6px] px-2.5 py-0.5 text-xs font-semibold ${contact.kind === "partner" ? "bg-[#E7F5EE] text-[#0E4D3A]" : "bg-[#EEF4FF] text-[#1D5BBF]"}`}>
                {KIND_LABELS[contact.kind] ?? contact.kind}
              </span>
              {contact.name && <span className="font-semibold text-[#1A1C21]">{contact.name}</span>}
              <span className="tabular-nums">{contact.phone}</span>
              {contact.branch && <span className="capitalize">{contact.branch}</span>}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {telHref && (
              <a href={telHref}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#DEE1E5] bg-white px-4 text-sm font-semibold text-[#3A3E4A] hover:bg-[#F3F3F5]">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
                </svg>
                Call
              </a>
            )}
            {contact.leadId ? (
              <WhatsAppButton leadId={contact.leadId} alreadySent={false} />
            ) : (
              <button type="button" disabled title="Only contacts converted from a lead can get a WhatsApp message"
                className="inline-flex h-9 cursor-not-allowed items-center rounded-[8px] bg-green-600/40 px-4 text-sm font-semibold text-white">
                WhatsApp
              </button>
            )}
            {canEdit && (
              <button type="button" onClick={() => onEdit(contact)}
                className="h-9 rounded-[8px] border border-[#DEE1E5] bg-white px-4 text-sm font-semibold text-[#3A3E4A] hover:bg-[#F3F3F5]">
                Edit
              </button>
            )}
            {canDelete && (
              <button type="button" onClick={() => onDelete(contact)}
                className="h-9 rounded-[8px] border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50">
                Delete
              </button>
            )}
            <button
              type="button" onClick={onClose} aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[#6B7080] transition-colors hover:bg-[#F0F0F3]"
            >
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Pipeline bar */}
        <div className="shrink-0 border-b border-[#EFEFF2] px-6 py-3">
          <ContactPipelineBar contact={contact} canMove={canEdit} onMoved={refreshTimeline} />
        </div>

        {/* Tab bar */}
        <div className="flex shrink-0 overflow-x-auto border-b border-[#EFEFF2] px-6" role="tablist" aria-label="Contact sections">
          {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`mr-6 shrink-0 border-b-2 py-3 text-sm font-semibold transition-colors ${
                tab === t ? "border-[#0E4D3A] text-[#0E4D3A]" : "border-transparent text-[#6B7080] hover:text-[#3A3E4A]"
              }`}>
              {t === "purchases" && purchasesCount !== null ? `Purchases · ${purchasesCount}` : TAB_LABELS[t]}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {listsError && <p className="px-6 pt-4 text-sm text-red-500">{listsError}</p>}

          {tab === "details" && (
            <div className="grid gap-6 px-6 py-5 md:grid-cols-2">
              <section className="min-w-0">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6B7080]">Details</h3>
                </div>
                <ContactDetails contact={contact} />
                <div className="mt-6">
                  <ContactProductsSection contactId={contact.id} refreshKey={refreshKey} onChanged={refreshAll} canEdit={canEdit} />
                </div>
              </section>

              <section className="min-w-0">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#6B7080]">Timeline</h3>
                <ContactTimeline contactId={contact.id} refreshKey={timelineKey} />
              </section>
            </div>
          )}

          {tab === "activity" && (
            <div className="px-6 py-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6B7080]">Activity log · {logs.length}</h3>
                <button onClick={() => setShowLogModal(true)}
                  className="h-8 rounded-lg bg-[#0E4D3A] px-3 text-xs font-semibold text-white hover:bg-[#0B3E2F]">
                  New activity
                </button>
              </div>
              {listsLoading && <SpinnerRow label="Loading activity…" />}
              {!listsLoading && logs.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#DEE1E5] px-4 py-8 text-center text-sm text-gray-500">No activity logged yet.</p>
              )}
              {logs.length > 0 && (
                <ul className="space-y-3">
                  {logs.map((ia) => (
                    <ActivityCard key={ia.id} interaction={ia} onDelete={isLeadHead(user) && ia.source !== "lead" ? () => void removeActivity(ia) : undefined} />
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === "followups" && (
            <div className="px-6 py-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6B7080]">Follow-ups · {tasks.length}</h3>
                {canCreateFollowup && (
                  <button onClick={() => setShowFollowupModal(true)}
                    className="h-8 rounded-lg bg-[#0E4D3A] px-3 text-xs font-semibold text-white hover:bg-[#0B3E2F]">
                    New follow-up
                  </button>
                )}
              </div>
              {listsLoading && <SpinnerRow label="Loading follow-ups…" />}
              {!listsLoading && tasks.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#DEE1E5] px-4 py-8 text-center text-sm text-gray-500">No follow-ups scheduled.</p>
              )}
              {tasks.length > 0 && (
                <ul className="space-y-3">
                  {tasks.map((t) => (
                    <FollowupCard key={t.id} task={t} compact />
                  ))}
                </ul>
              )}
            </div>
          )}
          {tab === "quotations" && (
            <div className="px-6 py-5">
              <QuotationList
                contactId={contact.id}
                newHref={`/dashboard/contacts/${contact.id}/quotations/new`}
              />
            </div>
          )}
          {tab === "purchases" && (
            <div className="px-6 py-5">
              <ContactSalesTab
                contactId={contact.id}
                active={tab === "purchases"}
                onCountLoaded={setPurchasesCount}
              />
            </div>
          )}
        </div>
      </section>

      {showLogModal && (
        <LeadActivityLogModal
          contactId={contact.id}
          contactName={contactName}
          onSaved={handleInteractionSaved}
          onCancel={() => setShowLogModal(false)}
        />
      )}
      {showFollowupModal && (
        <LeadFollowupModal
          contactId={contact.id}
          contactName={contactName}
          onSaved={handleInteractionSaved}
          onCancel={() => setShowFollowupModal(false)}
        />
      )}
    </div>
  );
}

// ── Read-only details ──────────────────────────────────────────────────────────

function ContactDetails({ contact }: { contact: Contact }) {
  return (
    <dl className="rounded-xl border border-[#EFEFF2] px-4">
      <DetailRow label="Phone" value={contact.phone} />
      <DetailRow label="Type" value={KIND_LABELS[contact.kind] ?? contact.kind} />
      {contact.partnerType && <DetailRow label="Partner type" value={contact.partnerType.replace(/_/g, " ")} />}
      <DetailRow label="Branch" value={contact.branch} />
      <DetailRow label="District" value={contact.district} />
      <DetailRow label="Address" value={contact.address} />
      <DetailRow label="Tags" value={contact.tags && contact.tags.length > 0 ? contact.tags.join(", ") : null} />
      <DetailRow label="Source" value={contact.source} />
      <DetailRow label="Stage" value={contact.stage ? contact.stage.replace(/_/g, " ") : null} />
      <DetailRow label="Assigned to" value={contact.assignedTo} />
      <DetailRow label="Created by" value={contact.createdBy} />
      <DetailRow label="Added" value={formatDateTime(contact.createdAt)} />
    </dl>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#F0F0F3] py-2.5 text-sm last:border-0">
      <dt className="shrink-0 text-[#6B7080]">{label}</dt>
      <dd className="min-w-0 break-words text-right text-[#1A1C21]">{value || "—"}</dd>
    </div>
  );
}

// ── Activity card ──────────────────────────────────────────────────────────────

function ActivityCard({ interaction: ia, onDelete }: { interaction: Interaction; onDelete?: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">{typeLabel(ia.activity_type, ia.custom_label)}</span>
            {ia.source === "lead" && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Before conversion</span>}
            {ia.outcome && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-gray-600">{ia.outcome.replace(/_/g, " ")}</span>}
          </div>
          {ia.title && <p className="mt-1.5 text-sm font-semibold text-[#1A1C21]">{ia.title}</p>}
          {ia.notes && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#3A3E4A]">{ia.notes}</p>}
        </div>
        <span className="shrink-0 text-xs text-[#8A8F9C]">{formatDateTime(ia.logged_at)}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-[#8A8F9C]">{ia.done_by_name ? `Logged by ${ia.done_by_name}` : ""}</p>
        {onDelete && (confirming ? (
          <span className="flex items-center gap-1.5 text-xs">
            <span className="text-red-700">Delete?</span>
            <button type="button" onClick={onDelete} className="rounded-md bg-red-600 px-2 py-0.5 font-semibold text-white">Yes</button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-md border border-gray-200 px-2 py-0.5">No</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="text-xs font-semibold text-red-600 hover:underline">Delete</button>
        ))}
      </div>
    </li>
  );
}
