"use client";

/**
 * Pieces shared by record pages (quote, sale, contact): the dark header band colours, buttons on that band,
 * the stage track, white side panels and label / value details.
 */

import type { ReactNode } from "react";
import { cn } from "./cn";
import { UiIcon } from "./icons";

/** Classes for a secondary Button sitting on the dark band. */
export const ON_DARK_BUTTON =
  "border-white/20 bg-white/10 text-white shadow-none hover:bg-white/20 hover:text-white focus-visible:ring-white/40 focus-visible:ring-offset-0 disabled:text-white/50";

/** The dark gradient of a record page's header band. */
export const RECORD_BAND = "bg-[linear-gradient(140deg,#0a1b2e_0%,#112a46_60%,#0b4a37_140%)]";

export type TrackStep = {
  key: string;
  label: string;
  state: "done" | "current" | "todo" | "lost";
  /** Makes the step a button that moves the record there. */
  onSelect?: () => void;
};

/**
 * Where a record stands, as a row of steps on the dark band: done steps ticked, the current one lit,
 * later ones dim, and a closed (lost) step in red. Steps with onSelect are buttons. Long tracks wrap, so every stage stays in view.
 */
export function RecordTrack({ steps, closed = [], label, disabled = false }: {
  steps: TrackStep[];
  /** Exits shown after a gap, such as Lost or Inactive. */
  closed?: TrackStep[];
  label: string;
  disabled?: boolean;
}) {
  const pill = (step: TrackStep) => {
    const body = (
      <>
        {step.state === "done" && <UiIcon name="check" className="size-3.5" />}
        {step.state === "lost" && <UiIcon name="close" className="size-3.5" />}
        {step.label}
        <span className="sr-only">{step.state === "done" ? " (done)" : step.state === "current" ? " (now)" : step.state === "lost" ? " (closed)" : ""}</span>
      </>
    );
    const cls = cn(
      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
      step.state === "current" && "bg-brand-300 text-navy-900",
      step.state === "done" && "bg-white/10 text-brand-300",
      step.state === "todo" && "text-white/50",
      step.state === "lost" && "bg-danger-600/90 text-white",
    );
    if (!step.onSelect || step.state === "current" || step.state === "lost" || disabled) return <span className={cls}>{body}</span>;
    return (
      <button
        type="button"
        onClick={step.onSelect}
        title={`Move to ${step.label}`}
        className={cn(cls, "tap transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50")}
      >
        {body}
      </button>
    );
  };

  return (
    <div>
      <ol aria-label={label} className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
        {steps.map((step, i) => (
          <li key={step.key} className="flex items-center gap-1.5" aria-current={step.state === "current" ? "step" : undefined}>
            {i > 0 && <span aria-hidden="true" className={cn("h-px w-3 shrink-0", step.state === "todo" ? "bg-white/20" : "bg-brand-300/70")} />}
            {pill(step)}
          </li>
        ))}
        {closed.length > 0 && <li aria-hidden="true" className="mx-1.5 h-4 w-px bg-white/20" />}
        {closed.map((step) => (
          <li key={step.key} aria-current={step.state === "lost" ? "step" : undefined}>{pill(step)}</li>
        ))}
      </ol>
    </div>
  );
}

/** A white card section inside a RecordDrawer body. */
export function RecordPanel({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("min-w-0 rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Label / value pairs for a details panel. Empty values show a dash. */
export function RecordFacts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-navy-100">
      {items.map((item) => (
        <div key={item.label} className="flex justify-between gap-4 py-2 text-sm first:pt-0 last:pb-0">
          <dt className="shrink-0 text-navy-500">{item.label}</dt>
          <dd className="min-w-0 break-words text-right text-navy-900">{item.value || <span className="text-navy-300">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
