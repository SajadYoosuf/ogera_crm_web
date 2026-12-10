"use client";

/**
 * /dashboard/settings
 *
 *   General        — everyone (company name and logo; saving is admin-only on the server)
 *   Account        — everyone (own name, email, password)
 *   Team           — admin
 *   Integrations   — admin (API keys + website / Google Sheet snippets)
 *   WhatsApp       — admin (Meta credentials, webhook URL and verify token)
 *   Templates      — admin (WhatsApp message templates: create, send to Meta, status)
 *   Lead Statuses  — admin
 *   Products & Fields — admin and manager (product list; contact and product field lists)
 *   Follow-ups     — admin and manager (timings, reminders, staff permissions, task status labels)
 */

import { useState } from "react";
import { Modal } from "@/components/ui";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useAuth } from "@/context/AuthContext";
import { isAdminRole, isLeadHead } from "@/lib/shared/roles";
import GeneralTab from "./GeneralTab";
import AccountTab from "./AccountTab";
import IntegrationsTab from "./IntegrationsTab";
import WhatsAppTab from "./WhatsAppTab";
import TemplatesTab from "./TemplatesTab";
import LeadStatusesTab from "./LeadStatusesTab";
import ProductsFieldsSettingsTab from "@/features/settings/components/ProductsFieldsSettingsTab";
import PipelineStagesTab from "./PipelineStagesTab";
import { BranchesTab, DistrictsTab, LeadSourcesTab } from "./CatalogTabs";
import FollowupsSettingsTab from "@/features/settings/components/FollowupsSettingsTab";
import RolesTab from "./RolesTab";

export type SettingsTabKey = "general" | "account" | "team" | "integrations" | "whatsapp" | "templates" | "lead_statuses" | "lead_sources" | "branches" | "districts" | "followups" | "products_fields" | "pipeline_stages" | "feature_access" | "roles";

type SectionGroup = "workspace" | "messaging" | "sales" | "organisation";

const GROUPS: { key: SectionGroup; label: string }[] = [
  { key: "workspace", label: "Workspace" },
  { key: "messaging", label: "Connections & messaging" },
  { key: "sales", label: "Sales setup" },
  { key: "organisation", label: "Team & organisation" },
];

type SectionItem = {
  key: SettingsTabKey;
  group: SectionGroup;
  label: string;
  description: string;
  icon: React.ReactNode;
  /** Admin and manager only, whatever the permission map says (Follow-ups). */
  headOnly?: boolean;
  /** Admin only (Lead Statuses). */
  adminOnly?: boolean;
};

const SECTIONS: SectionItem[] = [

  {
    key: "general",
    group: "workspace",
    label: "General",
    description: "Company profile, logo and signature",
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },

  {
    key: "account",
    group: "workspace",
    label: "Account",
    description: "Your name, email and password",
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
      </svg>
    ),
  },

  {
    key: "integrations",
    group: "messaging",
    label: "Integrations",
    description: "API keys and lead capture from your website",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </svg>
    ),
  },

  {
    key: "whatsapp",
    group: "messaging",
    label: "WhatsApp",
    description: "WhatsApp Business connection and webhook",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.7-5.4A8.4 8.4 0 1 1 21 11.5z" />
        <path d="M9 8.5c.3 2.6 2.4 5 5.5 6l1.2-1.3-2-1-.8.7c-.9-.4-1.6-1.2-2-2l.7-.8-1-2z" />
      </svg>
    ),
  },

  {
    key: "templates",
    group: "messaging",
    label: "WhatsApp Templates",
    description: "Message templates and their Meta approval",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <path d="M8 13h8M8 17h5" />
      </svg>
    ),
  },

  {
    key: "lead_statuses",
    group: "sales",
    label: "Lead Statuses",
    description: "The statuses a lead moves through",
    adminOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },

  {
    key: "lead_sources",
    group: "sales",
    label: "Lead Sources",
    description: "Where your leads come from",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3h18l-7 9v7l-4 2v-9z" />
      </svg>
    ),
  },

  {
    key: "branches",
    group: "organisation",
    label: "Branches",
    description: "Your office branches",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M9 13h1M14 9h1M14 13h1" />
      </svg>
    ),
  },

  {
    key: "districts",
    group: "organisation",
    label: "Districts",
    description: "Districts used in addresses",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="10" r="3" />
        <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      </svg>
    ),
  },

  {
    key: "products_fields",
    group: "sales",
    label: "Products & Fields",
    description: "Products, contact fields and product fields",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="8" y1="13" x2="16" y2="13" />
        <line x1="8" y1="17" x2="12" y2="17" />
      </svg>
    ),
  },

  {
    key: "pipeline_stages",
    group: "sales",
    label: "Deal Stages",
    description: "Board columns for each contact type",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="4" height="18" rx="1" />
        <rect x="10" y="3" width="4" height="12" rx="1" />
        <rect x="17" y="3" width="4" height="15" rx="1" />
      </svg>
    ),
  },

  {
    key: "followups",
    group: "sales",
    label: "Follow-ups",
    description: "Timings, reminders and task statuses",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3" />
      </svg>
    ),
  },

  {
    key: "roles",
    group: "organisation",
    label: "Roles & Access",
    description: "What each role can see and do",
    adminOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },

]

