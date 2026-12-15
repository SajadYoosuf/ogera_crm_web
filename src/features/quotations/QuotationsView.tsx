"use client";

/**
 * /dashboard/quotations — the global quotes list (manager/admin + staff own), with a summary strip on top.
 * The strip's tiles and the list's status filter share one value, so choosing a tile filters the list.
 */

import { useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { QuotationGuide } from "./components/QuotationGuide";
import { QuotationList } from "./components/QuotationList";
import { QuotationSummary } from "./components/QuotationSummary";
import type { QuoteStatus } from "./types";

export default function QuotationsView() {
  const [status, setStatus] = useState<QuoteStatus | "">("");
  const [readyToConvert, setReadyToConvert] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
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

      <main className="min-w-0 flex-1 space-y-4 px-4 py-4 sm:px-7 sm:py-6">
        <QuotationGuide />
        <QuotationList
          newHref="/dashboard/quotations/new"
          status={status}
          onStatusChange={setStatus}
          readyToConvert={readyToConvert}
          onReadyToConvertChange={setReadyToConvert}
          onChanged={() => setReloadKey((k) => k + 1)}
          summary={<QuotationSummary status={status} onStatusChange={setStatus} readyToConvert={readyToConvert} onReadyToConvertChange={setReadyToConvert} reloadKey={reloadKey} />}
        />
      </main>
    </div>
  );
}
