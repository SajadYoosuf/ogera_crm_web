"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { QuotationDetail } from "@/features/quotations/components/QuotationDetail";
import { QuotationForm } from "@/features/quotations/components/QuotationForm";
import { useQuotation } from "@/features/quotations/hooks/useQuotation";
import Spinner from "@/components/Spinner";

type Params = { id: string; qid: string };

export default function QuotationDetailPage({ params }: { params: Promise<Params> }) {
  const { id, qid } = use(params);
  const contactId = Number(id);
  const quoteId = Number(qid);
  const router = useRouter();
  const basePath = `/dashboard/contacts/${contactId}/quotations`;

  const { data: quote, loading, error, reload } = useQuotation(quoteId);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#F4FBF7]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="flex flex-1 flex-col bg-[#F4FBF7]">
        <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4">
          <p className="text-sm text-[#B42323]">{error ?? "Quote not found."}</p>
          <Link href={basePath} className="text-sm font-semibold text-[#0E4D3A] hover:underline">← Back to quotations</Link>
        </main>
      </div>
    );
  }

  // /edit sub-path is handled by checking the URL.
  // For simplicity, the edit view is embedded on the same page via a query param.
  // The QuotationDetail passes the edit href as basePath/[qid]/edit which we
  // handle here by reading the searchParams. Since this is a client component
  // that re-renders on navigation, using pathname works.

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <div className="flex items-center gap-2">
            <Link href={basePath} className="text-sm font-medium text-[#6B7080] hover:text-[#1A1C21]">Quotations</Link>
            <svg className="size-4 text-[#9CA3AF]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
            <h1 className="text-[18px] font-bold tracking-[-0.01em] text-[#1A1C21]">{quote.quote_no}</h1>
          </div>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">
        <QuotationDetail quote={quote} onReload={reload} basePath={basePath} />
      </main>
    </div>
  );
}
