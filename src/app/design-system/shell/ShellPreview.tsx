"use client";

import { PresetSwitcher } from "../PresetSwitcher";
import DashboardSidebar from "@/components/DashboardSidebar";
import NavbarUserSection from "@/components/NavbarUserSection";
import CommandPalette from "@/components/nav/CommandPalette";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, CardHeader, StatTile } from "@/components/ui";

export function ShellPreview() {
  return (
    <div className="flex h-dvh bg-(--shell-canvas)">
      <DashboardSidebar activeHref="/dashboard/leads" />
      <CommandPalette />
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className={PAGE_TOP_BAR}>
          <div className={PAGE_TOP_BAR_TITLE}><h1 className="text-xl font-semibold text-navy-900">Leads</h1></div>
          <div className={PAGE_TOP_BAR_ACTIONS}>
            <Button variant="primary">Add lead</Button>
            <NavbarUserSection />
          </div>
        </header>
        <div className="space-y-4 p-4 sm:p-7">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="New leads" value="211" hint="Created in these dates" />
            <StatTile label="Not contacted" value="212" tone="warning" hint="No activity logged" />
            <StatTile label="Overdue follow-ups" value="1" tone="danger" hint="Past their due time" />
            <StatTile label="Converted" value="0" hint="0 of 211 new leads" />
          </div>
          <Card><CardHeader title="Page content" description="The sidebar's active item opens into this area." /><p className="text-sm">Change the shell colours in src/app/globals.css (search for App shell colours).</p></Card>
        </div>
      </main>
      <PresetSwitcher />
    </div>
  );
}
