"use client";

/**
 * BulkAssignModal — distribute unassigned leads by source across staff.
 *
 * HOW IT WORKS:
 *   1. Manager opens the modal; it loads GET /leads/stats for unassigned counts
 *      and GET /employees for the staff list.
 *   2. Manager picks a source (or "Any source") and enters how many leads
 *      to assign to each employee.
 *   3. Live counter shows "Allocated X / Y" and blocks confirm if over-allocated.
 *   4. Manager can switch source to add more rules — a pending queue accumulates.
 *   5. On confirm, one POST /leads/bulk-assign is sent with all queued rules.
 *
 * PROPS:
 *   isOpen    — whether the modal is visible
 *   onClose   — called when the modal should close (cancel or after success)
 *   onDone    — called after a successful assign (parent should refresh the list)
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button, CONTROL_BASE, Modal, Select } from "@/components/ui";
import { getLeadStats, bulkAssignLeads, type BulkAssignRule } from "@/features/leads/api/leads";
import { getEmployeeDirectory, roleLabel, type DirectoryEmployee } from "@/lib/api/employees";
import type { LeadSource } from "@/features/contacts/api/contacts";
import Spinner from "@/components/Spinner";

// ── Workload pill color: green <10, amber 10-20, red >20 ─────────────────────

function workloadPill(count: number) {
  if (count < 10) return { bg: "bg-brand-50", text: "text-brand-700" };
  if (count <= 20) return { bg: "bg-warning-50", text: "text-warning-600" };
  return { bg: "bg-danger-50", text: "text-danger-600" };
}

// ── Pending rule — accumulates before the final submit ───────────────────────

type PendingRule = {
  source_id: number | null;
  assigned_to: number;
  employeeName: string;
  count: number;
};

// ── Component ─────────────────────────────────────────────────────────────────

type Props = {
  isOpen: boolean;
  /** From GET /lead-sources — the same endpoint and data the Contacts source picker uses. */
  leadSources: LeadSource[];
  onClose: () => void;
  onDone: () => void;
};

