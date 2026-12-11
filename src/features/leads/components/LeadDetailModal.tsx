"use client";

/**
 * LeadDetailModal — opened by clicking a lead row.
 *
 * Header (always visible): name, source, status, phone, WhatsApp template and chat buttons, Convert to contact.
 * Tabs:
 *   Details & Timeline — lead details (Edit at the top right of the panel) and a timeline of what happened
 *   Activity Log       — every logged activity, with New activity at the top right
 *   Follow-ups         — every scheduled task with status and priority, with New follow-up at the top right
 *
 * The timeline comes from GET /leads/{id}/timeline (the record_logs table).
 */

import { useEffect, useState, useCallback } from "react";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { getLead, updateLead, getLeadTimeline, isLeadConverted, canConvertLead, type Lead, type LeadStatus, type LeadStatusOption, type LeadTimelineItem } from "@/features/leads/api/leads";
import type { BranchOption, LeadSource } from "@/features/contacts/api/contacts";
import { deleteLeadInteraction, listLeadInteractions, type Interaction } from "@/lib/api/interactions";
import { useLeadEditor } from "@/features/leads/hooks/useLeadEditor";
import { isLeadHead } from "@/lib/shared/roles";
import LeadStatusSelect from "./LeadStatusSelect";
import WhatsAppButton from "./WhatsAppButton";
import LeadForm from "./LeadForm";
import LeadActivityLogModal from "./LeadActivityLogModal";
import LeadFollowupModal from "./LeadFollowupModal";
import { FollowupCard, formatDateTime, typeLabel } from "./FollowupCard";
import ErrorPopup from "@/components/ErrorPopup";
import { useFollowupSettings } from "@/features/settings/hooks/useFollowupSettings";
import { useDialog } from "@/features/leads/hooks/useDialog";
import { Button, IconButton } from "@/components/ui";
import Spinner, { SkeletonLines, SpinnerRow } from "@/components/Spinner";

type Tab = "details" | "activity" | "followups";

const TAB_LABELS: Record<Tab, string> = {
  details: "Details & Timeline",
  activity: "Activity Log",
  followups: "Follow-ups",
};

type Props = {
  leadId: number | null;
  /** Pre-fetched lead data — skips the initial fetch when provided. */
  initialLead?: Lead | null;
  statuses: LeadStatusOption[];
  branches: BranchOption[];
  leadSources: LeadSource[];
  /** For admin/manager task reassignment. */
  employees?: { id: number; name: string; role?: string }[];
  onClose: () => void;
  onConverted: (lead: Lead) => void;
  onChanged: () => void;
};

export default function LeadDetailModal(props: Props) {
  if (props.leadId === null) return null;
  return <LeadDetailDialog key={props.leadId} {...props} leadId={props.leadId} />;
}

