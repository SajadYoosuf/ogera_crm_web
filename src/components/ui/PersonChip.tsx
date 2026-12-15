/**
 * A person shown compactly: initials in a small circle, then the name. Used for owners in list rows.
 * With no name it reads "Unassigned" in amber, so work nobody owns stands out.
 */

import { cn } from "./cn";

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "").slice(0, 2);
  return letters.toUpperCase() || "?";
}

export function PersonChip({ name, className, size = "sm" }: { name?: string | null; className?: string; size?: "sm" | "md" }) {
  if (!name) {
    return (
      <span className={cn("inline-flex items-center gap-2 text-[13px] font-medium text-warning-600", className)}>
        <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center rounded-full border border-dashed border-warning-600/60", size === "md" ? "size-7" : "size-6")} />
        Unassigned
      </span>
    );
  }
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 text-[13px] text-navy-800", className)}>
      <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center rounded-full bg-navy-100 font-semibold text-navy-600", size === "md" ? "size-7 text-[11px]" : "size-6 text-[10px]")}>{initialsOf(name)}</span>
      <span className="truncate">{name}</span>
    </span>
  );
}
