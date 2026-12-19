"use client";

import { PresetSwitcher } from "../PresetSwitcher";
import DashboardSidebar from "@/components/DashboardSidebar";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import DashboardSkeleton from "@/features/dashboard/components/DashboardSkeleton";
import type { DashboardSummary, QueueItem } from "@/features/dashboard/api/dashboard";
import Hero from "@/features/dashboard/components/Hero";
import { HeadView } from "@/features/dashboard/components/Views";
import { useState } from "react";
import type { DashboardPeriodKey } from "@/features/dashboard/api/dashboard";

const day = (offset: number) => new Date(Date.UTC(2026, 10, 28 + offset)).toISOString().slice(0, 10);

const QUEUE: QueueItem[] = ["Al Shifa Veterinary", "Nabeel Basheer", "Shaiju Master", "Mujeeb Rahman"].map((name, i) => ({
  id: i + 1, entity_type: "lead", entity_id: i + 10, kind: "task", activity_type: "phone_call", custom_label: null,
  title: ["Phone call", "Send quotation", "Site visit", "Call back"][i], notes: null, done_by: null, done_by_name: null,
  assigned_to: 3, assigned_to_name: ["Mish Al Hanan", "Irshad", "Shamil A", "Ajmal"][i], created_by: 3, created_by_name: "Irshad",
  due_at: "2026-12-03T00:00:00+00:00", priority: "medium", status: "todo", outcome: null, parent_task_id: null,
  logged_at: "2026-12-03T00:00:00+00:00", created_at: "2026-12-03T00:00:00+00:00", overdue_days: [6, 2, 0, 0][i],
  name, phone: "+919800000001", overdue: i < 2,
}));

