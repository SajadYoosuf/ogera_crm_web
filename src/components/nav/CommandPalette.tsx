"use client";

import { Command } from "cmdk";
import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { visibleNavItems } from "./navItems";

export const OPEN_PALETTE_EVENT = "ogera:open-command-palette";

/** Opens the palette from anywhere, e.g. the search button in the top bar. */
export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_PALETTE_EVENT));
}

/**
 * Ctrl+K (or Cmd+K) to jump to any page. It lists only the pages this person can open.
 * Typing filters as you go; arrow keys move, Enter opens, Escape closes.
 */
export default function CommandPalette() {
  const { user, canDo } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const items = useMemo(() => visibleNavItems(user, canDo), [user, canDo]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, []);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Jump to a page"
      overlayClassName="fixed inset-0 z-[1200] bg-navy-900/45 backdrop-blur-[2px]"
      contentClassName="fixed left-1/2 top-[14vh] z-[1201] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-dialog border border-navy-200 bg-white shadow-lg"
    >
      <div className="flex items-center gap-3 border-b border-navy-100 px-4">
        <Search className="size-4 shrink-0 text-navy-500" aria-hidden="true" />
        <Command.Input placeholder="Jump to a page" className="h-12 w-full bg-transparent text-sm text-navy-900 outline-none placeholder:text-navy-500" />
        <kbd className="hidden rounded-md border border-navy-200 px-1.5 py-0.5 text-xs text-navy-500 sm:block">Esc</kbd>
      </div>
      <Command.List className="max-h-[min(22rem,60vh)] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-8 text-center text-sm text-navy-500">No page matches that.</Command.Empty>
        <Command.Group heading="Pages" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-navy-500">
          {items.map((item) => (
            <Command.Item
              key={item.id}
              value={item.label}
              onSelect={() => go(item.href)}
              className="group flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm text-navy-700 data-[selected=true]:bg-navy-50 data-[selected=true]:text-navy-900"
            >
              <item.icon className="size-[18px] shrink-0 text-navy-400 group-data-[selected=true]:text-brand-600" aria-hidden="true" />
              {item.label}
              <CornerDownLeft className="ml-auto size-3.5 text-navy-400 opacity-0 group-data-[selected=true]:opacity-100" aria-hidden="true" />
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
