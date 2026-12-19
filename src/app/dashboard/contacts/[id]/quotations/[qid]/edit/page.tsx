"use client";

import FreshForm from "@/components/FreshForm";
import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BackLink from "@/components/BackLink";
import { buttonClass } from "@/components/ui";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { ContactSummaryCard } from "@/features/quotations/components/ContactSummaryCard";
import { QuotationForm } from "@/features/quotations/components/QuotationForm";
import { useQuotation } from "@/features/quotations/hooks/useQuotation";
import Spinner from "@/components/Spinner";
import type { QuotationResponse } from "@/features/quotations/types";

type Params = { id: string; qid: string };

function EditQuotationPageForm({ params }: { params: Promise<Params> }) {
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
      <div className="flex flex-1 flex-col">
        <header className={PAGE_TOP_BAR_SINGLE}>
          <div className={PAGE_TOP_BAR_TITLE}>
            <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Edit Quote</h1>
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
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4">
        <p className="text-sm text-danger-600">{error ?? "Quote not found."}</p>
        <Link href={detailPath} className={buttonClass("secondary")}>Back</Link>
      </div>
    );
  }

  if (quote.status !== "draft") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4">
        <p className="text-sm text-navy-900">Only draft quotes can be edited.</p>
        <Link href={detailPath} className={buttonClass("secondary")}>Back to quote</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Edit Quote</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <BackLink sticky href={detailPath} label="Back to quote" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        <QuotationForm
          contactId={contactId}
          existing={quote}
          customer={<ContactSummaryCard name={quote.contact_name || "Unnamed contact"} typeLabel={quote.quote_no} />}
          onSaved={handleSaved}
          onCancel={() => router.push(detailPath)}
        />
      </main>
    </div>
  );
}

export default function EditQuotationPage({ params }: { params: Promise<Params> }) {
  return <FreshForm><EditQuotationPageForm params={params} /></FreshForm>;
}
