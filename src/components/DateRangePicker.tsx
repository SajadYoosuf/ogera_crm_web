"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { istToday, shiftDate } from "./DatePicker";

/** Values are `YYYY-MM-DD` strings ("" = open ended). All arithmetic is on UTC dates so it never drifts with the browser timezone. */

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const parse = (value: string) => { const [y, m, d] = value.split("-").map(Number); return { y, m: m - 1, d }; };
const toKey = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const dayCount = (a: string, b: string) => { const n = Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1; return n === 1 ? "1 day" : `${n} days`; };
const short = (value: string, withYear: boolean) => { const { y, m, d } = parse(value); return `${d} ${MONTHS[m].slice(0, 3)}${withYear ? ` ${y}` : ""}`; };

const Chevron = ({ dir }: { dir: "left" | "right" }) => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
  </svg>
);

/** Month shown on the left: the start date's month, or last month so that the right side shows this month. Never later than last month, since the right one cannot be in the future. */
function leftMonthFor(from: string, today: string) {
  const base = parse(from || today);
  const last = new Date(Date.UTC(parse(today).y, parse(today).m - 1, 1));
  const wanted = from ? new Date(Date.UTC(base.y, base.m, 1)) : last;
  const left = wanted > last ? last : wanted;
  return { y: left.getUTCFullYear(), m: left.getUTCMonth() };
}

function monthCells(y: number, m: number) {
  const offset = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // Monday-first
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const out: (string | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= days; d++) out.push(toKey(y, m, d));
  return out;
}

type Props = { label: string; from: string; to: string; onChange: (from: string, to: string) => void; className?: string;
  /** Form-field look: the caller shows the label above, so the trigger only shows the value, in regular weight. */
  bare?: boolean;
  /** Let days after today be picked (for schedules). Off by default: reports only look back. */
  allowFuture?: boolean;
  /** Replace the built-in look-back presets. */
  presets?: { label: string; from: string; to: string }[];
  /** Hide the clear button when a range is always required. */
  clearable?: boolean;
  /** Start with the calendar open, for a picker that appears because the user just chose to pick dates. */
  defaultOpen?: boolean;
  /** What the button says while no dates are chosen. */
  emptyLabel?: string;
  /** Toolbar look shared with the page tabs and search box: 38px, regular weight, muted label. */
  plain?: boolean };

