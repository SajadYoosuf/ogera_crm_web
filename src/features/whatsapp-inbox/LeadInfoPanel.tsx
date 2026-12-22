"use client";

/**
 * LeadInfoPanel — the right panel: who the customer is and who owns the conversation.
 * Admin/manager can reassign; everyone else sees the assignee read-only.
 * A chat with someone who is not a lead yet shows only the WhatsApp name and number.
 * Mount it with key={conversation id}.
 */

import Link from "next/link";
import { SelectMenu, buttonClass, toast } from "@/components/ui";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getLead, listLeadStatuses, updateLead, type Lead, type LeadStatusOption } from "@/features/leads/api/leads";
import { isHeadRole } from "@/lib/shared/roles";
import { fetchEmployees, selectEmployees, selectEmployeesStatus } from "@/store/lookupsSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import Spinner from "@/components/Spinner";
import { assignConversation, type ConversationSummary } from "./api";

export default function LeadInfoPanel({
  conversation,
  onAssigned,
}: {
  conversation: ConversationSummary | null;
  onAssigned: () => void;
}) {
  const leadId = conversation?.lead_id ?? null;
  const conversationId = conversation?.id ?? null;
  const { token, user } = useAuth();
  const dispatch = useAppDispatch();
  const employees = useAppSelector(selectEmployees);
  const employeesStatus = useAppSelector(selectEmployeesStatus);
  const head = isHeadRole(user?.role);

  const [lead, setLead] = useState<Lead | null>(null);
  const [error, setError] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState("");
  const [statusOptions, setStatusOptions] = useState<LeadStatusOption[]>([]);
  const [statusBusy, setStatusBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token || leadId === null) return;
    try {
      const row = await getLead(token, leadId);
      setLead(row);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load lead details.");
    }
  }, [token, leadId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (head && token && employeesStatus === "idle") void dispatch(fetchEmployees(token));
  }, [head, token, employeesStatus, dispatch]);

  useEffect(() => {
    if (!token) return;
    listLeadStatuses(token).then(setStatusOptions).catch(() => setStatusOptions([]));
  }, [token]);

  async function changeStatus(next: string) {
    if (!token || leadId === null) return;
    setStatusBusy(true); setAssignError("");
    try {
      await updateLead(token, leadId, { status: next as Lead["status"] });
      toast.success("Status updated.");
      await load();
      onAssigned();
    } catch (caught) {
      setAssignError(caught instanceof ApiError ? caught.message : "Could not change the status.");
    } finally {
      setStatusBusy(false);
    }
  }

  async function assign(employeeId: number) {
    if (!token || conversationId === null) return;
    setAssigning(true); setAssignError("");
    try {
      await assignConversation(token, conversationId, employeeId);
      toast.success(employeeId ? "Conversation assigned." : "Conversation unassigned.");
      await load();
      onAssigned();
    } catch (caught) {
      setAssignError(caught instanceof ApiError ? caught.message : "Could not assign. Please try again.");
    } finally {
      setAssigning(false);
    }
  }

  if (leadId === null) {
    const hidden = conversation?.wa_phone.includes(".");
    return (
      <div className="space-y-3 p-4">
        <p className="text-base font-bold text-navy-900">{conversation?.name ?? "Unknown"}</p>
        {conversation && !hidden && <p className="text-sm text-navy-600">+{conversation.wa_phone}</p>}
        {hidden && <p className="text-sm text-navy-500">This person hides their phone number on WhatsApp.</p>}
        <p className="rounded-lg bg-navy-50 p-3 text-xs text-navy-500">
          {conversation?.contact_id ? "This number is a saved contact, not a lead." : "This number is not a lead or contact yet."}
        </p>
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="p-4 text-sm text-danger-600">
        {error}
        <button type="button" onClick={() => void load()} className="ml-2 font-semibold underline">Retry</button>
      </div>
    );
  }
  if (!lead) return (
    <div className="flex items-center justify-center gap-2 p-4">
      <Spinner size="sm" /><span className="text-sm text-gray-500">Loading…</span>
    </div>
  );

  const name = `${lead.first_name ?? ""} ${lead.last_name ?? ""}`.trim() || lead.phone || "Unknown";
  const assignable = employees.filter((e) => e.is_active && !e.deleted_at && !isHeadRole(e.role));

  return (
    <div className="space-y-5 p-4">
      <div>
        <p className="text-base font-bold text-navy-900">{name}</p>
        {lead.phone && <a href={`tel:${lead.phone}`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700">{lead.phone}</a>}
        {lead.email && <p className="truncate text-sm text-navy-500">{lead.email}</p>}
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-2"><dt className="text-navy-500">Source</dt><dd className="font-medium text-navy-900">{lead.source_name ?? "—"}</dd></div>
        <div className="flex justify-between gap-2"><dt className="text-navy-500">Branch</dt><dd className="font-medium text-navy-900">{lead.branch_name ?? "—"}</dd></div>
        {!head && (
          <div className="flex justify-between gap-2"><dt className="text-navy-500">Assigned to</dt><dd className="font-medium text-navy-900">{lead.assigned_name ?? "Unassigned"}</dd></div>
        )}
      </dl>
      <SelectMenu
        label="Lead status"
        value={lead.status}
        disabled={statusBusy || statusOptions.length === 0}
        onValueChange={(v) => void changeStatus(v)}
        options={statusOptions.some((o) => o.value === lead.status) ? statusOptions.map((o) => ({ value: o.value, label: o.label })) : [{ value: lead.status, label: lead.status.replaceAll("_", " ") }, ...statusOptions.map((o) => ({ value: o.value, label: o.label }))]}
      />
      {head && (
        <SelectMenu
          label="Assigned to"
          value={lead.assigned_to ? String(lead.assigned_to) : ""}
          placeholder="Unassigned"
          disabled={assigning || employeesStatus === "loading"}
          onValueChange={(v) => void assign(Number(v))}
          options={[
            ...assignable.map((e) => ({ value: String(e.id), label: e.name })),
            ...(lead.assigned_to && !assignable.some((e) => e.id === lead.assigned_to) ? [{ value: String(lead.assigned_to), label: lead.assigned_name ?? `Employee ${lead.assigned_to}` }] : []),
          ]}
        />
      )}
      {assignError && <p role="alert" className="text-xs text-danger-600">{assignError}</p>}
      <Link href={`/dashboard/leads?lead=${lead.id}`} className={buttonClass("secondary", "md", "w-full")}>
        Open lead
      </Link>
    </div>
  );
}
