"use client";

/**
 * Small pieces of help around connecting WhatsApp (Settings → WhatsApp):
 *   - ConnectGuide: what to have ready before Meta's pop-up opens, so a client is not surprised halfway through.
 *   - BillingNote: where the client pays Meta for messages. Billing belongs to the client's own WhatsApp account,
 *     so Ogera can only point to the right place in Meta.
 *   - AdvancedFold: keeps the by-hand fields out of the way when Meta's sign-up is available.
 *
 * The help is written in English and Malayalam (many of our clients read Malayalam first). Both texts live in
 * COPY below, side by side, so a change to one is easy to mirror in the other.
 */

import type { ReactNode } from "react";
import { Building2, CreditCard, UserRound, Smartphone, BadgeCheck, type LucideIcon } from "lucide-react";
import { Modal, SegmentedControl } from "@/components/ui";
import { waAccent, waSecondary } from "./waControls";

/** Meta's page for payment methods and invoices of a business (named in Meta's pricing page). */
export const BILLING_HUB_URL = "https://business.facebook.com/latest/billing_hub/";

export type GuideLang = "en" | "ml";

const STEP_ICONS: LucideIcon[] = [UserRound, Building2, Smartphone, BadgeCheck, CreditCard];

const COPY: Record<GuideLang, {
  title: string; description: string; later: string; next: string;
  steps: { title: string; text: string }[];
  permission: string;
  billingIntro: string; billingFix: string; billingButton: string;
}> = {
  en: {
    title: "Before you connect WhatsApp",
    description: "Meta opens a pop-up and it takes about 10 minutes. Have these ready.",
    later: "Not now",
    next: "Continue to Meta",
    steps: [
      { title: "A Facebook login", text: "Use the Facebook account that manages your business. Meta asks you to log in first." },
      { title: "Your business details", text: "Business name, website and address. If you have no Meta business account yet, you can create one in the pop-up." },
      { title: "A phone number for WhatsApp", text: "It must not be active on the WhatsApp or WhatsApp Business app now. Keep the phone with you: Meta sends a code by SMS or call." },
      { title: "A display name", text: "The name your customers see. Meta checks it, so use your real business name." },
      { title: "A payment card", text: "Meta charges for template messages and for replies after a free monthly limit. Add a card in Meta Billing Hub. You can do it after connecting, but messages may fail until you do." },
    ],
    permission:
      "Meta will show that Ogera CRM asks to send and receive WhatsApp messages for your account. Your number and WhatsApp account stay yours. You can remove this access at any time in your Meta business settings. Keep this page open until the pop-up finishes.",
    billingIntro:
      "Your WhatsApp messages are paid to Meta, not to Ogera. Meta charges per delivered template message, and for replies after a free monthly limit. Messages from customers are free.",
    billingFix:
      "If a send fails with a payment message, or you skipped the card when you connected, add or fix the payment method in Meta Billing Hub and send again.",
    billingButton: "Open Meta Billing Hub",
  },
  ml: {
    title: "WhatsApp ബന്ധിപ്പിക്കുന്നതിന് മുമ്പ്",
    description: "Meta ഒരു പോപ്പ്-അപ്പ് തുറക്കും. ഏകദേശം 10 മിനിറ്റ് എടുക്കും. ഇവ തയ്യാറാക്കി വയ്ക്കുക.",
    later: "ഇപ്പോൾ വേണ്ട",
    next: "Meta-യിലേക്ക് തുടരുക",
    steps: [
      { title: "ഒരു Facebook ലോഗിൻ", text: "നിങ്ങളുടെ ബിസിനസ് നിയന്ത്രിക്കുന്ന Facebook അക്കൗണ്ട് ഉപയോഗിക്കുക. ആദ്യം ലോഗിൻ ചെയ്യാൻ Meta ആവശ്യപ്പെടും." },
      { title: "ബിസിനസ് വിവരങ്ങൾ", text: "ബിസിനസ് പേര്, വെബ്സൈറ്റ്, വിലാസം. Meta ബിസിനസ് അക്കൗണ്ട് ഇല്ലെങ്കിൽ പോപ്പ്-അപ്പിൽ പുതിയത് ഉണ്ടാക്കാം." },
      { title: "WhatsApp-നുള്ള ഫോൺ നമ്പർ", text: "ഈ നമ്പർ ഇപ്പോൾ WhatsApp അല്ലെങ്കിൽ WhatsApp Business ആപ്പിൽ ഉപയോഗത്തിൽ ഉണ്ടാകരുത്. ഫോൺ കൈയിൽ വയ്ക്കുക: Meta SMS അല്ലെങ്കിൽ കോൾ വഴി ഒരു കോഡ് അയയ്ക്കും." },
      { title: "ഡിസ്പ്ലേ പേര്", text: "ഉപഭോക്താക്കൾ കാണുന്ന പേര്. Meta ഇത് പരിശോധിക്കും, അതിനാൽ നിങ്ങളുടെ യഥാർത്ഥ ബിസിനസ് പേര് നൽകുക." },
      { title: "ഒരു പേയ്‌മെന്റ് കാർഡ്", text: "ടെംപ്ലേറ്റ് സന്ദേശങ്ങൾക്കും, മാസത്തെ സൗജന്യ പരിധി കഴിഞ്ഞുള്ള മറുപടികൾക്കും Meta പണം ഈടാക്കും. Meta Billing Hub-ൽ ഒരു കാർഡ് ചേർക്കുക. ബന്ധിപ്പിച്ച ശേഷവും ചേർക്കാം, പക്ഷേ അതുവരെ സന്ദേശങ്ങൾ പരാജയപ്പെട്ടേക്കാം." },
    ],
    permission:
      "നിങ്ങളുടെ അക്കൗണ്ടിനായി WhatsApp സന്ദേശങ്ങൾ അയയ്ക്കാനും സ്വീകരിക്കാനും Ogera CRM അനുമതി ചോദിക്കുന്നതായി Meta കാണിക്കും. നിങ്ങളുടെ നമ്പറും WhatsApp അക്കൗണ്ടും നിങ്ങളുടേതായി തന്നെ തുടരും. Meta ബിസിനസ് സെറ്റിംഗ്സിൽ ഈ അനുമതി എപ്പോൾ വേണമെങ്കിലും നീക്കം ചെയ്യാം. പോപ്പ്-അപ്പ് തീരുന്നതുവരെ ഈ പേജ് തുറന്നു വയ്ക്കുക.",
    billingIntro:
      "നിങ്ങളുടെ WhatsApp സന്ദേശങ്ങളുടെ പണം Meta-യ്ക്കാണ് നൽകേണ്ടത്, Ogera-യ്ക്കല്ല. ഡെലിവർ ആയ ടെംപ്ലേറ്റ് സന്ദേശങ്ങൾക്കും, സൗജന്യ മാസ പരിധി കഴിഞ്ഞുള്ള മറുപടികൾക്കും Meta ഈടാക്കും. ഉപഭോക്താക്കൾ അയയ്ക്കുന്ന സന്ദേശങ്ങൾ സൗജന്യമാണ്.",
    billingFix:
      "പേയ്‌മെന്റ് സംബന്ധിച്ച സന്ദേശത്തോടെ അയയ്ക്കൽ പരാജയപ്പെട്ടാൽ, അല്ലെങ്കിൽ ബന്ധിപ്പിക്കുമ്പോൾ കാർഡ് ഒഴിവാക്കിയെങ്കിൽ, Meta Billing Hub-ൽ പേയ്‌മെന്റ് രീതി ചേർക്കുകയോ ശരിയാക്കുകയോ ചെയ്ത ശേഷം വീണ്ടും അയയ്ക്കുക.",
    billingButton: "Meta Billing Hub തുറക്കുക",
  },
};

