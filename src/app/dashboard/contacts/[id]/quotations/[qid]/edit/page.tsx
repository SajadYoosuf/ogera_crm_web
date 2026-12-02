"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { QuotationForm } from "@/features/quotations/components/QuotationForm";
import { useQuotation } from "@/features/quotations/hooks/useQuotation";
import Spinner from "@/components/Spinner";
import type { QuotationResponse } from "@/features/quotations/types";

type Params = { id: string; qid: string };

export default function EditQuotationPage({ params }: { params: Promise<Params> }) {
  const { id, qid } = use(params);
  const contactId = Number(id);
  const quoteId = Number(qid);
  const router = useRouter();
  const detailPath = `/dashboard/contacts/${contactId}/quotations/${quoteId}`;

  const { data: quote, loading, error } = useQuotation(quoteId);

  function handleSaved(_updated: QuotationResponse) {
    router.push(detailPath);
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#F4FBF7]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-[#F4FBF7] px-4">
        <p className="text-sm text-[#B42323]">{error ?? "Quote not found."}</p>
        <Link href={detailPath} className="text-sm font-semibold text-[#0E4D3A] hover:underline">← Back</Link>
      </div>
    );
  }

  if (quote.status !== "draft") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-[#F4FBF7] px-4">
        <p className="text-sm text-[#1A1C21]">Only draft quotes can be edited.</p>
        <Link href={detailPath} className="text-sm font-semibold text-[#0E4D3A] hover:underline">← Back to quote</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <div className="flex items-center gap-2">
            <Link href={detailPath} className="text-sm font-medium text-[#6B7080] hover:text-[#1A1C21]">{quote.quote_no}</Link>
            <svg className="size-4 text-[#9CA3AF]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
            <h1 className="text-[18px] font-bold tracking-[-0.01em] text-[#1A1C21]">Edit Quote</h1>
          </div>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">
        <div className="w-full rounded-xl border border-[#E5E7EA] bg-white p-5 sm:p-6">
          <QuotationForm
            contactId={contactId}
            existing={quote}
            onSaved={handleSaved}
            onCancel={() => router.push(detailPath)}
          />
        </div>
      </main>
    </div>
  );
}
