"use client";

/**
 * "How quotations work": the four steps from a new quote to a sale, in English or Malayalam, with the
 * Malayalam PDF guide to download. Starts folded so it never pushes the list down.
 */

import { BookOpen, ChevronDown, Download } from "lucide-react";
import { useId, useState } from "react";
import { Card, SegmentedControl, buttonClass, cn } from "@/components/ui";

type Lang = "en" | "ml";

const STEPS: Record<Lang, { title: string; body: string }[]> = {
  en: [
    { title: "Create a draft", body: "Choose New quote. Pick a consumer contact, add the products with quantity, price and discount, and set a valid-until date." },
    { title: "Send it to the customer", body: "Open the quote and download the PDF. Share it on WhatsApp or in person, then press Mark as sent." },
    { title: "Record the answer", body: "Mark accepted: the contact moves to Won and the sale is created for you. Mark rejected: choose a reason, and the contact moves to Negotiation." },
    { title: "Turn waiting quotes into sales", body: "An accepted quote with no sale (for example, no branch was set) shows under Ready to convert. Select them and choose Create sales." },
  ],
  ml: [
    { title: "ഡ്രാഫ്റ്റ് ഉണ്ടാക്കുക", body: "New quote അമർത്തുക. Consumer കോൺടാക്റ്റ് തിരഞ്ഞെടുക്കുക, ഉൽപ്പന്നങ്ങൾ അളവ്, വില, ഡിസ്കൗണ്ട് സഹിതം ചേർക്കുക, സാധുത തീയതി നൽകുക." },
    { title: "ഉപഭോക്താവിന് അയക്കുക", body: "ക്വട്ടേഷൻ തുറന്ന് PDF ഡൗൺലോഡ് ചെയ്യുക. WhatsApp വഴിയോ നേരിട്ടോ നൽകിയ ശേഷം Mark as sent അമർത്തുക." },
    { title: "മറുപടി രേഖപ്പെടുത്തുക", body: "Mark accepted: കോൺടാക്റ്റ് Won ആകും, വിൽപ്പന സ്വയം ഉണ്ടാകും. Mark rejected: കാരണം തിരഞ്ഞെടുക്കുക, കോൺടാക്റ്റ് Negotiation ആകും." },
    { title: "കാത്തിരിക്കുന്നവ വിൽപ്പനയാക്കുക", body: "സ്വീകരിച്ചിട്ടും വിൽപ്പന ഇല്ലാത്തവ (ഉദാ: ബ്രാഞ്ച് ഇല്ല) Ready to convert-ൽ കാണും. അവ തിരഞ്ഞെടുത്ത് Create sales അമർത്തുക." },
  ],
};

export function QuotationGuide() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const panelId = useId();

  return (
    <Card padded={false} className="overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-navy-50/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35"
      >
        <BookOpen className="size-[18px] shrink-0 text-brand-700" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-sm font-medium text-navy-900">How quotations work</span>
        <ChevronDown className={cn("size-4 shrink-0 text-navy-500 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div id={panelId} className="space-y-4 border-t border-navy-100 px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              label="Guide language"
              value={lang}
              onValueChange={(value) => setLang(value as Lang)}
              options={[{ value: "en", label: "English" }, { value: "ml", label: "മലയാളം" }]}
            />
            <a href="/guides/quotation-workflow-malayalam.pdf" download className={buttonClass("secondary")}>
              <Download className="size-4" aria-hidden="true" />
              Malayalam PDF guide
            </a>
          </div>

          <ol lang={lang} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {STEPS[lang].map((step, index) => (
              <li key={step.title} className="flex min-w-0 gap-3 rounded-card border border-navy-100 bg-white p-3.5">
                <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{index + 1}</span>
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-navy-900">{step.title}</p>
                  <p className="mt-1 break-words text-[13px] leading-relaxed text-navy-600">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}
