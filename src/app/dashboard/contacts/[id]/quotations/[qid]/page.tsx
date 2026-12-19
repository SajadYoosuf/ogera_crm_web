"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BackLink from "@/components/BackLink";
import { buttonClass } from "@/components/ui";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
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
      <div className="flex flex-1 flex-col">
        <header className={PAGE_TOP_BAR_SINGLE}>
          <div className={PAGE_TOP_BAR_TITLE}>
            <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Quotation</h1>
          </div>
          <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
        </header>
        <div className="flex flex-1 items-center justify-center py-16">
          <Spinner size="lg" />
        </div>
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="flex flex-1 flex-col">
        <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4">
          <p className="text-sm text-danger-600">{error ?? "Quote not found."}</p>
          <Link href={basePath} className={buttonClass("secondary")}>Back to quotations</Link>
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
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">{quote.quote_no}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <BackLink sticky href={basePath} label="Back to quotations" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        <QuotationDetail quote={quote} onReload={reload} basePath={basePath} />
      </main>
    </div>
  );
}
