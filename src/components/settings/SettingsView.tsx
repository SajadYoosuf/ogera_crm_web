"use client";

/**
 * /dashboard/settings — the index of every setting: your own account on top, then the sections
 * grouped by what they are for, with a search. Each section is its own page (SettingsSectionView).
 */

import Link from "next/link";
import { useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { EmptyState, Input, Skeleton, UiIcon, buttonClass, cn, initialsOf } from "@/components/ui";
import { ON_DARK_BUTTON, RECORD_BAND } from "@/components/ui/Record";
import { useAuth } from "@/context/AuthContext";
import { GROUPS, sectionHref, visibleSettingsTabs } from "./sections";

export { visibleSettingsTabs, type SettingsTabKey } from "./sections";

export default function SettingsView() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  // Your own account sits in the band above, so the list does not repeat it.
  const sections = visibleSettingsTabs(user).filter((s) => s.key !== "account" && (!needle || `${s.label} ${s.description}`.toLowerCase().includes(needle)));

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Settings</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <main className="w-full min-w-0 flex-1 space-y-6 px-4 py-4 sm:px-7 sm:py-5">
        {!user ? (
          <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>
        ) : (
          <>
            <section aria-label="Your account" className={cn("relative overflow-clip rounded-card p-5 text-white shadow-card sm:p-6", RECORD_BAND)}>
              <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-brand-600/30 blur-3xl" />
              <div className="relative flex flex-wrap items-center gap-4">
                <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-300 text-lg font-semibold text-navy-900">{initialsOf(user.name)}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-xl font-semibold tracking-[-0.01em]">{user.name}</h2>
                  <p className="truncate text-sm text-white/70">{user.email}</p>
                </div>
                <Link href={sectionHref("account")} className={cn(buttonClass("secondary", "md"), ON_DARK_BUTTON)}>Name and password</Link>
              </div>
            </section>

            <Input aria-label="Search settings" placeholder="Search settings" value={query} onChange={(e) => setQuery(e.target.value)} leading={<UiIcon name="search" className="size-4" />} />

            {sections.length === 0 && <EmptyState title="No setting matches" description="Try another word." />}

            <nav aria-label="Settings sections" className="space-y-6">
              {GROUPS.map((group) => {
                const items = sections.filter((s) => s.group === group.key);
                if (items.length === 0) return null;
                return (
                  <div key={group.key} className="grid gap-2 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-4">
                    <h2 className="text-sm font-semibold text-navy-900 lg:pt-5">{group.label}</h2>
                    <ul className="divide-y divide-navy-100 overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
                      {items.map((s) => (
                        <li key={s.key}>
                          <Link href={sectionHref(s.key)} className="group flex min-h-[72px] items-center gap-4 px-4 py-3 transition-colors hover:bg-brand-50/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">{s.icon}</span>
                            <span className="min-w-0 flex-1 md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:items-center md:gap-4">
                              <span className="block truncate text-sm font-semibold text-navy-900">{s.label}</span>
                              <span className="block text-[13px] leading-5 text-navy-500">{s.description}</span>
                            </span>
                            <UiIcon name="chevron" className="size-4 shrink-0 -rotate-90 text-navy-300 group-hover:text-brand-600" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </nav>
          </>
        )}
      </main>
    </div>
  );
}