export function visibleSettingsTabs(user: Parameters<typeof isLeadHead>[0]) {
  return SECTIONS.filter((s) => {
    if (s.adminOnly) return isAdminRole(user?.role);
    if (s.headOnly) return isLeadHead(user);
    return true;
  });
}

function SectionNav({ sections, current, onPick }: { sections: SectionItem[]; current: SettingsTabKey; onPick: (key: SettingsTabKey) => void }) {
  return (
    <div className="space-y-5">
      {GROUPS.map((group) => {
        const items = sections.filter((s) => s.group === group.key);
        if (items.length === 0) return null;
        return (
          <div key={group.key}>
            <p className="px-3 pb-1.5 text-[12px] font-medium text-navy-500">{group.label}</p>
            <ul className="space-y-0.5" role="list">
              {items.map((s) => {
                const isActive = s.key === current;
                return (
                  <li key={s.key}>
                    <button
                      type="button"
                      onClick={() => onPick(s.key)}
                      aria-current={isActive ? "page" : undefined}
                      className={`tap group relative flex min-h-10 w-full items-center gap-3 rounded-control px-3 py-2 text-left text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${
                        isActive
                          ? "bg-white font-semibold text-navy-900 shadow-xs ring-1 ring-navy-200/80"
                          : "font-medium text-navy-600 hover:bg-white/70 hover:text-navy-900"
                      }`}
                    >
                      {isActive && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brand-600" />}
                      <span className={isActive ? "text-brand-600" : "text-navy-400 group-hover:text-navy-600"}>{s.icon}</span>
                      <span className="truncate">{s.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export default function SettingsView() {
  const { user } = useAuth();
  const sections = visibleSettingsTabs(user);
  const [active, setActive] = useState<SettingsTabKey>("general");
  const [pickerOpen, setPickerOpen] = useState(false);
  const currentSection = sections.find((s) => s.key === active) ?? sections[0];
  const current = currentSection.key;
  const currentGroup = GROUPS.find((g) => g.key === currentSection.group)?.label;

  const pick = (key: SettingsTabKey) => {
    setActive(key);
    setPickerOpen(false);
    // A new section starts at its top, not wherever the last one was scrolled to.
    document.getElementById("main-content")?.scrollTo({ top: 0 });
  };

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Settings</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      {/*
        From lg up the sections sit in a grouped list beside the content. Below lg one button names the current section and
        opens the same grouped list in a sheet, so a phone never scrolls sideways through thirteen chips.
      */}
      <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 pb-8 pt-4 sm:px-6 lg:flex-row lg:gap-8 lg:pt-6 lg:pl-7 lg:pr-6">
        <nav aria-label="Settings sections" className="hidden lg:block lg:w-60 lg:shrink-0">
          <div className="sticky top-4">
            <SectionNav sections={sections} current={current} onPick={pick} />
          </div>
        </nav>

        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            aria-haspopup="dialog"
            className="tap flex min-h-12 w-full items-center gap-3 rounded-card border border-navy-200 bg-white px-3.5 py-2.5 text-left shadow-xs transition-colors hover:border-navy-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">{currentSection.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] text-navy-500">{currentGroup}</span>
              <span className="block truncate text-sm font-semibold text-navy-900">{currentSection.label}</span>
            </span>
            <span className="shrink-0 text-[13px] font-medium text-brand-700">Change</span>
            <svg className="size-4 shrink-0 text-navy-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Settings sections" size="sm">
            <nav aria-label="Settings sections" className="-mx-2"><SectionNav sections={sections} current={current} onPick={pick} /></nav>
          </Modal>
        </div>

        {/* Content */}
        <section className="min-w-0 flex-1 lg:max-w-5xl" aria-label={currentSection.label}>
          <div className="mb-5 hidden items-start gap-3.5 lg:flex">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">{currentSection.icon}</span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-navy-900">{currentSection.label}</h2>
              <p className="mt-0.5 text-[13.5px] text-navy-500">{currentSection.description}</p>
            </div>
          </div>
          <p className="mb-4 text-[13px] text-navy-500 lg:hidden">{currentSection.description}</p>

          <div className="space-y-5">
            {current === "general" && <GeneralTab />}
            {current === "account" && user && (
              <AccountTab profile={{ id: user.id, name: user.name, email: user.email, role: user.role }} />
            )}
            {current === "integrations" && <IntegrationsTab />}
            {current === "whatsapp" && <WhatsAppTab />}
            {current === "templates" && <TemplatesTab />}
            {current === "lead_statuses" && <LeadStatusesTab />}
            {current === "lead_sources" && <LeadSourcesTab />}
            {current === "branches" && <BranchesTab />}
            {current === "districts" && <DistrictsTab />}
            {current === "products_fields" && <ProductsFieldsSettingsTab />}
            {current === "pipeline_stages" && <PipelineStagesTab />}
            {current === "followups" && <FollowupsSettingsTab />}
            {current === "roles" && <RolesTab />}
          </div>
        </section>
      </div>
    </div>
  );
}