const DATA: DashboardSummary = {
  view: "head",
  period: { key: "30d", date_from: day(0), date_to: day(29) },
  employee_id: null,
  followups: { overdue: 2, today: 5, upcoming: 12, completed_in_period: 38, due_total: 7, queue: QUEUE },
  leads: {
    open: 224, new_in_period: 211, converted_in_period: 9, cohort_converted: 9, conversion_rate: 4.3,
    by_status: [
      { slug: "new", name: "New", count: 140 }, { slug: "contacted", name: "Contacted", count: 64 },
      { slug: "attempt", name: "Attempt to contact", count: 31 }, { slug: "quoted", name: "Quotation sent", count: 12 }, { slug: "won", name: "Won", count: 9 },
    ],
    by_source: [
      { source_id: 1, name: "WhatsApp", count: 148, converted: 5 }, { source_id: 2, name: "Field visit", count: 41, converted: 3 },
      { source_id: 3, name: "Walk-in", count: 17, converted: 1 }, { source_id: 4, name: "Referral", count: 5, converted: 0 },
    ],
    trend: Array.from({ length: 30 }, (_, i) => ({ date: day(i), created: Math.round(7 + 5 * Math.sin(i / 3) + (i % 5)), converted: i % 4 === 0 ? 1 : 0 })),
    trend_days_per_point: 1,
    uncontacted: 212,
    uncontacted_items: [
      { id: 21, name: "WhatsApp Enquiry", phone: "+917012999929", source_name: "WhatsApp", created_at: "2026-12-07T09:00:00+00:00" },
      { id: 22, name: "Ajith Kannampallil", phone: "+919747559999", source_name: "Field visit", created_at: "2026-12-06T09:00:00+00:00" },
    ] as never,
  },
  activity: {
    total: 120, calls: 84, calls_with_outcome: 70, calls_answered: 48, connect_rate: 69,
    by_type: [{ type: "phone_call", label: "Phone call", count: 84 }, { type: "whatsapp", label: "WhatsApp", count: 22 }, { type: "visit", label: "Site visit", count: 14 }],
    by_outcome: { done: 48, not_now: 9, no_answer: 22, none: 41 },
    by_day: Array.from({ length: 30 }, (_, i) => ({ date: day(i), total: 4, calls: Math.round(3 + 2 * Math.sin(i / 2) + (i % 3)) })),
  },
  contacts: {
    total: 380, needs_action: 6,
    needs_action_items: [{ id: 1, name: "Nabeel Basheer", phone: null, type: "consumer", stage: null }, { id: 2, name: "Rahim Traders", phone: null, type: "dealer", stage: "Quoted" }],
    pipelines: [
      { type: "consumer", total: 280, unassigned: 4, no_stage: 12, stages: [{ id: 1, name: "Enquiry", count: 120 }, { id: 2, name: "Quoted", count: 80 }, { id: 3, name: "Negotiation", count: 48 }, { id: 4, name: "Won", count: 20 }] },
      { type: "partner", total: 60, unassigned: 0, no_stage: 0, stages: [{ id: 5, name: "Enquiry", count: 40 }, { id: 6, name: "Active", count: 20 }] },
      { type: "dealer", total: 40, unassigned: 0, no_stage: 0, stages: [{ id: 7, name: "Enquiry", count: 25 }, { id: 8, name: "Active", count: 15 }] },
    ],
    loss_reasons: [{ reason: "price", label: "Price too high", count: 7 }, { reason: "competitor", label: "Chose a competitor", count: 4 }],
  },
  recent: [
    { id: 1, entity_type: "lead", entity_id: 21, name: "Ajeesh", label: "Status changed", detail: "New → Contacted", actor_name: "Irshad", created_at: "2026-12-09T08:00:00+00:00" },
    { id: 2, entity_type: "lead", entity_id: 22, name: "Shaiju Master", label: "Call logged", detail: null, actor_name: "Shamil A", created_at: "2026-12-09T06:00:00+00:00" },
  ],
  unassigned_leads: { count: 0, items: [] }, qualified_with_telecaller: { count: 0, items: [] }, newly_assigned: null,
  team: [
    { employee_id: 4, name: "Mish Al Hanan", role: "tele_caller", role_name: "Tele Caller", open_leads: 58, activities: 44, calls: 40, followups_completed: 12, overdue: 1, converted: 3 },
    { employee_id: 5, name: "Shamil A", role: "sales_executive", role_name: "Sales Executive", open_leads: 41, activities: 31, calls: 22, followups_completed: 9, overdue: 0, converted: 4 },
  ],
  employees: [{ id: 4, name: "Mish Al Hanan", role: "tele_caller" }],
  whatsapp: { unread_conversations: 3, unread_items: [{ lead_id: 21, name: "WhatsApp Enquiry", unread: 2, last_at: "2026-12-09T08:00:00+00:00" }], sent_in_period: 56 },
  whatsapp_setup: { status: "connected", templates: { approved: 6 } },
};

export function DashboardPreview({ queueLength = 4, skeleton = false }: { queueLength?: number; skeleton?: boolean }) {
  const [period, setPeriod] = useState<DashboardPeriodKey>("30d");
  const [range, setRange] = useState({ from: "", to: "" });
  const [employee, setEmployee] = useState<number | null>(null);
  return (
    <div className="flex h-dvh bg-app-mesh">
      <DashboardSidebar activeHref="/dashboard" />
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className={PAGE_TOP_BAR_SINGLE}>
          <div className={PAGE_TOP_BAR_TITLE}>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-[-0.02em] text-navy-900 sm:text-2xl">Dashboard</h1>
            </div>
          </div>
          <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
        </header>
        <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
          <Hero name="Irshad K" subtitle="Team overview" head data={DATA} isLoading={false} today="2026-12-09" period={period} onPeriod={setPeriod} range={range} onRange={setRange} employee={employee} onEmployee={setEmployee} onRefresh={() => undefined} updatedAt={new Date("2026-12-09T11:30:00Z")} />
          {skeleton ? <DashboardSkeleton head /> : <HeadView salesSample={{ sold: 1856400, collected: 1421900, outstanding: 434500, orders: 38, partial: false, available: 38 }} data={{ ...DATA, followups: { ...DATA.followups, queue: QUEUE.slice(0, queueLength) } }} canComplete={() => true} onLog={() => undefined} onComplete={() => undefined} onPickEmployee={() => undefined} />}
        </div>
      </main>
      <PresetSwitcher />
    </div>
  );
}