export default function BulkAssignModal({ isOpen, leadSources, onClose, onDone }: Props) {
  const { token } = useAuth();
  const sourceOptions: { value: number | null; label: string }[] = [
    { value: null, label: "Any source" },
    ...leadSources.map((s) => ({ value: s.id, label: s.name })),
  ];
  const sourceLabel = (id: number | null): string => sourceOptions.find((s) => s.value === id)?.label ?? "Unknown";

  // ── Data loading ─────────────────────────────────────────────────────────────
  const [employees, setEmployees] = useState<DirectoryEmployee[]>([]);
  const [unassignedBySource, setUnassignedBySource] = useState<Record<string, number>>({});
  const [totalUnassigned, setTotalUnassigned] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  // ── Current source being configured ─────────────────────────────────────────
  const [selectedSourceId, setSelectedSourceId] = useState<number | null>(null);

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
      const [stats, directory] = await Promise.all([
        getLeadStats(token),
        getEmployeeDirectory(token),
      ]);
      setUnassignedBySource(stats.unassigned_by_source ?? {});
      const total = Object.values(stats.unassigned_by_source ?? {}).reduce((a, b) => a + b, 0);
      setTotalUnassigned(total);
      setEmployees(directory);
    } catch {
      setLoadError("Failed to load data. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isOpen) {
      void loadData();
      setSelectedSourceId(null);
      setCountInputs({});
      setPendingRules([]);
      setSubmitError("");
    }
  }, [isOpen, loadData]);

  // ── Derived: unassigned count for the currently selected source ───────────────
  function unassignedForSelected(): number {
    if (selectedSourceId === null) return totalUnassigned;
    const name = sourceOptions.find((s) => s.value === selectedSourceId)?.label ?? "";
    return unassignedBySource[name] ?? 0;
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
          source_id: selectedSourceId,
          assigned_to: emp.id,
          employeeName: emp.name,
          count: c,
        });
      }
    }
    if (newRules.length === 0) return;
    // Replace any existing rules for this source from same employees
    setPendingRules((prev) => {
      const filtered = prev.filter(
        (r) => !(r.source_id === selectedSourceId && newRules.some((nr) => nr.assigned_to === r.assigned_to))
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
    // Also include current unsaved inputs
    for (const emp of employees) {
      const c = parseInt(countInputs[emp.id] ?? "") || 0;
      if (c > 0) {
        allRules.push({ source_id: selectedSourceId, assigned_to: emp.id, employeeName: emp.name, count: c });
      }
    }
    if (allRules.length === 0) return;
    if (!token) return;

    setIsSubmitting(true);
    setSubmitError("");
    try {
      const apiRules: BulkAssignRule[] = allRules.map(({ source_id, assigned_to, count }) => ({
        source_id,
        assigned_to,
        count,
      }));
      await bulkAssignLeads(token, apiRules);
      onDone();
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Assignment failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Total pending lead count ──────────────────────────────────────────────────
  function totalPendingCount(): number {
    const pending = pendingRules.reduce((s, r) => s + r.count, 0);
    const current = allocatedForCurrent();
    return pending + current;
  }

  if (!isOpen) return null;
  // (dialogRef is attached to the panel below; the hook itself runs above the early return.)

  const available = unassignedForSelected();
  const allocated = allocatedForCurrent();
  const isOver = allocated > available;
  const hasAnything = pendingRules.length > 0 || allocated > 0;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      busy={isSubmitting}
      title="Bulk assign leads"
      description={isLoading ? "Loading unassigned leads…" : `${totalUnassigned} unassigned lead${totalUnassigned !== 1 ? "s" : ""}`}
      footer={
        <>
          <Button disabled={isSubmitting} onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={isSubmitting} disabled={!hasAnything || isOver} onClick={() => void handleSubmit()}>
            {isSubmitting ? "Assigning…" : `Assign ${totalPendingCount()} lead${totalPendingCount() !== 1 ? "s" : ""}`}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center gap-2"><Spinner size="sm" /><span className="text-sm text-navy-400">Loading…</span></div>
          ) : loadError ? (
            <div role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{loadError}</div>
          ) : (
            <>
              {/* Unassigned source chips */}
              {Object.keys(unassignedBySource).length > 0 && (
                <div>
                  <p className="mb-2 text-[13px] font-medium text-navy-700">Unassigned by source</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(unassignedBySource).map(([name, cnt]) => {
                      const srcOpt = sourceOptions.find((s) => s.label === name);
                      return (
                        <button
                          key={name}
                          onClick={() => { setSelectedSourceId(srcOpt?.value ?? null); setCountInputs({}); }}
                          aria-pressed={selectedSourceId === (srcOpt?.value ?? null)}
                          className={`tap inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${
                            selectedSourceId === (srcOpt?.value ?? null)
                              ? "border-brand-600 bg-brand-50 text-brand-700"
                              : "border-navy-200 bg-white text-navy-600 hover:border-navy-300 hover:text-navy-900"
                          }`}
                        >
                          {name} <span className="ml-1 font-semibold">{cnt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Source selector */}
              <div>
                <label htmlFor="bulk-source" className="mb-1.5 block text-sm font-medium text-navy-700">
                  Assign from source
                </label>
                <div className="flex items-center gap-3">
                  <Select
                    id="bulk-source"
                    value={selectedSourceId ?? "null"}
                    onChange={(e) => {
                      const v = e.target.value;
                      setSelectedSourceId(v === "null" ? null : Number(v));
                      setCountInputs({});
                    }}
                    className={`${CONTROL_BASE} h-10 flex-1 px-3 text-sm`}
                  >
                    {sourceOptions.map((opt) => (
                      <option key={String(opt.value)} value={String(opt.value)}>{opt.label}</option>
                    ))}
                  </Select>
                  <span className="text-sm text-navy-500 whitespace-nowrap">{available} available</span>
                </div>
              </div>

              {/* Staff rows */}
              {employees.length > 0 ? (
                <div>
                  <p className="mb-2 text-[13px] font-medium text-navy-700">Assign leads to staff</p>
                  <div className="space-y-2">
                    {employees.map((emp) => {
                      const pill = emp.open_lead_count == null ? null : workloadPill(emp.open_lead_count);
                      const role = roleLabel(emp);
                      return (
                        <div key={emp.id} className="flex items-center gap-3 rounded-control border border-navy-100 bg-white px-3 py-2">
                          <div aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                            {emp.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-medium text-navy-800">{emp.name}</p>
                              {role && <span className="rounded-md bg-navy-100 px-1.5 py-0.5 text-[11px] font-medium text-navy-600">{role}</span>}
                            </div>
                            {pill && (
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${pill.bg} ${pill.text}`}>
                                  {emp.open_lead_count} open
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              min={0}
                              max={available}
                              value={countInputs[emp.id] ?? ""}
                              onChange={(e) => setCountInputs((prev) => ({ ...prev, [emp.id]: e.target.value }))}
                              placeholder="0"
                              aria-label={`Leads for ${emp.name}`}
                              className={`${CONTROL_BASE} tap h-9 w-16 px-2 text-center text-sm`}
                            />
                            <span className="text-xs text-navy-400">leads</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Allocation counter */}
                  {allocated > 0 && (
                    <div role="status" className={`mt-3 flex items-center justify-between gap-3 rounded-control px-3 py-2 text-sm font-medium ${
                      isOver ? "bg-danger-50 text-danger-600" : "bg-success-50 text-success-600"
                    }`}>
                      <span>Allocated: {allocated} / {available}</span>
                      {isOver ? (
                        <span className="text-xs">More than the {available} available</span>
                      ) : (
                        <span className="text-xs">Within what is available</span>
                      )}
                    </div>
                  )}

                  {/* Add to queue button (for multi-source workflows) */}
                  {allocated > 0 && !isOver && (
                    <button
                      onClick={addCurrentToPending}
                      type="button"
                      className="tap mt-2 min-h-9 w-full rounded-control border border-dashed border-brand-300 bg-brand-50/50 px-3 text-[13px] font-medium text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
                    >
                      Add to queue and set up another source
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-sm text-navy-400">No active employees found.</p>
              )}

              {/* Pending rules queue */}
              {pendingRules.length > 0 && (
                <div>
                  <p className="mb-2 text-[13px] font-medium text-navy-700">Pending assignments</p>
                  <div className="flex flex-wrap gap-2">
                    {pendingRules.map((rule, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-full bg-navy-100 py-0.5 pl-3 pr-1 text-xs text-navy-700"
                      >
                        {sourceLabel(rule.source_id)} → {rule.count} to {rule.employeeName}
                        <button
                          onClick={() => removePendingRule(idx)}
                          type="button"
                          className="tap-square grid size-6 place-items-center rounded-full text-navy-500 hover:bg-navy-200 hover:text-navy-800"
                          aria-label={`Remove ${rule.count} to ${rule.employeeName}`}
                        >×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {submitError && (
                <div role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{submitError}</div>
              )}
            </>
          )}
        </div>
    </Modal>
  );
}
