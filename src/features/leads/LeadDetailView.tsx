"use client";

/**
 * A lead's page: /dashboard/leads/{id}. Same frame as the contact, sale and quote pages (top bar, back link,
 * then the record). `?tab=followups` or `?tab=activity` opens that tab first. Edit opens the lead form
 * (which also deletes); Convert opens the convert flow, and a converted lead points to its contact.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { isLeadHead } from "@/lib/shared/roles";
import { listBranches, listLeadSources, type BranchOption, type LeadSource } from "@/features/contacts/api/contacts";
import { getLead, listLeadStatuses, type Lead, type LeadStatusOption } from "@/features/leads/api/leads";
import ConvertLeadModal from "@/features/leads/components/ConvertLeadModal";
import LeadModal from "@/features/leads/components/LeadModal";
import LeadRecord, { type LeadTab } from "@/features/leads/components/LeadRecord";
import { useLeadConvert } from "@/features/leads/hooks/useLeadConvert";

const TABS: LeadTab[] = ["history", "activity", "followups"];
const CARD = "rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5";

export default function LeadDetailView({ leadIdParam }: { leadIdParam: string }) {
  const leadId = Number(leadIdParam);
  const idIsValid = Number.isInteger(leadId) && leadId > 0;
  const { token, user } = useAuth();
  const canManage = isLeadHead(user);
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as LeadTab | null;
  const initialTab = tabParam && TABS.includes(tabParam) ? tabParam : undefined;

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(idIsValid);
  const [loadError, setLoadError] = useState<{ title: string; message: string } | null>(null);
  const [editing, setEditing] = useState(false);

  const [statuses, setStatuses] = useState<LeadStatusOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const showError = (caught: unknown) => {
    if (caught instanceof ApiError && (caught.status === 404 || caught.status === 403)) {
      setLoadError({ title: "Lead not found", message: "This lead does not exist, or you do not have access to it." });
    } else {
      setLoadError({ title: "Could not load this lead", message: caught instanceof ApiError ? caught.message : "Check your connection and try again." });
    }
  };

  useEffect(() => {
    if (!token || !idIsValid) return;
    let cancelled = false;
    getLead(token, leadId)
      .then((next) => { if (!cancelled) { setLead(next); setLoadError(null); } })
      .catch((caught) => { if (!cancelled) showError(caught); })
      .finally(() => { if (!cancelled) setLoading(false); });
    listLeadStatuses(token).then((list) => { if (!cancelled) setStatuses(list); }).catch(() => {});
    listBranches(token).then((list) => { if (!cancelled) setBranches(list); }).catch(() => {});
    listLeadSources(token).then((list) => { if (!cancelled) setLeadSources(list); }).catch(() => {});
    // The employee list feeds the head-only "Assign to" picker; staff would get a 403.
    if (canManage) listAllEmployees(token).then(({ employees: all }) => { if (!cancelled) setEmployees(all.filter((e) => e.is_active !== false)); }).catch(() => {});
    return () => { cancelled = true; };
  }, [token, leadId, idIsValid, canManage]);

  const refresh = useCallback(async () => {
    if (!token) return;
    try { setLead(await getLead(token, leadId)); } catch (caught) { showError(caught); }
  }, [token, leadId]);

  const converter = useLeadConvert(() => {
    void refresh();
    toast.success("Lead converted to a contact.");
  });

  const name = lead ? `${lead.first_name ?? ""} ${lead.last_name ?? ""}`.trim() || `Lead #${lead.id}` : "Lead";

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={`${PAGE_TOP_BAR_TITLE} min-w-0 gap-3`}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">{name}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <BackLink sticky href="/dashboard/leads" label="Back to leads" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        {(!idIsValid || loadError) && !lead && (
          <div role="alert" className={CARD}>
            <h2 className="text-sm font-semibold text-navy-900">{loadError?.title ?? "Lead not found"}</h2>
            <p className="mt-1 text-sm text-navy-500">{loadError?.message ?? "This lead does not exist, or you do not have access to it."}</p>
            <Link href="/dashboard/leads" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">Back to leads</Link>
          </div>
        )}

        {idIsValid && loading && !lead && (
          <div role="status" aria-label="Loading lead" aria-busy="true" className="space-y-4">
            <div className="h-44 animate-pulse rounded-card bg-navy-100" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="h-72 animate-pulse rounded-card bg-navy-100" />
              <div className="h-40 animate-pulse rounded-card bg-navy-100" />
            </div>
          </div>
        )}

        {lead && (
          <LeadRecord
            lead={lead}
            statuses={statuses}
            initialTab={initialTab}
            onRefresh={refresh}
            onEdit={() => setEditing(true)}
            onConvert={() => converter.openModal(lead.id, lead)}
          />
        )}
      </main>

      <LeadModal
        leadId={editing && lead ? lead.id : null}
        isCreateOpen={false}
        statuses={statuses}
        branches={branches}
        leadSources={leadSources}
        employees={employees}
        onClose={() => setEditing(false)}
        onConverted={(converting) => { setEditing(false); converter.openModal(converting.id, converting); }}
        onDeleted={() => { toast.success(`${name} deleted.`); router.push("/dashboard/leads"); }}
        onSaved={() => { setEditing(false); toast.success("Lead saved."); void refresh(); }}
      />
      <ConvertLeadModal converter={converter} />
    </div>
  );
}
