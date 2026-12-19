import type { ReactNode } from "react";
import { cn } from "./cn";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger" | "brand";

/**
 * One tone per meaning, used the same way on every screen: a new lead is `info`, work in progress is
 * `warning`, done or paid is `success`, late or unpaid is `danger`, anything without a state is `neutral`.
 * The label is always text, so the state never depends on colour alone. Every pair is at least 5:1.
 */
const TONES: Record<StatusTone, { pill: string; dot: string }> = {
  neutral: { pill: "bg-navy-100 text-navy-600", dot: "bg-navy-400" },
  info: { pill: "bg-info-50 text-info-600", dot: "bg-info-600" },
  success: { pill: "bg-success-50 text-success-600", dot: "bg-success-600" },
  warning: { pill: "bg-warning-50 text-warning-600", dot: "bg-warning-600" },
  danger: { pill: "bg-danger-50 text-danger-600", dot: "bg-danger-600" },
  brand: { pill: "bg-brand-50 text-brand-700", dot: "bg-brand-600" },
};

export function StatusPill({ tone = "neutral", dot = true, size = "md", className, children }: { tone?: StatusTone; dot?: boolean; size?: "sm" | "md"; className?: string; children: ReactNode }) {
  const t = TONES[tone];
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-md font-medium", size === "sm" ? "h-5 px-1.5 text-[11px]" : "h-6 px-2 text-xs", t.pill, className)}>
      {dot && <span aria-hidden="true" className={cn("size-1.5 rounded-full", t.dot)} />}
      {children}
    </span>
  );
}
