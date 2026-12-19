"use client";

/** /dashboard/settings/[section] — one settings section on its own page. */

import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { EmptyState, Skeleton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import FollowupsSettingsTab from "@/features/settings/components/FollowupsSettingsTab";
import ProductsFieldsSettingsTab from "@/features/settings/components/ProductsFieldsSettingsTab";
import AccountTab from "./AccountTab";
import { BranchesTab, DistrictsTab, LeadSourcesTab } from "./CatalogTabs";
import GeneralTab from "./GeneralTab";
import IntegrationsTab from "./IntegrationsTab";
import LeadStatusesTab from "./LeadStatusesTab";
import PipelineStagesTab from "./PipelineStagesTab";
import RolesTab from "./RolesTab";
import TemplatesTab from "./TemplatesTab";
import WhatsAppLanguagesTab from "./WhatsAppLanguagesTab";
import WhatsAppTab from "./WhatsAppTab";
import { sectionKey, visibleSettingsTabs } from "./sections";

export default function SettingsSectionView({ slug }: { slug: string }) {
  const { user } = useAuth();
  // The same rule as the Settings home, so typing an address does not open a section you can't see.
  const section = visibleSettingsTabs(user).find((s) => s.key === sectionKey(slug));

  const body = () => {
    if (!user) return <Skeleton className="h-64 w-full" />;
    switch (section?.key) {
      case "general": return <GeneralTab />;
      case "account": return <AccountTab profile={{ id: user.id, name: user.name, email: user.email, role: user.role }} />;
      case "integrations": return <IntegrationsTab />;
      case "whatsapp": return <WhatsAppTab />;
      case "templates": return <TemplatesTab />;
      case "whatsapp_languages": return <WhatsAppLanguagesTab />;
      case "lead_statuses": return <LeadStatusesTab />;
      case "lead_sources": return <LeadSourcesTab />;
      case "branches": return <BranchesTab />;
      case "districts": return <DistrictsTab />;
      case "products_fields": return <ProductsFieldsSettingsTab />;
      case "pipeline_stages": return <PipelineStagesTab />;
      case "followups": return <FollowupsSettingsTab />;
      case "roles": return <RolesTab />;
      default: return <EmptyState title="Settings page not available" description="It doesn't exist, or your role can't open it." />;
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">{section?.label ?? "Settings"}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <BackLink sticky href="/dashboard/settings" label="Back to settings" />
      <main aria-label={section?.label} className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        {section && <p className="mb-4 text-sm text-navy-500">{section.description}</p>}
        <div className="space-y-5">{body()}</div>
      </main>
    </div>
  );
}
