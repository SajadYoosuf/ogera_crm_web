"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { QuotationForm } from "@/features/quotations/components/QuotationForm";
import type { QuotationResponse } from "@/features/quotations/types";

export default function NewQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const contactId = Number(id);
  const router = useRouter();

  function handleSaved(quote: QuotationResponse) {
    router.push(`/dashboard/contacts/${contactId}/quotations/${quote.id}`);
  }

  function handleCancel() {
    router.back();
  }

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">
            New Quotation
          </h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">
        <div className="w-full rounded-xl border border-[#E5E7EA] bg-white p-5 sm:p-6">
          <QuotationForm
            contactId={contactId}
            onSaved={handleSaved}
            onCancel={handleCancel}
          />
        </div>
      </main>
    </div>
  );
}
