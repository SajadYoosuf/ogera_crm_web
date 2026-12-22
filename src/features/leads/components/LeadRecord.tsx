"use client";

/**
 * LeadRecord — the body of a lead's page (/dashboard/leads/{id}), in the same shape as the contact, quote
 * and sale pages: a dark band with who they are, how to reach them and their status (click a status to
 * change it), then history, activity and follow-ups on the left and the next step and details on the right.
 * The lead's history comes from GET /leads/{id}/timeline (the record_logs table).
 */

import Link from "next/link";
import { ArrowRightLeft, CalendarClock, CalendarPlus, NotebookPen, Pencil, Phone, UserRoundCheck } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { getLeadTimeline, updateLead, isLeadConverted, canConvertLead, type Lead, type LeadStatus, type LeadStatusOption, type LeadTimelineItem } from "@/features/leads/api/leads";
import { deleteLeadInteraction, listLeadInteractions, type Interaction } from "@/lib/api/interactions";
import { isLeadHead } from "@/lib/shared/roles";
import { Button, ON_DARK_BUTTON, PersonChip, RECORD_BAND, RecordFacts, RecordPanel, RecordTrack, Tabs, buttonClass, cn, toast, type TabItem, type TrackStep } from "@/components/ui";
import WhatsAppButton from "./WhatsAppButton";
import LeadActivityLogModal from "./LeadActivityLogModal";
import LeadFollowupModal from "./LeadFollowupModal";
import { FollowupCard, formatDateTime, typeLabel } from "./FollowupCard";
import { useFollowupSettings } from "@/features/settings/hooks/useFollowupSettings";
import { SpinnerRow } from "@/components/Spinner";

/** Statuses that close a lead without a sale; shown apart at the end of the track. */
const CLOSED_STATUSES = new Set(["lost", "lost_lead", "not_interested", "not_qualified", "junk_lead", "junk", "invalid"]);

export type LeadTab = "history" | "activity" | "followups";

type Props = {
  lead: Lead;
  statuses: LeadStatusOption[];
  initialTab?: LeadTab;
  /** Re-read the lead after a change made here (status, WhatsApp sent). */
  onRefresh: () => Promise<void> | void;
  onEdit: () => void;
  onConvert: () => void;
};

