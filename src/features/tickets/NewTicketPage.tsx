"use client";

/** /dashboard/tickets/new — log a problem: what is wrong on the left, who and how urgent on the right. */

import { useMarkFormSaved } from "@/components/FreshForm";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import SearchPicker, { type PickerItem } from "@/components/SearchPicker";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Input, SegmentedControl, Select, Textarea, buttonClass, toast } from "@/components/ui";
import { RecordPanel } from "@/components/ui/Record";
import { useAuth } from "@/context/AuthContext";
import { listContacts } from "@/features/contacts/api/contacts";
import { createTicket, type TicketPriority } from "./api/tickets";
import { CATEGORIES, PRIORITIES, useAgents } from "./shared";

export default function NewTicketPage() {
  const router = useRouter();
  const markSaved = useMarkFormSaved();
  const { token } = useAuth();
  const { agents, canAssign, me } = useAgents();
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [category, setCategory] = useState("");
  const [contact, setContact] = useState<PickerItem | null>(null);
  const [assignee, setAssignee] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const searchContacts = useCallback(async (query: string): Promise<PickerItem[]> => {
    if (!token) return [];
    const res = await listContacts(token, { search: query, limit: 10 });
    return res.items.map((c) => ({ id: c.id, primary: c.name, secondary: c.phone ?? undefined }));
  }, [token]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token || !subject.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const created = await createTicket(token, {
        subject: subject.trim(),
        description: description.trim() || undefined,
        priority,
        category: category || undefined,
        contact_id: contact?.id ?? null,
        assignee_id: assignee ? Number(assignee) : null,
      });
      toast.success(`${created.ticket_number} created.`);
      markSaved();
      router.replace(`/dashboard/tickets/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the ticket.");
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">New ticket</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <BackLink sticky href="/dashboard/tickets" label="Back to support" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        <form onSubmit={(e) => void submit(e)} className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <RecordPanel title="The problem">
            <div className="space-y-4">
              <Input label="Subject" required autoFocus value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={500} placeholder="e.g. Water tank leaking at the joint" />
              <Textarea label="Details" rows={7} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={10000} placeholder="What the customer said, and what has been tried" />
              <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">None</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              <SearchPicker label="Customer (optional)" placeholder="Search by name or phone…" selected={contact} onSelect={setContact} search={searchContacts} />
            </div>
          </RecordPanel>

          <aside className="space-y-4 lg:sticky lg:top-[140px]">
            <RecordPanel title="How urgent">
              <SegmentedControl label="Priority" value={priority} onValueChange={(v) => { if (v) setPriority(v as TicketPriority); }} options={PRIORITIES.map((p) => ({ value: p.value, label: p.label }))} />
              <p className="mt-2 text-xs text-navy-500">{PRIORITIES.find((p) => p.value === priority)?.hint}</p>
            </RecordPanel>
            <RecordPanel title="Who handles it">
              <Select aria-label="Assign to" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                <option value="">Nobody yet</option>
                {canAssign
                  ? agents.map((a) => <option key={a.id} value={String(a.id)}>{a.name}</option>)
                  : me && <option value={String(me.id)}>Me</option>}
              </Select>
            </RecordPanel>
            {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700">{error}</p>}
            <div className="flex gap-2">
              <Button type="submit" variant="primary" className="flex-1" loading={saving} disabled={!subject.trim()}>Create ticket</Button>
              <Link href="/dashboard/tickets" className={buttonClass("secondary")}>Cancel</Link>
            </div>
          </aside>
        </form>
      </main>
    </div>
  );
}
