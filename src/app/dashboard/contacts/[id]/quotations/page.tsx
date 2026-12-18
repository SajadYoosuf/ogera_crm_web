"use client";

import { use } from "react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { QuotationList } from "@/features/quotations/components/QuotationList";

export default function ContactQuotationsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const contactId = Number(id);

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Quotations</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <BackLink sticky href="/dashboard/contacts" label="Back to contacts" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        <QuotationList
          contactId={contactId}
          newHref={`/dashboard/contacts/${contactId}/quotations/new`}
        />
      </main>
    </div>
  );
}
