"use client";

/**
 * AssignLeadModal — pick who owns a lead. Opened from "Assign to…" in the ⋮ menu on phones, where the old
 * in-card dropdown took a whole row. One tap on a name assigns the lead and closes the list.
 */

import { Modal, cn } from "@/components/ui";

type Employee = { id: number; name: string };

type Props = {
  open: boolean;
  leadName: string;
  currentId: number | null;
  employees: Employee[];
  busy?: boolean;
  onPick: (employeeId: number | null) => void;
  onClose: () => void;
};

export default function AssignLeadModal({ open, leadName, currentId, employees, busy = false, onPick, onClose }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Assign to" description={leadName} size="sm" busy={busy}>
      <ul className="-mx-2 max-h-[55dvh] overflow-y-auto" role="listbox" aria-label="Employees">
        <Option label="Unassigned" selected={currentId == null} disabled={busy} onClick={() => onPick(null)} muted />
        {employees.map((emp) => (
          <Option key={emp.id} label={emp.name} selected={currentId === emp.id} disabled={busy} onClick={() => onPick(emp.id)} />
        ))}
      </ul>
    </Modal>
  );
}

function Option({ label, selected, disabled, onClick, muted = false }: { label: string; selected: boolean; disabled: boolean; onClick: () => void; muted?: boolean }) {
  return (
    <li role="none">
      <button
        type="button" role="option" aria-selected={selected} disabled={disabled} onClick={onClick}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-3 text-left text-[15px] transition-colors hover:bg-navy-50 disabled:opacity-50",
          selected ? "bg-brand-50 font-semibold text-brand-800" : muted ? "text-navy-500" : "text-navy-900",
        )}
      >
        <span className="truncate">{label}</span>
        {selected && <span aria-hidden="true" className="text-brand-600">✓</span>}
      </button>
    </li>
  );
}
