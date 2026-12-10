"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "./cn";

/**
 * Dates are `YYYY-MM-DD` strings throughout, and all arithmetic is on UTC dates, so a calendar never drifts
 * with the browser's timezone. "Today" is India time, the business's day.
 */

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
export const parseKey = (key: string) => { const [y, m, d] = key.split("-").map(Number); return { y, m: m - 1, d }; };
export const toKey = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
export const addDays = (key: string, days: number) => { const { y, m, d } = parseKey(key); return toKey(y, m, d + days); };
const isKey = (value: string | undefined): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** "10 Dec 2026" */
export function formatDateKey(key: string, withWeekday = false) {
  const { y, m, d } = parseKey(key);
  const day = (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7;
  return `${withWeekday ? `${WEEKDAY_NAMES[day].slice(0, 3)}, ` : ""}${d} ${MONTHS[m].slice(0, 3)} ${y}`;
}

function addMonths(view: { y: number; m: number }, delta: number) {
  const date = new Date(Date.UTC(view.y, view.m + delta, 1));
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() };
}

function monthCells(y: number, m: number) {
  const offset = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // weeks start on Monday
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= days; d++) cells.push(toKey(y, m, d));
  while (cells.length % 7) cells.push(null);
  return cells;
}

const Arrow = ({ dir }: { dir: "left" | "right" }) => (
  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
  </svg>
);

export type CalendarProps = {
  /** The picked day, or "" for none. */
  value: string;
  onSelect: (key: string) => void;
  min?: string;
  max?: string;
  /** Shade the days between these two (a range picker's selection). */
  rangeFrom?: string;
  rangeTo?: string;
  /** Called as the pointer moves over days, so a range picker can preview the range. */
  onHoverDay?: (key: string | null) => void;
  /** Which month to open on; defaults to the picked day's month, else this month. */
  initialMonth?: string;
  /** "lg" gives 44px days for the phone sheet. */
  size?: "md" | "lg";
  /** Accessible name of the day grid. */
  label?: string;
  /** Move focus to the picked (or today's) day when the calendar appears. */
  autoFocus?: boolean;
  className?: string;
};

