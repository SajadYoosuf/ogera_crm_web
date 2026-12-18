"use client";

/**
 * BulkAssignModal — distribute unassigned contacts by source across staff.
 *
 * HOW IT WORKS:
 *   1. Manager opens the modal; it loads GET /contacts/stats for unassigned
 *      counts and GET /employees for the staff list.
 *   2. Manager picks a source (or "Any source") and enters how many contacts
 *      to assign to each employee.
 *   3. Live counter shows "Allocated X / Y" and blocks confirm if over-allocated.
 *   4. Manager can switch source to add more rules — a pending queue accumulates.
 *   5. On confirm, one POST /contacts/bulk-assign is sent with all queued rules.
 *
 * PROPS:
 *   isOpen    — whether the modal is visible
 *   onClose   — called when the modal should close (cancel or after success)
 *   onDone    — called after a successful assign (parent should refresh the list)
 */

import { Button, Modal, Select } from "@/components/ui";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { getContactStats, bulkAssignContacts, type ContactBulkAssignRule } from "@/features/contacts/api/contacts";
import { listEmployees, type Employee } from "@/lib/api/employees";
import Spinner from "@/components/Spinner";

// ── Pending rule — accumulates before the final submit ───────────────────────

type PendingRule = {
  source_id: number | null;
  source_name: string;
  assigned_to: number;
  employeeName: string;
  count: number;
};

// ── Component ─────────────────────────────────────────────────────────────────

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onDone: () => void;
};