/** One control for a date range: presets, a calendar where two clicks pick the start and the end, and a clear action. */
export default function DateRangePicker({ label, from, to, onChange, className = "w-full sm:w-64", bare = false, allowFuture = false, presets: customPresets, clearable = true, defaultOpen = false, emptyLabel = "All time", plain = false }: Props) {
  const today = istToday();
  const [open, setOpen] = useState(defaultOpen);
  const [view, setView] = useState(() => leftMonthFor(from, today));
  const [anchor, setAnchor] = useState<string | null>(null); // first click of a range in progress
  // Both ends chosen but not applied yet: the person sees the range and confirms it with Apply.
  const [pending, setPending] = useState<[string, string] | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [top, setTop] = useState(0);
  const [left, setLeft] = useState(16); // where the popover starts below the button (tablet and desktop)
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  // The popover is drawn on <body>: a card with a transform, blur or overflow clip around the button would otherwise trap a fixed popover inside it.
  const canPortal = useSyncExternalStore(() => () => {}, () => true, () => false);

  useEffect(() => {
    if (defaultOpen) placePopover(); // place the popover under the button, as toggle() does
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const down = (event: MouseEvent | TouchEvent) => { const target = event.target as Node; if (rootRef.current && !rootRef.current.contains(target) && !popoverRef.current?.contains(target)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("touchstart", down);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("touchstart", down); document.removeEventListener("keydown", key); window.removeEventListener("resize", close); window.removeEventListener("scroll", close, true); };
  }, [open]);

  const right = useMemo(() => { const d = new Date(Date.UTC(view.y, view.m + 1, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; }, [view]);

  const monthStart = toKey(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1);
  const lastMonthStart = toKey(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1);
  const presets = customPresets ?? [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: shiftDate(today, -1), to: shiftDate(today, -1) },
    { label: "Last 7 days", from: shiftDate(today, -6), to: today },
    { label: "Last 30 days", from: shiftDate(today, -29), to: today },
    { label: "This month", from: monthStart, to: today },
    { label: "Last month", from: lastMonthStart, to: shiftDate(monthStart, -1) },
    { label: "All time", from: "", to: "" },
  ];

  // The range being shown: the one in progress (anchor to hover) or the applied one.
  const [shownFrom, shownTo] = anchor
    ? [anchor, hover ?? anchor].sort()
    : pending ?? [from, to];

  const hasValue = Boolean(from || to);
  const summary = !hasValue ? emptyLabel : from && to ? (from === to ? short(from, true) : `${short(from, parse(from).y !== parse(to).y)} – ${short(to, true)}`) : from ? `From ${short(from, true)}` : `Until ${short(to, true)}`;

  /** Open under the button, lined up with its left edge, and keep the whole popover on screen. */
  function placePopover() {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 36.5 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    setTop(rect.bottom + 8);
    setLeft(Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)));
  }

  function toggle() {
    if (!open) {
      placePopover();
      // Phones show one month only, so with no range yet they open on the current month instead of last month.
      const phoneWithoutRange = !from && window.matchMedia("(max-width: 639px)").matches;
      setView(allowFuture && from ? { y: parse(from).y, m: parse(from).m } : phoneWithoutRange ? { y: parse(today).y, m: parse(today).m } : leftMonthFor(from, today));
      setAnchor(null); setHover(null); setPending(null);
    }
    setOpen((current) => !current);
  }

  function pick(key: string) {
    if (!allowFuture && key > today) return;
    if (!anchor) { setAnchor(key); setHover(key); setPending(null); return; }
    // Second tap: show the whole range and wait for Apply, so nothing is filtered before the person has seen it.
    const [start, end] = [anchor, key].sort();
    setPending([start, end]);
    setAnchor(null); setHover(null);
  }

  function apply() {
    if (!pending) return;
    onChange(pending[0], pending[1]);
    setPending(null); setOpen(false);
  }

  function cancel() {
    setAnchor(null); setHover(null); setPending(null); setOpen(false);
  }

  function applyPreset(range: { from: string; to: string }) {
    onChange(range.from, range.to);
    setAnchor(null); setPending(null); setOpen(false);
  }

  function moveView(delta: number) {
    setView((current) => { const d = new Date(Date.UTC(current.y, current.m + delta, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button type="button" onClick={toggle} aria-haspopup="dialog" aria-expanded={open} aria-label={`${label}: ${summary}`}
        className={plain
          ? `tap flex min-h-11 sm:min-h-9 w-full items-center justify-between gap-2 whitespace-nowrap rounded-control border bg-white px-3 text-sm text-navy-700 shadow-xs transition-colors hover:border-navy-300 ${open ? "border-brand-600 ring-[3px] ring-brand-600/20" : "border-navy-200"}`
          : `tap flex w-full min-h-11 sm:min-h-9 items-center justify-between gap-2 rounded-control border bg-white px-3 text-sm shadow-xs transition-colors hover:border-navy-300 ${open ? "border-brand-600 ring-[3px] ring-brand-600/20" : "border-navy-200"}`}>
        <span className="flex min-w-0 items-center gap-2">
          <svg className="h-4 w-4 shrink-0 text-navy-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M8 3v4M16 3v4M3.5 10h17" /></svg>
          {!bare && <span className="whitespace-nowrap text-navy-500">{label}</span>}
          <span className={`truncate font-medium ${hasValue ? "text-navy-900" : "text-navy-700"}`}>{summary}</span>
        </span>
        {hasValue && clearable ? (
          <span role="button" tabIndex={0} aria-label="Clear dates" onClick={(event) => { event.stopPropagation(); onChange("", ""); }}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); onChange("", ""); } }}
            className="grid size-7 shrink-0 place-items-center rounded-full text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-700">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </span>
        ) : (
          <svg className={`h-4 w-4 shrink-0 text-navy-400 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        )}
      </button>

      {open && canPortal && createPortal(
        <>
          <div className="fixed inset-0 z-[1290] bg-slate-900/30 sm:hidden" aria-hidden="true" />
          <div ref={popoverRef} role="dialog" aria-label={`Choose ${label.toLowerCase()} range`} style={{ top, ["--dp-left" as string]: `${left}px` }} className="fixed inset-x-0 bottom-0 z-[1300] max-h-[90dvh] overflow-y-auto rounded-t-dialog border border-navy-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-lg max-sm:top-auto! sm:inset-x-auto sm:bottom-auto sm:left-(--dp-left) sm:w-[36.5rem] sm:max-w-[calc(100vw-2rem)] sm:rounded-card">
            <div className="flex flex-wrap gap-1.5 pb-3">
              {presets.map((preset) => {
                const active = preset.from === from && preset.to === to;
                return (
                  <button key={preset.label} type="button" onClick={() => applyPreset(preset)}
                    className={`tap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${active ? "border-brand-600 bg-brand-50 text-brand-800" : "border-navy-200 bg-white text-navy-700 hover:border-navy-300 hover:bg-navy-50"}`}>{preset.label}</button>
                );
              })}
            </div>

            <div className="flex gap-6 border-t border-navy-100 pt-3">
              {([{ month: view, side: "left" }, { month: right, side: "right" }] as const).map(({ month, side }) => (
                <div key={side} className={side === "right" ? "hidden sm:block sm:w-[16.5rem]" : "w-full sm:w-[16.5rem]"}>
                  <div className="mb-2 flex h-9 items-center justify-between">
                    {side === "left" ? (
                      <button type="button" onClick={() => moveView(-1)} aria-label="Previous month" className="tap-square grid size-9 place-items-center rounded-control text-navy-600 transition-colors hover:bg-navy-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"><Chevron dir="left" /></button>
                    ) : <span className="hidden h-9 w-9 sm:block" />}
                    <p className="text-[15px] font-semibold tracking-[-0.01em] text-navy-900">{MONTHS[month.m]} {month.y}</p>
                    {/* On phones only the left month shows, so its arrow steps one month; on wider screens the right one carries the arrow. */}
                    {side === "left" ? (
                      <button type="button" onClick={() => moveView(1)} aria-label="Next month" disabled={!allowFuture && toKey(month.y, month.m + 1, 1) > today} className="tap-square grid size-9 place-items-center rounded-control text-navy-600 transition-colors hover:bg-navy-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-30 sm:hidden"><Chevron dir="right" /></button>
                    ) : (
                      <button type="button" onClick={() => moveView(1)} aria-label="Next month" disabled={!allowFuture && toKey(month.y, month.m + 1, 1) > today} className="tap-square grid size-9 place-items-center rounded-control text-navy-600 transition-colors hover:bg-navy-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-30"><Chevron dir="right" /></button>
                    )}
                    {side === "left" && <span className="hidden h-9 w-9 sm:block" />}
                  </div>
                  <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-medium uppercase tracking-wide text-navy-500">
                    {WEEKDAYS.map((day) => <span key={day} className="py-1">{day}</span>)}
                  </div>
                  <div role="grid" aria-label={`${MONTHS[month.m]} ${month.y}`} className="grid grid-cols-7 gap-y-1" onMouseLeave={() => setHover(anchor)}>
                    {monthCells(month.y, month.m).map((key, index) => {
                      if (!key) return <span key={`blank-${index}`} />;
                      const off = !allowFuture && key > today;
                      const isStart = key === shownFrom;
                      const isEnd = key === shownTo;
                      const inRange = Boolean(shownFrom && shownTo && key > shownFrom && key < shownTo);
                      const edge = isStart || isEnd;
                      const col = index % 7;
                      const ranged = Boolean(shownFrom && shownTo && shownFrom !== shownTo);
                      // The band runs edge to edge between the ends; each end shades only its inner half.
                      const band = !ranged ? ""
                        : inRange ? `bg-brand-50 ${col === 0 ? "rounded-l-full" : ""} ${col === 6 ? "rounded-r-full" : ""}`
                        : isStart && col !== 6 ? "bg-linear-to-r from-transparent from-50% to-brand-50 to-50%"
                        : isEnd && col !== 0 ? "bg-linear-to-l from-transparent from-50% to-brand-50 to-50%" : "";
                      const isToday = key === today;
                      return (
                        <div key={key} className={`flex justify-center ${band}`}>
                          <button type="button" role="gridcell" aria-selected={edge} aria-current={isToday ? "date" : undefined} disabled={off} onClick={() => pick(key)} onMouseEnter={() => { if (anchor) setHover(key); }}
                            className={`relative grid aspect-square w-full max-w-11 place-items-center rounded-full text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/40 sm:max-w-9 ${
                              edge ? "bg-brand-600 font-semibold text-white shadow-brand hover:bg-brand-700"
                              : off ? "cursor-not-allowed text-navy-300"
                              : inRange ? "text-brand-800 hover:bg-brand-100"
                              : "text-navy-800 hover:bg-navy-100"} ${isToday && !edge ? "font-semibold text-brand-700" : ""}`}>
                            {parse(key).d}
                            {isToday && <span aria-hidden="true" className={`absolute bottom-1 size-1 rounded-full ${edge ? "bg-white" : "bg-brand-600"}`} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* What to do next, big enough to read: step 1, step 2, then confirm. */}
            <p role="status" aria-live="polite" className="mt-3 rounded-control bg-brand-50 px-3 py-2 text-sm font-medium text-brand-800">
              {pending
                ? <>{pending[0] === pending[1] ? short(pending[0], true) : `${short(pending[0], parse(pending[0]).y !== parse(pending[1]).y)} – ${short(pending[1], true)}`} · {dayCount(pending[0], pending[1])}. Tap Apply to use these dates.</>
                : anchor
                  ? <>Step 2 of 2: start is {short(anchor, true)}. Now tap the end date.</>
                  : "Step 1 of 2: tap the start date."}
            </p>

            <div className="mt-3 flex items-center justify-end gap-2 border-t border-navy-100 pt-3">
              <button type="button" onClick={cancel}
                className="tap rounded-control border border-navy-200 bg-white px-4 py-2 text-sm font-medium text-navy-800 shadow-xs transition-colors hover:bg-navy-50">
                Cancel
              </button>
              <button type="button" onClick={apply} disabled={!pending}
                className="tap rounded-control bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-brand transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-navy-200 disabled:text-navy-500 disabled:shadow-none">
                Apply
              </button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}
