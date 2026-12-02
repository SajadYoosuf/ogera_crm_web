"use client";

/**
 * /dashboard/quotations/new — create a quote from the global Quotations page.
 * No contact is set yet, so the person picks one first. Once picked, the contact's
 * details are shown above the same form used on the contact page.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import type { ApiContact } from "@/features/contacts/api/contacts";
import { ContactPicker } from "@/features/quotations/components/ContactPicker";
import { ContactSummaryCard } from "@/features/quotations/components/ContactSummaryCard";
import { QuotationForm } from "@/features/quotations/components/QuotationForm";
import type { QuotationResponse } from "@/features/quotations/types";

const GHOST =
  "inline-flex h-9 items-center justify-center rounded-lg border border-[#E5E7EA] bg-white px-3.5 text-sm font-semibold text-[#3A3E4A] hover:bg-[#F4FBF7] transition-colors";

export default function NewQuotationFromListPage() {
  const router = useRouter();
  const [contact, setContact] = useState<ApiContact | null>(null);

  function handleSaved(quote: QuotationResponse) {
    router.push(`/dashboard/contacts/${quote.contact_id}/quotations/${quote.id}`);
  }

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
        {!contact ? (
          <section className="w-full rounded-xl border border-[#E5E7EA] bg-white p-5 sm:p-6">
            <h2 className="mb-1 text-base font-semibold text-[#1A1C21]">Choose a contact</h2>
            <p className="mb-4 text-sm text-[#6B7080]">A quotation belongs to one contact. Pick the contact it is for.</p>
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
            <div className="w-full rounded-xl border border-[#E5E7EA] bg-white p-5 sm:p-6">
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
