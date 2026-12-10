"use client";

import { useState } from "react";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { getTargets, saveTargets } from "./api/employeeAnalytics";
import { useApi } from "./hooks/useApi";
import { useUrlState } from "./hooks/useUrlState";
import { formatValue } from "./kpi";
import SectionNav from "./SectionNav";
import { Pager, SaveBar, TargetRow } from "./components/targets";
import { Banner, Card, Note, Skeleton } from "./components/ui";
import { cleanAmount, filterPeople, metricTotals, pageOf, type Show } from "./targetList";

const thisMonth = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);
const SHOWS: { key: Show; label: string }[] = [{ key: "all", label: "Everyone" }, { key: "unset", label: "No target yet" }, { key: "behind", label: "Behind" }];

export default function TargetsView() {
  const { token } = useAuth();
  const { get, setMany } = useUrlState();
  const month = /^\d{4}-\d{2}$/.test(get("month") ?? "") ? (get("month") as string) : thisMonth();
  const { data, loading, error, retryable, reload, replace } = useApi(`targets|${month}`, (t) => getTargets(t, month));
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const dirty = Object.keys(edits).length;
  const keyOf = (id: number, metric: string) => `${id}|${metric}`;

  const [query, setQuery] = useState("");
  const [bulk, setBulk] = useState("");
  const metric = data?.metrics.find((m) => m.key === get("metric")) ?? data?.metrics[0];
  const show: Show = SHOWS.find((s) => s.key === get("show"))?.key ?? "all";
  const matched = data && metric ? filterPeople(data.employees, metric.key, query, show) : [];
  const paged = pageOf(matched, Number(get("page") ?? 1));
  const totals = data && metric ? metricTotals(data.employees, metric.key) : null;

  /** Fills the boxes only; nothing is stored until Save, so it can be checked or discarded first. */
  function applyToAll() {
    if (!metric || !bulk) return;
    for (const p of matched) change(p.id, metric.key, p.targets[metric.key], bulk);
    setBulk("");
  }

  const shown = (id: number, metric: string, saved: number | string | undefined) => edits[keyOf(id, metric)] ?? (saved === undefined ? "" : String(saved));
  function change(id: number, metric: string, saved: number | string | undefined, value: string) {
    setMessage(null);
    setEdits((prev) => {
      const next = { ...prev };
      if (value === (saved === undefined ? "" : String(saved))) delete next[keyOf(id, metric)]; else next[keyOf(id, metric)] = value;
      return next;
    });
  }

  async function save() {
    if (!token || saving || dirty === 0) return;
    const rows = Object.entries(edits).map(([k, v]) => {
      const [id, metric] = k.split("|");
      return { employee_id: Number(id), metric, value: v.trim() === "" ? null : v.trim() };
    });
    setSaving(true);
    try {
      replace(await saveTargets(token, month, rows));
      setEdits({});
      setMessage({ tone: "ok", text: `Saved ${rows.length} ${rows.length === 1 ? "target" : "targets"}.` });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof ApiError ? e.message : "Could not save the targets." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}><h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Targets</h1></div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>
      <SectionNav />
      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-4 px-4 pb-10 pt-5 sm:px-7">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="min-w-0 sm:w-56"><span className="crm-field-label">Month</span>
            <input type="month" className="crm-input w-full" value={month} onChange={(e) => {
              if (dirty && !window.confirm("Changing the month discards your unsaved targets. Continue?")) return;
              setEdits({}); setMessage(null);
              setMany({ month: e.target.value && e.target.value !== thisMonth() ? e.target.value : null, page: null });
            }} />
          </label>
          <p className="max-w-xl text-xs text-[#6B7080]">One number per person for the month. Progress comes from live data. Clear a box to remove its target.</p>
        </div>

        {error ? <Banner message={error} retryable={retryable} onRetry={reload} stale={!!data} /> : null}
        {!data && loading ? <Skeleton rows={6} /> : null}
        {data && data.employees.length === 0 ? <Note>No employees to set targets for yet.</Note> : null}

        {data && metric && totals && data.employees.length > 0 ? (
          <>
            <div role="group" aria-label="Target type" className="flex min-w-0 gap-2 overflow-x-auto pb-1">
              {data.metrics.map((m) => {
                const set_ = data.employees.filter((p) => p.targets[m.key] !== undefined).length;
                const on = m.key === metric.key;
                return (
                  <button key={m.key} type="button" aria-pressed={on} onClick={() => { setBulk(""); setMany({ metric: m.key, page: null }); }}
                    className={`min-h-14 shrink-0 rounded-2xl border px-4 py-2 text-left ${on ? "border-[#0E4D3A] bg-[#0E4D3A]" : "border-[#E6EBE8] bg-white hover:bg-[#F4FBF7]"}`}>
                    <span className={`block text-[13px] font-semibold ${on ? "text-white" : "text-[#1A1C21]"}`}>{m.label}</span>
                    <span className={`block text-[11.5px] tabular-nums ${on ? "text-[#CDE7DA]" : "text-[#8A8F9C]"}`}>{set_} of {data.employees.length} set</span>
                  </button>
                );
              })}
            </div>

            <Card>
              <p className="text-sm text-[#3A3E4A]">
                {totals.count
                  ? <>Team: <b className="tabular-nums">{formatValue(totals.achieved, metric.kind)}</b> of <b className="tabular-nums">{formatValue(totals.target, metric.kind)}</b>{totals.percent !== null ? ` (${totals.percent}%)` : ""}, across {totals.count} {totals.count === 1 ? "person" : "people"} with a target.</>
                  : `Nobody has a ${metric.label.toLowerCase()} target for this month yet.`}
              </p>
              <div className="mt-4 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="min-w-0 sm:w-60"><span className="crm-field-label">Find someone</span>
                    <input type="search" className="crm-input w-full" placeholder="Name or role" value={query} onChange={(e) => { setQuery(e.target.value); if (get("page")) setMany({ page: null }); }} />
                  </label>
                  <label className="min-w-0 sm:w-44"><span className="crm-field-label">Show</span>
                    <select className="crm-select w-full" value={show} onChange={(e) => setMany({ show: e.target.value === "all" ? null : e.target.value, page: null })}>
                      {SHOWS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                  </label>
                </div>
                <form className="flex min-w-0 items-end gap-2" onSubmit={(e) => { e.preventDefault(); applyToAll(); }}>
                  <label className="min-w-0 flex-1 sm:w-44 sm:flex-none"><span className="crm-field-label">Same target for {matched.length}</span>
                    <input className="crm-input w-full" inputMode="decimal" placeholder="Amount" value={bulk} onChange={(e) => setBulk(cleanAmount(e.target.value))} />
                  </label>
                  <button type="submit" disabled={!bulk || matched.length === 0} className="min-h-11 shrink-0 rounded-full border border-[#E6EBE8] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] hover:bg-[#F4FBF7] disabled:opacity-50">Fill in</button>
                </form>
              </div>

              {matched.length === 0 ? <div className="mt-4"><Note>No one matches these filters.</Note></div> : (
                <>
                  <ul aria-label={`${metric.label} targets`} className="mt-4 divide-y divide-[#EEF1EF] border-t border-[#EEF1EF]">
                    {paged.items.map((p) => (
                      <TargetRow key={`${p.id}-${metric.key}`} person={p} metric={metric.key} kind={metric.kind} label={metric.label}
                        value={shown(p.id, metric.key, p.targets[metric.key])} changed={keyOf(p.id, metric.key) in edits}
                        onChange={(v) => change(p.id, metric.key, p.targets[metric.key], cleanAmount(v))} href={`/dashboard/employee-analytics/employee/${p.id}`} />
                    ))}
                  </ul>
                  <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={matched.length} onPage={(n) => setMany({ page: n > 1 ? String(n) : null })} />
                </>
              )}
            </Card>

            <SaveBar dirty={dirty} saving={saving} message={message} onSave={() => void save()} onDiscard={() => { setEdits({}); setMessage(null); }} />
          </>
        ) : null}
      </div>
    </div>
  );
}
