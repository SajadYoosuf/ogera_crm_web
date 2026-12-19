/** The list of Settings sections and who sees each one. Shared by the Settings home and the section pages. */

import { isAdminRole, isLeadHead } from "@/lib/shared/roles";

export type SettingsTabKey = "general" | "account" | "team" | "integrations" | "whatsapp" | "templates" | "lead_statuses" | "lead_sources" | "branches" | "districts" | "whatsapp_languages" | "followups" | "products_fields" | "pipeline_stages" | "feature_access" | "roles";

export type SectionGroup = "workspace" | "messaging" | "sales" | "organisation";

export const GROUPS: { key: SectionGroup; label: string }[] = [
  { key: "workspace", label: "Workspace" },
  { key: "messaging", label: "Connections & messaging" },
  { key: "sales", label: "Sales setup" },
  { key: "organisation", label: "Team & organisation" },
];

export type SectionItem = {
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

export const SECTIONS: SectionItem[] = [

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
    key: "whatsapp_languages",
    group: "messaging",
    label: "WhatsApp languages",
    description: "Languages for WhatsApp templates",
    headOnly: true,
    icon: (
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" />
      </svg>
    ),
  },

  {
    key: "products_fields",
    group: "sales",
    label: "Products & Fields",
    description: "The extra questions on contact and product forms",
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


/** The address of a section: /dashboard/settings/lead-statuses for "lead_statuses". */
export const sectionHref = (key: SettingsTabKey) => `/dashboard/settings/${key.replaceAll("_", "-")}`;
export const sectionKey = (slug: string) => slug.replaceAll("-", "_");