function LeadDetailDialog({ leadId, initialLead, statuses, branches, leadSources, employees = [], onClose, onConverted, onChanged }: Props & { leadId: number }) {
  const { token, user } = useAuth();
  const head = isLeadHead(user);
  const { settings: followupSettings } = useFollowupSettings();
  const canCreateFollowup = isLeadHead(user) || followupSettings.allow_staff_create_followup;
  const dialogRef = useDialog<HTMLElement>(onClose);
  const [tab, setTab] = useState<Tab>("details");
  const [lead, setLead] = useState<Lead | null>(initialLead ?? null);
  const [isLoading, setIsLoading] = useState(!initialLead);
  const [fetchError, setFetchError] = useState("");
  const [editing, setEditing] = useState(false);

  const [logs, setLogs] = useState<Interaction[]>([]);
  const [tasks, setTasks] = useState<Interaction[]>([]);
  const [timeline, setTimeline] = useState<LeadTimelineItem[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [listsError, setListsError] = useState("");

  const [showLogModal, setShowLogModal] = useState(false);
  const [showFollowupModal, setShowFollowupModal] = useState(false);

  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusJustUpdated, setStatusJustUpdated] = useState(false);
  const [statusError, setStatusError] = useState("");

  const refreshLead = useCallback(async () => {
    if (!token) return;
    try {
      setLead(await getLead(token, leadId));
    } catch { /* keep the last loaded lead */ }
  }, [leadId, token]);

  /** Re-reads only the timeline. Call after any change that writes a record_logs row. */
  const refreshTimeline = useCallback(async () => {
    if (!token) return;
    try {
      setTimeline(await getLeadTimeline(token, leadId));
    } catch { /* keep the last loaded timeline */ }
  }, [leadId, token]);

  const editor = useLeadEditor(() => {
    setEditing(false);
    void refreshLead();
    void refreshTimeline();
    onChanged();
  });

  const loadInteractions = useCallback(async () => {
    if (!token) return;
    setListsLoading(true);
    setListsError("");
    try {
      const [activity, followups, tl] = await Promise.all([
        listLeadInteractions(token, leadId, "log"),
        listLeadInteractions(token, leadId, "task"),
        getLeadTimeline(token, leadId),
      ]);
      setLogs(activity);
      setTasks(followups);
      setTimeline(tl);
    } catch (err) {
      setListsError(err instanceof ApiError ? err.message : "Could not load activity and follow-ups.");
    } finally {
      setListsLoading(false);
    }
  }, [leadId, token]);

  async function removeActivity(ia: Interaction) {
    if (!token) return;
    try {
      await deleteLeadInteraction(token, leadId, ia.id);
      void loadInteractions();
    } catch (err) {
      setListsError(err instanceof ApiError ? err.message : "Could not delete the activity.");
    }
  }

  useEffect(() => {
    if (!token || initialLead) return;
    let cancelled = false;
    getLead(token, leadId)
      .then((data) => { if (!cancelled) setLead(data); })
      .catch((err) => { if (!cancelled) setFetchError(err instanceof ApiError ? err.message : "Could not load lead."); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [leadId, token, initialLead]);

  useEffect(() => {
    void loadInteractions();
  }, [loadInteractions]);

  async function handleStatusChange(value: LeadStatus) {
    if (!token) return;
    setStatusUpdating(true);
    setStatusError("");
    try {
      await updateLead(token, leadId, { status: value });
      await refreshLead();
      void refreshTimeline();
      onChanged();
      setStatusJustUpdated(true);
      setTimeout(() => setStatusJustUpdated(false), 1500);
    } catch (err) {
      setStatusError(err instanceof ApiError ? err.message : "Status update failed.");
    } finally {
      setStatusUpdating(false);
    }
  }

  function startEditing() {
    if (!lead) return;
    editor.open(lead);
    setEditing(true);
  }

  function handleInteractionSaved() {
    setShowLogModal(false);
    setShowFollowupModal(false);
    void loadInteractions();
  }

  const leadName = lead
    ? `${lead.first_name ?? ""} ${lead.last_name ?? ""}`.trim() || `Lead #${leadId}`
    : `Lead #${leadId}`;
  const converted = !!lead && isLeadConverted(lead);
  const canConvert = !!lead && canConvertLead(lead);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy-900/45 p-0 backdrop-blur-[2px] motion-safe:animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <section
        ref={dialogRef} tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-[960px] flex-col overflow-hidden rounded-t-dialog bg-white shadow-lg outline-none motion-safe:animate-dialog-in sm:rounded-dialog"
        role="dialog" aria-modal="true" aria-labelledby="lead-detail-title"
      >
        <div className="flex shrink-0 flex-col gap-3 border-b border-navy-100 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-6">
          <div className="min-w-0 space-y-2">
            <h2 id="lead-detail-title" className="flex items-center gap-2 truncate pr-10 text-lg font-semibold tracking-[-0.01em] text-navy-900 sm:pr-0">
              {isLoading ? <><Spinner size="sm" /><span className="text-navy-400">Loading…</span></> : leadName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-navy-700">
              <span>{lead?.source_name ?? "No source"}</span>
              <span className="tabular-nums">{lead?.phone ?? "No phone"}</span>
              {lead && (
                <LeadStatusSelect
                  status={lead.status}
                  statuses={statuses}
                  onChange={(value) => void handleStatusChange(value)}
                  isUpdating={statusUpdating}
                  justUpdated={statusJustUpdated}
                  label={leadName}
                  locked={converted}
                />
              )}
            </div>
            {statusError && <p className="text-xs text-danger-600">{statusError}</p>}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
            {lead && <WhatsAppButton leadId={lead.id} alreadySent={lead.whatsapp_sent} onSent={() => { void refreshLead(); void refreshTimeline(); }} />}
            {lead && <WhatsAppChatLink phone={lead.phone} firstName={lead.first_name} />}
            {canConvert && lead && (
              <Button variant="primary" size="sm" onClick={() => onConverted(lead)}>Convert to contact</Button>
            )}
            <IconButton label="Close" icon="close" onClick={onClose} className="absolute right-3 top-3 sm:static" />
          </div>
        </div>

        <div className="flex shrink-0 gap-6 overflow-x-auto border-b border-navy-100 px-4 sm:px-6" role="tablist" aria-label="Lead sections">
          {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`tap shrink-0 border-b-2 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${
                tab === t ? "border-brand-600 text-navy-900" : "border-transparent text-navy-500 hover:text-navy-800"
              }`}>
              {TAB_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {fetchError && <p className="px-6 py-4 text-sm text-danger-600">{fetchError}</p>}
          {listsError && <p className="px-6 pt-4 text-sm text-danger-600">{listsError}</p>}

          {tab === "details" && (
            <div className="grid gap-6 px-4 py-5 sm:px-6 md:grid-cols-2">
              <section className="min-w-0">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-navy-900">Details</h3>
                  {editing ? (
                    <div className="flex gap-2">
                      <Button size="sm" disabled={editor.isSaving} onClick={() => setEditing(false)}>Cancel</Button>
                      <Button size="sm" variant="primary" loading={editor.isSaving} onClick={() => void editor.submit()}>
                        {editor.isSaving ? "Saving…" : "Save changes"}
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" disabled={!lead} onClick={startEditing}>Edit</Button>
                  )}
                </div>

                {isLoading && <SkeletonLines lines={6} />}
                {lead && !editing && <LeadDetails lead={lead} />}
                {lead && editing && (
                  <>
                    <LeadForm
                      form={editor.form}
                      isEdit
                      statuses={statuses}
                      branches={branches}
                      leadSources={leadSources}
                      setField={editor.setField}
                      canManage={head}
                      assignees={employees.map((e) => ({ id: e.id, name: e.name, role_name: e.role ? e.role.split("_").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : undefined }))}
                    />
                    {editor.saveError && <ErrorPopup message={editor.saveError} onDismiss={editor.clearSaveError} />}
                  </>
                )}
              </section>

              <section className="min-w-0">
                <h3 className="mb-3 text-[13px] font-semibold text-navy-900">Timeline</h3>
                {listsLoading && <SpinnerRow label="Loading timeline…" />}
                {!listsLoading && timeline.length === 0 && (
                  <p className="rounded-card border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">No history yet.</p>
                )}
                {!listsLoading && timeline.length > 0 && (
                  <ol className="space-y-4 border-l border-navy-100 pl-5">
                    {timeline.map((ev) => (
                      <li key={ev.id} className="relative">
                        <span aria-hidden="true" className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-700" />
                        <p className="text-sm font-semibold text-navy-900">{ev.label}</p>
                        {ev.detail && <p className="mt-0.5 text-sm text-navy-700">{ev.detail}</p>}
                        <p className="mt-0.5 text-xs text-navy-400">
                          {formatDateTime(ev.created_at)}{ev.actor_name ? ` · ${ev.actor_name}` : ""}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          )}

          {tab === "activity" && (
            <div className="px-4 py-5 sm:px-6">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-navy-900">Activity log · {logs.length}</h3>
                <Button size="sm" variant="primary" onClick={() => setShowLogModal(true)}>New activity</Button>
              </div>
              {listsLoading && <SpinnerRow label="Loading activity…" />}
              {!listsLoading && logs.length === 0 && (
                <p className="rounded-card border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">No activity logged yet.</p>
              )}
              {logs.length > 0 && (
                <ul className="space-y-3">
                  {logs.map((ia) => <ActivityCard key={ia.id} interaction={ia} onDelete={head ? () => void removeActivity(ia) : undefined} />)}
                </ul>
              )}
            </div>
          )}

          {tab === "followups" && (
            <div className="px-4 py-5 sm:px-6">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-navy-900">Follow-ups · {tasks.length}</h3>
                {canCreateFollowup && (
                  <Button size="sm" variant="primary" onClick={() => setShowFollowupModal(true)}>New follow-up</Button>
                )}
              </div>
              {listsLoading && <SpinnerRow label="Loading follow-ups…" />}
              {!listsLoading && tasks.length === 0 && (
                <p className="rounded-card border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">No follow-ups scheduled.</p>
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

        </div>
      </section>

      {showLogModal && (
        <LeadActivityLogModal
          leadId={leadId}
          leadName={leadName}
          onSaved={handleInteractionSaved}
          onCancel={() => setShowLogModal(false)}
        />
      )}
      {showFollowupModal && (
        <LeadFollowupModal
          leadId={leadId}
          leadName={leadName}
          onSaved={handleInteractionSaved}
          onCancel={() => setShowFollowupModal(false)}
        />
      )}
    </div>
  );
}

// ── WhatsApp chat link ─────────────────────────────────────────────────────────

/** wa.me click-to-chat link. Indian 10-digit numbers get the 91 country code. */
function whatsAppChatUrl(phone: string, text: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function WhatsAppChatLink({ phone, firstName }: { phone: string | null; firstName: string | null }) {
  const label = "Message on WhatsApp";
  if (!phone) {
    return (
      <span title="This lead has no phone number" className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-100 text-navy-400">
        <WhatsAppIcon />
      </span>
    );
  }
  return (
    <a
      href={whatsAppChatUrl(phone, `Hi ${firstName ?? "there"}, `)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white transition-colors hover:bg-brand-700"
    >
      <WhatsAppIcon />
    </a>
  );
}

function WhatsAppIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-2.9.8.8-2.8-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.4 3.9 2.6 1 2.6.7 3.1.6.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

// ── Read-only details ──────────────────────────────────────────────────────────

function LeadDetails({ lead }: { lead: Lead }) {
  return (
    <dl className="rounded-xl border border-navy-100 px-4">
      <DetailRow label="Phone" value={lead.phone} />
      <DetailRow label="Email" value={lead.email} />
      <DetailRow label="Address" value={lead.address} />
      <DetailRow label="Source" value={lead.source_name} />
      <DetailRow label="Branch" value={lead.branch_name} />
      <DetailRow label="Status" value={lead.status} />
      <DetailRow label="Assigned to" value={lead.assigned_name} />
      <DetailRow label="Created by" value={lead.created_by_name} />
      <DetailRow label="Created" value={formatDateTime(lead.created_at)} />
      <DetailRow label="WhatsApp sent" value={lead.whatsapp_sent ? (lead.whatsapp_sent_at ? formatDateTime(lead.whatsapp_sent_at) : "Yes") : "No"} />
      <DetailRow label="Tags" value={lead.tags && lead.tags.length > 0 ? lead.tags.join(", ") : null} />
      <DetailRow label="Notes" value={lead.notes} />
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

// ── Activity cards ───────────────────────────────────────────────────────────

function ActivityCard({ interaction: ia, onDelete }: { interaction: Interaction; onDelete?: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="rounded-xl border border-navy-100 bg-navy-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{typeLabel(ia.activity_type, ia.custom_label)}</span>
            {ia.outcome && <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-navy-600">{ia.outcome.replace(/_/g, " ")}</span>}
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
            <span className="text-danger-700">Delete?</span>
            <button type="button" onClick={onDelete} className="rounded-md bg-danger-600 px-2 py-0.5 font-semibold text-white">Yes</button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-md border border-navy-200 px-2 py-0.5">No</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="text-xs font-semibold text-danger-600 hover:underline">Delete</button>
        ))}
      </div>
    </li>
  );
}
