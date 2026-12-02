"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useAuth } from "@/context/AuthContext";
import { getContact, type ApiContactDetail } from "@/features/contacts/api/contacts";
import { ContactSummaryCard } from "@/features/quotations/components/ContactSummaryCard";
import { QuotationForm } from "@/features/quotations/components/QuotationForm";
import type { QuotationResponse } from "@/features/quotations/types";
import { SpinnerRow } from "@/components/Spinner";

/** Create a quote for this contact. The contact is already known, so its details are shown, not picked. */
export default function NewQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const contactId = Number(id);
  const router = useRouter();
  const { token } = useAuth();
  const [contact, setContact] = useState<ApiContactDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getContact(token, contactId)
      .then((c) => { if (!cancelled) setContact(c); })
      .catch((e: unknown) => { if (!cancelled) setLoadError(e instanceof Error ? e.message : "Could not load the contact."); });
    return () => { cancelled = true; };
  }, [token, contactId]);

  function handleSaved(quote: QuotationResponse) {
    router.push(`/dashboard/contacts/${contactId}/quotations/${quote.id}`);
  }
  console.log("contact from the page", contact);

  return (
    <div className="flex flex-1 flex-col">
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
        <div className="space-y-5">
          {loadError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p>}

          {!contact && !loadError && <SpinnerRow label="Loading contact…" />}

          {contact && (
            <ContactSummaryCard
              name={contact.name || contact.phone}
              phone={contact.phone}
              district={contact.district}
              address={contact.address}
              branchName={contact.branch?.name ?? null}
              typeLabel={contact.contact_type.replace(/_/g, " ")}
            />
          )}

          <div className="w-full rounded-xl border border-[#E5E7EA] bg-white p-5 sm:p-6">
            <QuotationForm
              contactId={contactId}
              onSaved={handleSaved}
              onCancel={() => router.back()}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
