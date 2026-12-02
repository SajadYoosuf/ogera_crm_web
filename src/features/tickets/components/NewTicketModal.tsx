"use client";

import { useCallback, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import SearchPicker, { type PickerItem } from "@/components/SearchPicker";
import { listContacts } from "@/features/contacts/api/contacts";
import type { Employee } from "@/lib/api/auth";
import { createTicket, type TicketPriority } from "../api/tickets";

interface Props {
  employees: Employee[];
  onClose: () => void;
  onCreated: () => void;
}

const PRIORITY_OPTIONS: { value: TicketPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const CATEGORIES = ["Billing", "Technical", "General", "Site Visit", "Sales", "Other"];

export default function NewTicketModal({ employees, onClose, onCreated }: Props) {
  const { token } = useAuth();
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [category, setCategory] = useState("");
  const [contact, setContact] = useState<PickerItem | null>(null);
  const [assigneeId, setAssigneeId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const backdropRef = useRef<HTMLDivElement>(null);

  const searchContacts = useCallback(
    async (query: string): Promise<PickerItem[]> => {
      if (!token) return [];
      const res = await listContacts(token, { search: query, limit: 10 });
      return res.items.map((c) => ({
        id: c.id,
        primary: c.name,
        secondary: c.phone ?? undefined,
      }));
    },
    [token],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !subject.trim()) return;
    setSaving(true);
    setError("");
    try {
      await createTicket(token, {
        subject: subject.trim(),
        description: description.trim() || undefined,
        priority,
        category: category || undefined,
        contact_id: contact?.id ?? null,
        assignee_id: assigneeId ? Number(assigneeId) : null,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the ticket.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => { if (e.target === backdropRef.current && !saving) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-ticket-title"
        className="flex w-full max-w-[540px] flex-col rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EFEFF2] px-6 py-4">
          <h2 id="new-ticket-title" className="text-[17px] font-bold tracking-tight text-[#1A1C21]">New Ticket</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7080] hover:bg-[#F3F4F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
            aria-label="Close"
          >
            <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Body */}
        <form id="new-ticket-form" onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4 overflow-y-auto px-6 py-5">

          {/* Subject */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ticket-subject" className="text-xs font-semibold text-[#3A3E4A]">
              Subject <span className="text-red-500" aria-hidden>*</span>
            </label>
            <input
              id="ticket-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe the issue"
              className="crm-input"
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ticket-description" className="text-xs font-semibold text-[#3A3E4A]">Description</label>
            <textarea
              id="ticket-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add more context (optional)"
              className="crm-input min-h-[80px] resize-y py-2.5"
            />
          </div>

          {/* Priority + Category row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ticket-priority" className="text-xs font-semibold text-[#3A3E4A]">Priority</label>
              <select
                id="ticket-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="crm-input"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ticket-category" className="text-xs font-semibold text-[#3A3E4A]">Category</label>
              <select
                id="ticket-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="crm-input"
              >
                <option value="">None</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Contact picker */}
          <SearchPicker
            label="Contact (optional)"
            placeholder="Search by name or phone…"
            selected={contact}
            onSelect={setContact}
            search={searchContacts}
          />

          {/* Assignee */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ticket-assignee" className="text-xs font-semibold text-[#3A3E4A]">Assign to</label>
            <select
              id="ticket-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="crm-input"
            >
              <option value="">Unassigned</option>
              {employees.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>{emp.name}</option>
              ))}
            </select>
          </div>

          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#EFEFF2] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 rounded-lg border border-[#DEE1E5] bg-white px-4 text-sm font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="new-ticket-form"
            disabled={saving || !subject.trim()}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4D3A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B3E2F] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
          >
            {saving && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" /></svg>
            )}
            Create Ticket
          </button>
        </div>
      </section>
    </div>
  );
}