/** English | മലയാളം switch. The parent keeps the choice so the guide and the billing note follow the same language. */
export function LanguageToggle({ lang, onChange }: { lang: GuideLang; onChange: (lang: GuideLang) => void }) {
  return (
    <SegmentedControl
      label="Language"
      value={lang}
      onValueChange={(v) => onChange(v === "ml" ? "ml" : "en")}
      options={[{ value: "en", label: "English" }, { value: "ml", label: "മലയാളം" }]}
      className="sm:w-fit"
    />
  );
}

export function ConnectGuide({ open, onClose, onContinue, lang, onLang }: {
  open: boolean; onClose: () => void; onContinue: () => void; lang: GuideLang; onLang: (lang: GuideLang) => void;
}) {
  const copy = COPY[lang];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={<span lang={lang}>{copy.title}</span>}
      description={<span lang={lang}>{copy.description}</span>}
      footer={
        <>
          <button type="button" className={waSecondary} onClick={onClose}><span lang={lang}>{copy.later}</span></button>
          <button type="button" data-autofocus className={waAccent} onClick={onContinue}><span lang={lang}>{copy.next}</span></button>
        </>
      }
    >
      <div className="mb-3"><LanguageToggle lang={lang} onChange={onLang} /></div>
      <ol lang={lang} className="space-y-3">
        {copy.steps.map((step, index) => {
          const Icon = STEP_ICONS[index];
          return (
            <li key={index} className="flex gap-3">
              <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><Icon className="size-4" /></span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-navy-900">{index + 1}. {step.title}</p>
                <p className="text-sm leading-5 text-navy-600">{step.text}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p lang={lang} className="mt-4 rounded-xl bg-navy-50 px-3 py-2.5 text-xs leading-5 text-navy-600">{copy.permission}</p>
    </Modal>
  );
}

export function BillingNote({ lang, onLang }: { lang: GuideLang; onLang: (lang: GuideLang) => void }) {
  const copy = COPY[lang];
  return (
    <div className="space-y-3 text-sm text-navy-600">
      <LanguageToggle lang={lang} onChange={onLang} />
      <p lang={lang}>{copy.billingIntro}</p>
      <p lang={lang}>{copy.billingFix}</p>
      <a href={BILLING_HUB_URL} target="_blank" rel="noopener noreferrer" className={`${waSecondary} inline-flex`}>
        <span lang={lang}>{copy.billingButton}</span>
      </a>
    </div>
  );
}

/**
 * The by-hand credentials and the webhook details. When Meta's sign-up is available a client never needs them
 * (the server handles the webhook), so they sit behind one closed heading. Without sign-up they show as before.
 */
export function AdvancedFold({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  if (!enabled) return <>{children}</>;
  return (
    <details className="group rounded-2xl border border-navy-100 bg-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-navy-800 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span>Advanced: connect by hand, webhook details</span>
        <span aria-hidden="true" className="text-navy-400 transition-transform group-open:rotate-180">⌄</span>
      </summary>
      <div className="space-y-5 border-t border-navy-100 p-4 sm:p-5">{children}</div>
    </details>
  );
}
