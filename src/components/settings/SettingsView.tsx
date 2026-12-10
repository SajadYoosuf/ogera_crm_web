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
import WhatsAppLanguagesTab from "./WhatsAppLanguagesTab";

export type SettingsTabKey = "general" | "account" | "team" | "integrations" | "whatsapp" | "templates" | "lead_statuses" | "lead_sources" | "branches" | "districts" | "whatsapp_languages" | "followups" | "products_fields" | "pipeline_stages" | "feature_access" | "roles";

type SectionItem = {
  key: SettingsTabKey;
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
    label: "General",
    description: "Company profile, logo & signature",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },

  {
    key: "account",
    label: "Account",
    description: "Name, email & password",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
      </svg>
    ),
  },

  {
    key: "integrations",
    label: "Integrations",
    description: "API keys & webhooks",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </svg>
    ),
  },

  {
    key: "templates",
    label: "WhatsApp Templates",
    description: "Create templates and submit them to Meta for approval. Use \"Sync from Meta\" to pull templates approved elsewhere.",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <path d="M8 13h8M8 17h5" />
      </svg>
    ),
  },

  {
    key: "lead_statuses",
    label: "Lead Statuses",
    description: "Manage deal stages",
    adminOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },

  {
    key: "lead_sources",
    label: "Lead Sources",
    description: "Where leads come from",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3h18l-7 9v7l-4 2v-9z" />
      </svg>
    ),
  },

  {
    key: "branches",
    label: "Branches",
    description: "Office branches",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M9 13h1M14 9h1M14 13h1" />
      </svg>
    ),
  },

  {
    key: "districts",
    label: "Districts",
    description: "Districts for addresses",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="10" r="3" />
        <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      </svg>
    ),
  },

  {
    key: "whatsapp_languages",
    label: "WhatsApp languages",
    description: "Languages for WhatsApp templates",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" />
      </svg>
    ),
  },

  {
    key: "products_fields",
    label: "Products & Fields",
    description: "Products, contact fields & product fields",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="8" y1="13" x2="16" y2="13" />
        <line x1="8" y1="17" x2="12" y2="17" />
      </svg>
    ),
  },

  {
    key: "pipeline_stages",
    label: "Deal Stages",
    description: "Kanban columns per contact type",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="4" height="18" rx="1" />
        <rect x="10" y="3" width="4" height="12" rx="1" />
        <rect x="17" y="3" width="4" height="15" rx="1" />
      </svg>
    ),
  },

  {
    key: "followups",
    label: "Follow-ups",
    description: "Timings, reminders & task statuses",
    headOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3" />
      </svg>
    ),
  },

  {
    key: "roles",
    label: "Roles & Access",
    description: "Role permissions and data visibility",
    adminOnly: true,
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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

export default function SettingsView() {
  const { user } = useAuth();
  const sections = visibleSettingsTabs(user);
  const [active, setActive] = useState<SettingsTabKey>("general");
  const currentSection = sections.find((s) => s.key === active) ?? sections[0];
  const current = currentSection.key;

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Settings</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      {/*
        Below xl the section list is a horizontally scrolling strip above the content, so the form gets the full
        width on phones and tablets. From xl up it is a sidebar beside the content.
      */}
      <div className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-5 sm:px-6 xl:flex-row xl:gap-6 xl:py-6 xl:pl-7 xl:pr-6">
        {/* Section list */}
        <nav aria-label="Settings sections" className="-mx-4 min-w-0 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 xl:mx-0 xl:w-52 xl:shrink-0 xl:overflow-visible xl:p-0">
          <ul className="flex w-max gap-2 xl:w-auto xl:flex-col xl:gap-0.5" role="list">
            {sections.map((s) => {
              const isActive = s.key === current;
              return (
                <li key={s.key} className="shrink-0 xl:shrink">
                  <button
                    type="button"
                    onClick={() => setActive(s.key)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-left transition-colors xl:w-full xl:gap-3 xl:rounded-xl xl:border-transparent xl:px-3 xl:py-2.5 ${
                      isActive
                        ? "border-[#0E4D3A] bg-[#0E4D3A] text-white"
                        : "border-[#E5E7EA] bg-white text-[#3A3E4A] hover:text-[#1A1C21] xl:bg-transparent xl:hover:bg-white"
                    }`}
                  >
                    <span className={isActive ? "text-white/80" : "text-[#8A8F9C]"}>{s.icon}</span>
                    <span className="text-[13.5px] font-semibold">{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="mb-4 sm:mb-5">
            <h2 className="text-[18px] font-bold text-[#1A1C21]">{currentSection.label}</h2>
            <p className="text-[13px] text-[#8A8F9C]">{currentSection.description}</p>
          </div>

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
          {current === "whatsapp_languages" && <WhatsAppLanguagesTab />}
          {current === "products_fields" && <ProductsFieldsSettingsTab />}
          {current === "pipeline_stages" && <PipelineStagesTab />}
          {current === "followups" && <FollowupsSettingsTab />}
          {current === "roles" && <RolesTab />}
        </div>
      </div>
    </div>
  );
}