/** A month grid. Arrow keys move by day and week, Page Up/Down by month, Home/End to the week's ends, Enter picks. */
export function Calendar({ value, onSelect, min, max, rangeFrom, rangeTo, onHoverDay, initialMonth, size = "md", label = "Choose a date", autoFocus = false, className }: CalendarProps) {
  const today = todayIst();
  const start = isKey(initialMonth) ? initialMonth : isKey(value) ? value : today;
  const [view, setView] = useState(() => ({ y: parseKey(start).y, m: parseKey(start).m }));
  const [mode, setMode] = useState<"days" | "months">("days");
  const [focusKey, setFocusKey] = useState(start);
  const gridRef = useRef<HTMLDivElement>(null);
  const shouldFocus = useRef(autoFocus);

  const disabled = (key: string) => (isKey(min) && key < min) || (isKey(max) && key > max);
  const cells = useMemo(() => monthCells(view.y, view.m), [view]);

  // After a keyboard move (or on open), put focus on the active day.
  useEffect(() => {
    if (!shouldFocus.current || mode !== "days") return;
    shouldFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusKey}"]`)?.focus({ preventScroll: true });
  }, [focusKey, view, mode]);

  function moveFocus(next: string) {
    if (disabled(next)) return; // a day outside min/max can't take focus
    const { y, m } = parseKey(next);
    shouldFocus.current = true;
    setFocusKey(next);
    if (y !== view.y || m !== view.m) setView({ y, m });
  }

  function onGridKey(event: KeyboardEvent<HTMLDivElement>) {
    const { y, m, d } = parseKey(focusKey);
    const weekday = (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7;
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(focusKey, -1),
      ArrowRight: () => addDays(focusKey, 1),
      ArrowUp: () => addDays(focusKey, -7),
      ArrowDown: () => addDays(focusKey, 7),
      Home: () => addDays(focusKey, -weekday),
      End: () => addDays(focusKey, 6 - weekday),
      PageUp: () => { const t = addMonths({ y, m }, -1); return toKey(t.y, t.m, Math.min(d, new Date(Date.UTC(t.y, t.m + 1, 0)).getUTCDate())); },
      PageDown: () => { const t = addMonths({ y, m }, 1); return toKey(t.y, t.m, Math.min(d, new Date(Date.UTC(t.y, t.m + 1, 0)).getUTCDate())); },
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    moveFocus(move());
  }

  const canPrev = !isKey(min) || toKey(view.y, view.m, 1) > min;
  const canNext = !isKey(max) || toKey(view.y, view.m + 1, 1) <= max;
  const cell = size === "lg" ? "h-11" : "h-11 sm:h-9";
  const [rFrom, rTo] = [rangeFrom, rangeTo].filter(isKey).sort();

  // The roving tab stop: the focused day if it is in this month, else the 1st (or first enabled day).
  const monthHasFocus = cells.includes(focusKey);
  const tabStop = monthHasFocus ? focusKey : cells.find((key) => key && !disabled(key)) ?? null;

  return (
    <div className={cn("select-none", className)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <button type="button" onClick={() => setView((v) => (mode === "days" ? addMonths(v, -1) : { y: v.y - 1, m: v.m }))} disabled={mode === "days" && !canPrev}
          aria-label={mode === "days" ? "Previous month" : "Previous year"}
          className="tap-square grid size-9 place-items-center rounded-control text-navy-600 transition-colors hover:bg-navy-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:pointer-events-none disabled:opacity-30">
          <Arrow dir="left" />
        </button>
        <button type="button" onClick={() => setMode((current) => (current === "days" ? "months" : "days"))} aria-expanded={mode === "months"}
          aria-label={mode === "days" ? `${MONTHS[view.m]} ${view.y}. Choose another month` : `${view.y}. Back to days`}
          className="tap inline-flex h-9 items-center gap-1 rounded-control px-2.5 text-[15px] font-semibold tracking-[-0.01em] text-navy-900 transition-colors hover:bg-navy-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
          {mode === "days" ? `${MONTHS[view.m]} ${view.y}` : view.y}
          <svg className={cn("size-3.5 text-navy-500 transition-transform", mode === "months" && "rotate-180")} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <button type="button" onClick={() => setView((v) => (mode === "days" ? addMonths(v, 1) : { y: v.y + 1, m: v.m }))} disabled={mode === "days" && !canNext}
          aria-label={mode === "days" ? "Next month" : "Next year"}
          className="tap-square grid size-9 place-items-center rounded-control text-navy-600 transition-colors hover:bg-navy-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:pointer-events-none disabled:opacity-30">
          <Arrow dir="right" />
        </button>
      </div>

      {mode === "months" ? (
        <div className="grid grid-cols-3 gap-1.5 py-1" role="group" aria-label={`Months of ${view.y}`}>
          {MONTHS.map((name, m) => {
            const first = toKey(view.y, m, 1);
            const last = toKey(view.y, m + 1, 0);
            const off = (isKey(min) && last < min) || (isKey(max) && first > max);
            const current = view.m === m;
            return (
              <button key={name} type="button" disabled={off} aria-pressed={current}
                onClick={() => { setView({ y: view.y, m }); setMode("days"); }}
                className={cn("tap h-11 rounded-control text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:pointer-events-none disabled:text-navy-300",
                  current ? "bg-brand-600 text-white" : "text-navy-700 hover:bg-brand-50 hover:text-brand-800")}>
                {name.slice(0, 3)}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-medium uppercase tracking-wide text-navy-500" aria-hidden="true">
            {WEEKDAYS.map((day) => <span key={day} className="py-1">{day}</span>)}
          </div>
          <div ref={gridRef} role="grid" aria-label={`${label}, ${MONTHS[view.m]} ${view.y}`} onKeyDown={onGridKey} onMouseLeave={() => onHoverDay?.(null)} className="grid grid-cols-7 gap-y-1">
            {cells.map((key, index) => {
              if (!key) return <span key={`blank-${index}`} aria-hidden="true" />;
              const off = disabled(key);
              const selected = key === value || key === rFrom || key === rTo;
              const inRange = !!rFrom && !!rTo && key > rFrom && key < rTo;
              const isToday = key === today;
              // Range shading runs edge to edge between the two ends; each end shades only its inner half.
              const col = index % 7;
              const ranged = !!rFrom && !!rTo && rFrom !== rTo;
              const band = !ranged ? ""
                : inRange ? cn("bg-brand-50", col === 0 && "rounded-l-full", col === 6 && "rounded-r-full")
                : key === rFrom && col !== 6 ? "bg-linear-to-r from-transparent from-50% to-brand-50 to-50%"
                : key === rTo && col !== 0 ? "bg-linear-to-l from-transparent from-50% to-brand-50 to-50%"
                : "";
              return (
                <div key={key} role="presentation" className={cn("relative flex justify-center", band)}>
                  <button
                    type="button"
                    role="gridcell"
                    data-date={key}
                    aria-selected={selected}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={`${formatDateKey(key, true)}${isToday ? ", today" : ""}`}
                    disabled={off}
                    tabIndex={key === tabStop ? 0 : -1}
                    onFocus={() => setFocusKey(key)}
                    onMouseEnter={() => onHoverDay?.(key)}
                    onClick={() => onSelect(key)}
                    className={cn(
                      "relative grid aspect-square w-full max-w-11 place-items-center rounded-full text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/40",
                      cell, size === "md" && "sm:max-w-9",
                      selected ? "bg-brand-600 font-semibold text-white shadow-brand hover:bg-brand-700"
                        : off ? "cursor-not-allowed text-navy-300 line-through decoration-navy-200"
                        : inRange ? "text-brand-800 hover:bg-brand-100"
                        : "text-navy-800 hover:bg-navy-100",
                      isToday && !selected && "font-semibold text-brand-700",
                    )}
                  >
                    {parseKey(key).d}
                    {isToday && <span aria-hidden="true" className={cn("absolute bottom-1 size-1 rounded-full", selected ? "bg-white" : "bg-brand-600")} />}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
