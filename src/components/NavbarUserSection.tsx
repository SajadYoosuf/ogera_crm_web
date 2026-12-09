"use client";

import { Search } from "lucide-react";
import { openCommandPalette } from "@/components/nav/CommandPalette";
import NotificationBell from "@/features/notifications/NotificationBell";

/**
 * Right side of every page's top bar: search (opens the Ctrl+K palette) and notifications.
 * The signed-in person lives at the bottom of the sidebar, not here.
 */
export default function NavbarUserSection() {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <button
        type="button"
        onClick={openCommandPalette}
        aria-label="Search pages"
        className="group flex size-11 items-center justify-center rounded-xl bg-navy-50 text-navy-600 ring-1 ring-inset ring-navy-200/80 transition-[background-color,box-shadow] duration-150 hover:bg-white hover:ring-navy-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 sm:h-10 sm:w-72 sm:justify-start sm:gap-2.5 sm:pl-3.5 sm:pr-2 lg:w-80"
      >
        <Search className="size-[18px] shrink-0 text-navy-500 transition-colors group-hover:text-brand-600" aria-hidden="true" />
        <span className="hidden text-sm text-navy-500 sm:inline">Search pages…</span>
        <span className="ml-auto hidden items-center gap-1 lg:flex" aria-hidden="true">
          <kbd className="rounded-md bg-white px-1.5 py-0.5 text-xs font-medium text-navy-600 shadow-xs ring-1 ring-navy-200">Ctrl</kbd>
          <kbd className="rounded-md bg-white px-1.5 py-0.5 text-xs font-medium text-navy-600 shadow-xs ring-1 ring-navy-200">K</kbd>
        </span>
      </button>
      <NotificationBell align="right" />
    </div>
  );
}
