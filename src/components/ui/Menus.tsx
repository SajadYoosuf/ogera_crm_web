"use client";

import { DropdownMenu as D, Popover as P, Tooltip as T } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "./cn";

// Popovers sit above every overlay (kit modals are z-50, a few older dialogs z-[1100]) so a list opened inside any dialog shows on top.
const SURFACE = "z-[1150] rounded-card border border-navy-200 bg-white shadow-lg outline-none motion-safe:animate-fade-in";

/* ---------- Dropdown menu: row actions ("Edit", "Assign", "Delete") ---------- */

export type MenuItem = { key: string; label: ReactNode; icon?: ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean } | { key: string; separator: true };

/** A "…" or button menu of actions. The trigger must be a real button; pass it as children. Keyboard: arrows, Enter, Escape, type-ahead. */
export function DropdownMenu({ trigger, items, align = "end", label }: { trigger: ReactNode; items: MenuItem[]; align?: "start" | "center" | "end"; label?: string }) {
  return (
    <D.Root>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Content align={align} sideOffset={6} collisionPadding={12} aria-label={label} className={cn(SURFACE, "min-w-44 p-1")}>
          {items.map((item) =>
            "separator" in item ? (
              <D.Separator key={item.key} className="my-1 h-px bg-navy-100" />
            ) : (
              <D.Item
                key={item.key}
                disabled={item.disabled}
                onSelect={item.onSelect}
                className={cn("tap flex min-h-10 cursor-pointer select-none items-center gap-2.5 rounded-md px-3 py-2 text-sm outline-none data-[disabled]:cursor-not-allowed data-[disabled]:text-navy-400", item.danger ? "text-danger-600 data-[highlighted]:bg-danger-50" : "text-navy-800 data-[highlighted]:bg-brand-50")}
              >
                {item.icon}
                {item.label}
              </D.Item>
            ),
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/* ---------- Popover: filters, date pickers, small forms ---------- */

/** A floating panel anchored to a button. Closes on Escape or an outside click; focus moves in and comes back. */
export function Popover({ trigger, children, align = "start", width = "auto", open, onOpenChange }: { trigger: ReactNode; children: ReactNode; align?: "start" | "center" | "end"; width?: "auto" | "sm" | "md"; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  return (
    <P.Root open={open} onOpenChange={onOpenChange}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal>
        <P.Content align={align} sideOffset={8} collisionPadding={12} className={cn(SURFACE, "p-4", width === "sm" && "w-72", width === "md" && "w-96 max-w-[calc(100vw-1.5rem)]")}>
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

/* ---------- Tooltip: names an icon button, never carries essential info ---------- */

export function TooltipProvider({ children }: { children: ReactNode }) {
  return <T.Provider delayDuration={300} skipDelayDuration={150}>{children}</T.Provider>;
}

/** A short label on hover and keyboard focus. Do not put anything the person must read in a tooltip: touch screens never show it. */
export function Tooltip({ label, children, side = "top" }: { label: ReactNode; children: ReactNode; side?: "top" | "right" | "bottom" | "left" }) {
  // Carries its own provider, so a tooltip works on any page or test without the app-wide one.
  return (
    <T.Provider delayDuration={300} skipDelayDuration={150}>
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className="z-[1160] max-w-64 rounded-md bg-navy-900 px-2.5 py-1.5 text-[13px] leading-4 text-white shadow-md motion-safe:animate-fade-in">
          {label}
        </T.Content>
      </T.Portal>
    </T.Root>
    </T.Provider>
  );
}
