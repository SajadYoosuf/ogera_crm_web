"use client";

/**
 * /dashboard/quotations/new — create a quote from the global Quotations page.
 * No contact is set yet, so the person picks one first. Once picked, the contact's
 * details are shown above the same form used on the contact page.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import type { ApiContact } from "@/features/contacts/api/contacts";
import { ContactPicker } from "@/features/quotations/components/ContactPicker";
import { ContactSummaryCard } from "@/features/quotations/components/ContactSummaryCard";
import { QuotationForm } from "@/features/quotations/components/QuotationForm";
import type { QuotationResponse } from "@/features/quotations/types";

const GHOST =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium px-4 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-brand-600/35 disabled:cursor-not-allowed sm:min-h-9 border-navy-200 bg-white text-navy-800 shadow-card hover:border-navy-300 hover:bg-navy-50 disabled:text-navy-400 disabled:shadow-none";

export default function NewQuotationFromListPage() {
  const router = useRouter();
  const [contact, setContact] = useState<ApiContact | null>(null);

  function handleSaved(quote: QuotationResponse) {
    router.push(`/dashboard/contacts/${quote.contact_id}/quotations/${quote.id}`);
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-medium tracking-[-0.015em] text-navy-900 sm:text-2xl">New Quotation</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <BackLink href={"/dashboard/quotations"} label="Back to quotations" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        {!contact ? (
          <section className="w-full rounded-card border border-navy-200/70 bg-white shadow-card p-5 sm:p-6">
            <h2 className="mb-1 text-base font-medium text-navy-900">Choose a contact</h2>
            <p className="mb-4 text-sm text-navy-500">A quotation belongs to one contact. Pick the contact it is for.</p>
            <ContactPicker onPick={setContact} />
          </section>
        ) : (
          <div className="space-y-5">
            <ContactSummaryCard
              name={contact.name || contact.phone}
              phone={contact.phone}
              district={contact.district}
              address={contact.address}
              branchName={contact.branch?.name ?? null}
              typeLabel={contact.contact_type.replace(/_/g, " ")}
              action={
                <button type="button" onClick={() => setContact(null)} className={GHOST}>
                  Change contact
                </button>
              }
            />
            <div className="w-full rounded-card border border-navy-200/70 bg-white shadow-card p-5 sm:p-6">
              {/* key resets the line items when the contact changes, so one contact's products are not kept for another. */}
              <QuotationForm
                key={contact.id}
                contactId={contact.id}
                onSaved={handleSaved}
                onCancel={() => router.back()}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
