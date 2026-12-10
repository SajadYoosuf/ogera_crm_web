"use client";

import { useCallback, useState } from "react";
import { Button, Input, Modal, Select, Textarea } from "@/components/ui";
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
    <Modal
      open
      onClose={onClose}
      busy={saving}
      title="New ticket"
      description="Log a customer issue so it can be tracked to resolution."
      footer={<>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="primary" type="submit" form="new-ticket-form" loading={saving} disabled={!subject.trim()}>Create ticket</Button>
      </>}
    >
      <form id="new-ticket-form" onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <Input
          label="Subject" required data-autofocus
          value={subject} onChange={(e) => setSubject(e.target.value)}
          placeholder="Briefly describe the issue"
        />
        <Textarea
          label="Description" rows={3}
          value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder="Add more context (optional)"
        />
        <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
          <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)}>
            {PRIORITY_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </Select>
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">None</option>
            {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </Select>
        </div>
        <SearchPicker
          label="Contact (optional)"
          placeholder="Search by name or phone…"
          selected={contact}
          onSelect={setContact}
          search={searchContacts}
        />
        <Select label="Assign to" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
          <option value="">Unassigned</option>
          {employees.map((emp) => <option key={emp.id} value={String(emp.id)}>{emp.name}</option>)}
        </Select>
        {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700">{error}</p>}
      </form>
    </Modal>
  );
}