export default function ContactsBulkAssignModal({ isOpen, onClose, onDone }: Props) {
  const { token } = useAuth();
  // ── Data loading ─────────────────────────────────────────────────────────────
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [unassignedBySource, setUnassignedBySource] = useState<Record<string, number>>({});
  const [sourceIdByName, setSourceIdByName] = useState<Record<string, number>>({});
  const [totalUnassigned, setTotalUnassigned] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  // ── Current source being configured (name key from stats, or null = any) ─────
  const [selectedSourceName, setSelectedSourceName] = useState<string | null>(null);

  // Per-employee count inputs for the selected source: employeeId → count string
  const [countInputs, setCountInputs] = useState<Record<number, string>>({});

  // ── Accumulated pending rules (can be from multiple sources) ─────────────────
  const [pendingRules, setPendingRules] = useState<PendingRule[]>([]);

  // ── Submit state ─────────────────────────────────────────────────────────────
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // ── Load data when modal opens ────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setLoadError("");
    try {
      const [stats, empList] = await Promise.all([
        getContactStats(token),
        listEmployees(token, { is_active: true, limit: 100 }),
      ]);
      setUnassignedBySource(stats.unassigned_by_source ?? {});
      setTotalUnassigned(stats.total_unassigned ?? 0);
      setEmployees(empList.items);

      // Build a name → id map so we can pass source_id to the API
      // The stats API returns source names; we need to map them to IDs.
      // We get IDs from the stats breakdown keys — but the API only gives names.
      // We load lead sources separately to get the id↔name mapping.
      try {
        const { listLeadSources } = await import("@/features/contacts/api/contacts");
        const sources = await listLeadSources(token);
        const idMap: Record<string, number> = {};
        for (const s of sources) idMap[s.name] = s.id;
        setSourceIdByName(idMap);
      } catch {
        // non-fatal — we'll fall back to null (any source) for unknown names
      }
    } catch {
      setLoadError("Failed to load data. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isOpen) {
      void loadData();
      setSelectedSourceName(null);
      setCountInputs({});
      setPendingRules([]);
      setSubmitError("");
    }
  }, [isOpen, loadData]);

  // ── Derived: unassigned count for the currently selected source ───────────────
  function unassignedForSelected(): number {
    if (selectedSourceName === null) return totalUnassigned;
    return unassignedBySource[selectedSourceName] ?? 0;
  }

  // ── Derived: total allocated for current source in countInputs ────────────────
  function allocatedForCurrent(): number {
    return Object.values(countInputs).reduce((sum, v) => sum + (parseInt(v) || 0), 0);
  }

  // ── Add current inputs as pending rules ───────────────────────────────────────
  function addCurrentToPending() {
    const newRules: PendingRule[] = [];
    for (const emp of employees) {
      const c = parseInt(countInputs[emp.id] ?? "") || 0;
      if (c > 0) {
        newRules.push({
          source_id: selectedSourceName !== null ? (sourceIdByName[selectedSourceName] ?? null) : null,
          source_name: selectedSourceName ?? "Any source",
          assigned_to: emp.id,
          employeeName: emp.name,
          count: c,
        });
      }
    }
    if (newRules.length === 0) return;
    setPendingRules((prev) => {
      const filtered = prev.filter(
        (r) => !(r.source_name === (selectedSourceName ?? "Any source") && newRules.some((nr) => nr.assigned_to === r.assigned_to))
      );
      return [...filtered, ...newRules];
    });
    setCountInputs({});
  }

  // ── Remove a pending rule chip ────────────────────────────────────────────────
  function removePendingRule(idx: number) {
    setPendingRules((prev) => prev.filter((_, i) => i !== idx));
  }

  // ── Final submit ──────────────────────────────────────────────────────────────
  async function handleSubmit() {
    const allRules = [...pendingRules];
    for (const emp of employees) {
      const c = parseInt(countInputs[emp.id] ?? "") || 0;
      if (c > 0) {
        allRules.push({
          source_id: selectedSourceName !== null ? (sourceIdByName[selectedSourceName] ?? null) : null,
          source_name: selectedSourceName ?? "Any source",
          assigned_to: emp.id,
          employeeName: emp.name,
          count: c,
        });
      }
    }
    if (allRules.length === 0) return;
    if (!token) return;

    setIsSubmitting(true);
    setSubmitError("");
    try {
      const apiRules: ContactBulkAssignRule[] = allRules.map(({ source_id, assigned_to, count }) => ({
        source_id,
        assigned_to,
        count,
      }));
      await bulkAssignContacts(token, apiRules);
      onDone();
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Assignment failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Total pending contact count ───────────────────────────────────────────────
  function totalPendingCount(): number {
    const pending = pendingRules.reduce((s, r) => s + r.count, 0);
    const current = allocatedForCurrent();
    return pending + current;
  }

  if (!isOpen) return null;

  const available = unassignedForSelected();
  const allocated = allocatedForCurrent();
  const isOver = allocated > available;
  const hasAnything = pendingRules.length > 0 || allocated > 0;

  const sourceNames = Object.keys(unassignedBySource);

  return (
    <Modal open onClose={onClose} busy={isSubmitting} size="md" title="Bulk Assign Contacts"
      description={!isLoading ? `${totalUnassigned} unassigned contact${totalUnassigned !== 1 ? "s" : ""}` : undefined}
      footer={<><Button disabled={isSubmitting} onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} disabled={!hasAnything || isOver} onClick={() => void handleSubmit()}>{isSubmitting ? "Assigning…" : `Assign ${totalPendingCount()} contact${totalPendingCount() !== 1 ? "s" : ""}`}</Button></>}>
      <div className="space-y-5">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center gap-2"><Spinner size="sm" /><span className="text-sm text-navy-400">Loading…</span></div>
          ) : loadError ? (
            <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600">{loadError}</div>
          ) : totalUnassigned === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-medium text-navy-600">All contacts are assigned</p>
              <p className="text-xs text-navy-400">There are no unassigned contacts right now.</p>
            </div>
          ) : (
            <>
              {/* Unassigned source chips */}
              {sourceNames.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Unassigned by source</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => { setSelectedSourceName(null); setCountInputs({}); }}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        selectedSourceName === null
                          ? "border-brand-600 bg-brand-50 text-brand-700"
                          : "border-navy-200 bg-navy-50 text-navy-600 hover:border-brand-300"
                      }`}
                    >
                      Any source <span className="ml-1 font-semibold">{totalUnassigned}</span>
                    </button>
                    {sourceNames.map((name) => (
                      <button
                        key={name}
                        onClick={() => { setSelectedSourceName(name); setCountInputs({}); }}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          selectedSourceName === name
                            ? "border-brand-600 bg-brand-50 text-brand-700"
                            : "border-navy-200 bg-navy-50 text-navy-600 hover:border-brand-300"
                        }`}
                      >
                        {name} <span className="ml-1 font-semibold">{unassignedBySource[name]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Source selector */}
              <div>
                <label htmlFor="bulk-contact-source" className="mb-1.5 block text-sm font-medium text-navy-700">
                  Assign from source
                </label>
                <div className="flex items-center gap-3">
                  <Select
                    id="bulk-contact-source"
                    value={selectedSourceName ?? ""}
                    onChange={(e) => {
                      setSelectedSourceName(e.target.value === "" ? null : e.target.value);
                      setCountInputs({});
                    }}
                    className="flex-1 rounded-xl border border-navy-200 px-3 py-2 text-sm text-navy-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  >
                    <option value="">Any source</option>
                    {sourceNames.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </Select>
                  <span className="text-sm text-navy-500 whitespace-nowrap">{available} available</span>
                </div>
              </div>

              {/* Staff rows */}
              {employees.length > 0 ? (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Assign contacts to staff</p>
                  <div className="space-y-2">
                    {employees.map((emp) => (
                      <div key={emp.id} className="flex items-center gap-3 rounded-xl border border-navy-100 bg-navy-50 px-3 py-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white shrink-0">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-navy-800">{emp.name}</p>
                          <p className="text-xs text-navy-400 capitalize">{emp.role}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min={0}
                            max={available}
                            value={countInputs[emp.id] ?? ""}
                            onChange={(e) => setCountInputs((prev) => ({ ...prev, [emp.id]: e.target.value }))}
                            placeholder="0"
                            className="w-16 rounded-lg border border-navy-200 bg-white px-2 py-1 text-center text-sm text-navy-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                          />
                          <span className="text-xs text-navy-400">contacts</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Allocation counter */}
                  {allocated > 0 && (
                    <div className={`mt-3 flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium ${
                      isOver ? "bg-danger-50 text-danger-600" : "bg-success-50 text-success-600"
                    }`}>
                      <span>Allocated: {allocated} / {available}</span>
                      {isOver ? (
                        <span className="text-xs">⚠ Exceeds available ({available})</span>
                      ) : (
                        <span className="text-xs">✓ OK</span>
                      )}
                    </div>
                  )}

                  {/* Add to queue button (for multi-source workflows) */}
                  {allocated > 0 && !isOver && (
                    <button
                      onClick={addCurrentToPending}
                      className="mt-2 w-full rounded-xl border border-dashed border-brand-300 bg-brand-50/50 py-2 text-xs font-medium text-brand-700 hover:bg-brand-50 transition-colors"
                    >
                      + Add to queue &amp; configure another source
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-sm text-navy-400">No active employees found.</p>
              )}

              {/* Pending rules queue */}
              {pendingRules.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Pending assignments</p>
                  <div className="flex flex-wrap gap-2">
                    {pendingRules.map((rule, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-full bg-navy-100 px-3 py-1 text-xs text-navy-700"
                      >
                        {rule.source_name} → {rule.count} to {rule.employeeName}
                        <button
                          onClick={() => removePendingRule(idx)}
                          className="ml-1 text-navy-400 hover:text-navy-700"
                          aria-label="Remove"
                        >×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {submitError && (
                <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600">{submitError}</div>
              )}
            </>
          )}
        
      </div>
    </Modal>
  );
}