export default function LeadRecord({ lead, statuses, initialTab, onRefresh, onEdit, onConvert }: Props) {
  const { token, user } = useAuth();
  const head = isLeadHead(user);
  const leadId = lead.id;
  const { settings: followupSettings } = useFollowupSettings();
  const canCreateFollowup = head || followupSettings.allow_staff_create_followup;
  const [tab, setTab] = useState<LeadTab>(initialTab ?? "history");

  const [logs, setLogs] = useState<Interaction[]>([]);
  const [tasks, setTasks] = useState<Interaction[]>([]);
  const [timeline, setTimeline] = useState<LeadTimelineItem[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [listsError, setListsError] = useState("");
  const [showLogModal, setShowLogModal] = useState(false);
  const [showFollowupModal, setShowFollowupModal] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState("");

  const loadInteractions = useCallback(async () => {
    if (!token) return;
    try {
      const [activity, followups, tl] = await Promise.all([
        listLeadInteractions(token, leadId, "log"),
        listLeadInteractions(token, leadId, "task"),
        getLeadTimeline(token, leadId),
      ]);
      setLogs(activity);
      setTasks(followups);
      setTimeline(tl);
      setListsError("");
    } catch (err) {
      setListsError(err instanceof ApiError ? err.message : "Could not load activity and follow-ups.");
    } finally {
      setListsLoading(false);
    }
  }, [leadId, token]);

  useEffect(() => {
    // Deferred so the fetch's state updates land after this effect.
    const timer = window.setTimeout(() => { void loadInteractions(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadInteractions, lead]);

  async function removeActivity(ia: Interaction) {
    if (!token) return;
    try {
      await deleteLeadInteraction(token, leadId, ia.id);
      toast.success("Activity deleted.");
      void loadInteractions();
    } catch (err) {
      setListsError(err instanceof ApiError ? err.message : "Could not delete the activity.");
    }
  }

  async function changeStatus(value: LeadStatus) {
    if (!token || value === lead.status) return;
    setStatusBusy(true);
    setStatusError("");
    try {
      await updateLead(token, leadId, { status: value });
      toast.success("Status updated.");
      await onRefresh();
    } catch (err) {
      setStatusError(err instanceof ApiError ? err.message : "Could not change the status. Try again.");
    } finally {
      setStatusBusy(false);
    }
  }

  function handleInteractionSaved() {
    setShowLogModal(false);
    setShowFollowupModal(false);
    void loadInteractions();
  }

  const leadName = `${lead.first_name ?? ""} ${lead.last_name ?? ""}`.trim() || `Lead #${leadId}`;
  const converted = isLeadConverted(lead);
  const canConvert = canConvertLead(lead);
  const telHref = lead.phone ? `tel:${lead.phone.replace(/[^\d+]/g, "")}` : null;
  const openTasks = tasks.filter((t) => t.status !== "completed");

  // Status track: the open statuses in order, then Converted; closing statuses sit apart at the end.
  const road = statuses.filter((s) => s.value !== "converted" && !CLOSED_STATUSES.has(s.value));
  const exits = statuses.filter((s) => CLOSED_STATUSES.has(s.value));
  const currentIndex = converted ? road.length : road.findIndex((s) => s.value === lead.status);
  const canMove = !converted && !statusBusy;
  const steps: TrackStep[] = [
    ...road.map((s, index) => ({
      key: s.value,
      label: s.label,
      state: (index === currentIndex ? "current" : currentIndex >= 0 && index < currentIndex ? "done" : "todo") as TrackStep["state"],
      onSelect: canMove ? () => void changeStatus(s.value) : undefined,
    })),
    { key: "converted", label: "Converted", state: converted ? "current" : "todo" },
  ];
  const closed: TrackStep[] = exits.map((s) => ({
    key: s.value,
    label: s.label,
    state: s.value === lead.status ? "lost" : "todo",
    onSelect: canMove ? () => void changeStatus(s.value) : undefined,
  }));

  const emptyBox = (text: string) => <p className="rounded-control border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">{text}</p>;
  const toolbar = (text: string, action?: ReactNode) => (
    <div className="mb-3 flex items-center justify-between gap-3">
      <p className="text-sm text-navy-500">{text}</p>
      {action}
    </div>
  );

  const tabs: TabItem[] = [
    {
      value: "history", label: "History",
      content: listsLoading ? <SpinnerRow label="Loading history…" /> : timeline.length === 0 ? emptyBox("No history yet.") : (
        <ol className="space-y-4 border-l border-navy-100 pl-5">
          {timeline.map((ev) => (
            <li key={ev.id} className="relative">
              <span aria-hidden="true" className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-brand-600 ring-4 ring-white" />
              <p className="text-sm font-medium text-navy-900">{ev.label}</p>
              {ev.detail && <p className="mt-0.5 text-sm text-navy-700">{ev.detail}</p>}
              <p className="mt-0.5 text-xs text-navy-500">{formatDateTime(ev.created_at)}{ev.actor_name ? `, ${ev.actor_name}` : ""}</p>
            </li>
          ))}
        </ol>
      ),
    },
    {
      value: "activity", label: "Activity", count: logs.length,
      content: (
        <>
          {toolbar("Calls, visits and messages, newest first.", <Button size="sm" onClick={() => setShowLogModal(true)} leadingIcon={<NotebookPen className="size-4" aria-hidden="true" />}>New activity</Button>)}
          {listsLoading && <SpinnerRow label="Loading activity…" />}
          {!listsLoading && logs.length === 0 && emptyBox("No activity logged yet.")}
          {logs.length > 0 && <ul className="space-y-3">{logs.map((ia) => <ActivityCard key={ia.id} interaction={ia} onDelete={head ? () => void removeActivity(ia) : undefined} />)}</ul>}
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
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {listsError && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-600">{listsError}</p>}

      {/* Header band */}
      <section aria-label="Lead summary" className={cn("relative isolate overflow-clip rounded-card p-4 text-white shadow-lg sm:p-6", RECORD_BAND)}>
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <p className="text-sm text-white/65">Lead{lead.source_name ? ` from ${lead.source_name}` : ""}, added {formatDateTime(lead.created_at)}</p>
            <h2 className="break-words text-xl font-semibold tracking-[-0.015em] sm:text-[28px]">{leadName}</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/75">
              <span className="tabular-nums">{lead.phone || "No phone"}</span>
              {lead.email && <span className="break-all">{lead.email}</span>}
              {lead.branch_name && <span className="capitalize">{lead.branch_name}</span>}
              <span className="inline-flex items-center gap-1.5">Owner <PersonChip name={lead.assigned_name} className="text-white [&>span:first-child]:bg-white/15 [&>span:first-child]:text-white" /></span>
            </div>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2 max-sm:[&>*]:w-full sm:flex sm:flex-wrap sm:items-center">
            {telHref && <a href={telHref} className={buttonClass("primary", "md")}><Phone className="size-4" aria-hidden="true" />Call</a>}
            <WhatsAppButton leadId={lead.id} alreadySent={lead.whatsapp_sent} onDark onSent={() => { void onRefresh(); }} />
            {lead.phone && (
              <a href={whatsAppChatUrl(lead.phone, `Hi ${lead.first_name ?? "there"}, `)} target="_blank" rel="noopener noreferrer"
                className={buttonClass("secondary", "md", ON_DARK_BUTTON)}>
                <WhatsAppIcon />Chat
              </a>
            )}
            {!converted && <Button className={ON_DARK_BUTTON} onClick={onEdit} leadingIcon={<Pencil className="size-4" aria-hidden="true" />}>Edit</Button>}
          </div>
        </div>
        <div className="mt-4 border-t border-white/10 pt-3 sm:mt-5 sm:pt-4">
          <p className="mb-2 text-xs font-medium text-white/60">Status</p>
          {statuses.length === 0 ? <p className="text-xs text-white/60">Loading statuses…</p> : <RecordTrack label="Lead status" steps={steps} closed={closed} disabled={!canMove} />}
          <p className="mt-2 text-xs text-white/55">
            {statusBusy ? "Saving…" : converted ? "Converted leads keep their status. Work them from the contact." : "Choose a status to change it."}
          </p>
          {statusError && <p role="alert" className="mt-2 inline-block rounded-md bg-danger-600/90 px-2 py-1 text-xs text-white">{statusError}</p>}
        </div>
      </section>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Next step: first on phones, top of the side column on desktop */}
        <section aria-label="Next step" className="relative overflow-hidden rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5 lg:col-start-2 lg:row-start-1">
          <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-1", !converted && CLOSED_STATUSES.has(lead.status) ? "bg-danger-600" : "bg-brand-gradient")} />
          {converted ? (
            <>
              <p className="text-xs font-medium text-brand-700">Outcome</p>
              <h2 className="mt-1 text-base font-semibold text-navy-900">Converted to a contact</h2>
              <p className="mt-1 text-sm text-navy-600">Quotes, sales and the deal stage now live on the contact.</p>
              {lead.contact_id && (
                <Link href={`/dashboard/contacts/${lead.contact_id}`} className={buttonClass("primary", "md", "mt-4 w-full")}>
                  <UserRoundCheck className="size-4" aria-hidden="true" />Open contact
                </Link>
              )}
            </>
          ) : CLOSED_STATUSES.has(lead.status) ? (
            <>
              <p className="text-xs font-medium text-danger-600">Outcome</p>
              <h2 className="mt-1 text-base font-semibold text-navy-900">Closed as {statuses.find((s) => s.value === lead.status)?.label ?? lead.status.replaceAll("_", " ")}</h2>
              <p className="mt-1 text-sm text-navy-600">To work this lead again, choose an open status above.</p>
              <Button className="mt-4 w-full" onClick={() => setShowLogModal(true)} leadingIcon={<NotebookPen className="size-4" aria-hidden="true" />}>Log activity</Button>
            </>
          ) : (
            <>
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
                  <h2 className="mt-1 text-base font-semibold text-navy-900">{lead.status === "new" ? "Make the first call" : "No follow-up planned"}</h2>
                  <p className="mt-1 text-sm text-navy-600">Log what happened, then plan the next call or visit.</p>
                </>
              )}
              <div className="mt-4 grid gap-2">
                <Button variant="primary" onClick={() => setShowLogModal(true)} leadingIcon={<NotebookPen className="size-4" aria-hidden="true" />}>Log activity</Button>
                {canCreateFollowup && <Button onClick={() => setShowFollowupModal(true)} leadingIcon={<CalendarPlus className="size-4" aria-hidden="true" />}>Plan follow-up</Button>}
                {canConvert && <Button onClick={onConvert} leadingIcon={<ArrowRightLeft className="size-4" aria-hidden="true" />}>Convert to contact</Button>}
              </div>
            </>
          )}
        </section>

        <section aria-label="Lead work" className="min-w-0 rounded-card border border-navy-200/70 bg-white px-4 pb-5 pt-2 shadow-card sm:px-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start">
          <Tabs items={tabs} value={tab} onValueChange={(value) => setTab(value as LeadTab)} />
        </section>

        <RecordPanel title="Details" className="lg:col-start-2 lg:self-start">
          <RecordFacts items={[
            { label: "Source", value: lead.source_name },
            { label: "Branch", value: lead.branch_name && <span className="capitalize">{lead.branch_name}</span> },
            { label: "Email", value: lead.email && <span className="break-all">{lead.email}</span> },
            { label: "Address", value: lead.address },
            { label: "WhatsApp", value: lead.whatsapp_sent ? (lead.whatsapp_sent_at ? `Sent ${formatDateTime(lead.whatsapp_sent_at)}` : "Sent") : "Not sent" },
            { label: "Tags", value: lead.tags && lead.tags.length > 0 ? lead.tags.join(", ") : null },
            { label: "Added by", value: lead.created_by_name },
            { label: "Notes", value: lead.notes && <span className="whitespace-pre-line">{lead.notes}</span> },
          ]} />
        </RecordPanel>
      </div>

      {showLogModal && <LeadActivityLogModal leadId={leadId} leadName={leadName} onSaved={handleInteractionSaved} onCancel={() => setShowLogModal(false)} />}
      {showFollowupModal && <LeadFollowupModal leadId={leadId} leadName={leadName} onSaved={handleInteractionSaved} onCancel={() => setShowFollowupModal(false)} />}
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

function WhatsAppIcon() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-2.9.8.8-2.8-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.4 3.9 2.6 1 2.6.7 3.1.6.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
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
