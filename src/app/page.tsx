"use client";

import { Eye, EyeOff, FileText, Lock, Mail, MessageCircle, PhoneCall, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import { Button, Input, cn, toast } from "@/components/ui";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { useLogin } from "@/features/auth/hooks/useLogin";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

type Language = "en" | "ml";

/** Support WhatsApp number (+91 7994436444), opened from the "Chat with us" link. */
const WHATSAPP_URL = "https://wa.me/917994436444";

const COPY = {
  en: {
    title: "Welcome back",
    subtitle: "Namaskaram! Sign in to see today's follow-ups.",
    panelTitle: "Every lead, followed to the end.",
    trail: [
      ["An enquiry arrives", "From WhatsApp, a call, Instagram or a walk-in"],
      ["You are reminded", "Each follow-up shows up on the day it is due"],
      ["The quotation goes out", "Sent and tracked against the same customer"],
      ["The sale is closed", "Payments and history stay in one place"],
    ],
    copyright: "© 2026 Ogera Ventures Pvt. Ltd. · Made in Kerala",
    logoAlt: "Ogera logo",
    emailLabel: "Email address",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    offline: "You’re offline. Reconnect to sign in.",
    missingFields: "Enter your email and password to continue.",
    signedIn: "Signed in. Welcome back.",
    login: "Login",
    signingIn: "Signing in…",
    redirecting: "Redirecting…",
    tryAgain: "Try again",
    forgotPrefix: "Forgot password?",
    resetLink: "Reset here",
    helpPrefix: "Need help?",
    whatsappLink: "Chat with us on WhatsApp",
  },
  ml: {
    title: "സ്വാഗതം",
    subtitle: "നമസ്കാരം! ഇന്നത്തെ ഫോളോ-അപ്പുകൾ കാണാൻ സൈൻ ഇൻ ചെയ്യുക.",
    panelTitle: "ഒരു ലീഡും ഇനി മിസ്സാകില്ല.",
    trail: [
      ["അന്വേഷണം വരുന്നു", "വാട്സ്ആപ്പ്, കോൾ, ഇൻസ്റ്റാഗ്രാം അല്ലെങ്കിൽ നേരിട്ട്"],
      ["ഓർമ്മപ്പെടുത്തൽ കിട്ടുന്നു", "ഓരോ ഫോളോ-അപ്പും അതിന്റെ ദിവസം കാണാം"],
      ["ക്വട്ടേഷൻ അയയ്ക്കുന്നു", "അതേ ഉപഭോക്താവിന്റെ കീഴിൽ രേഖപ്പെടുത്തുന്നു"],
      ["വിൽപ്പന പൂർത്തിയാകുന്നു", "പേയ്‌മെന്റും ചരിത്രവും ഒരിടത്ത്"],
    ],
    copyright: "© 2026 ഒഗേര വെഞ്ചേഴ്സ് പ്രൈവറ്റ് ലിമിറ്റഡ് · കേരളത്തിൽ നിർമ്മിച്ചത്",
    logoAlt: "ഒഗേര ലോഗോ",
    emailLabel: "ഇമെയിൽ വിലാസം",
    passwordLabel: "പാസ്‌വേഡ്",
    passwordPlaceholder: "പാസ്‌വേഡ് നൽകുക",
    showPassword: "പാസ്‌വേഡ് കാണിക്കുക",
    hidePassword: "പാസ്‌വേഡ് മറയ്ക്കുക",
    offline: "നിങ്ങൾ ഓഫ്‌ലൈനിലാണ്. സൈൻ ഇൻ ചെയ്യാൻ വീണ്ടും കണക്ട് ചെയ്യുക.",
    missingFields: "തുടരാൻ ഇമെയിലും പാസ്‌വേഡും നൽകുക.",
    signedIn: "സ്വാഗതം! ലോഗിൻ ചെയ്തു.",
    login: "ലോഗിൻ",
    signingIn: "സൈൻ ഇൻ ചെയ്യുന്നു…",
    redirecting: "തിരിച്ചുവിടുന്നു…",
    tryAgain: "വീണ്ടും ശ്രമിക്കുക",
    forgotPrefix: "പാസ്‌വേഡ് മറന്നോ?",
    resetLink: "ഇവിടെ പുനഃസജ്ജമാക്കുക",
    helpPrefix: "സഹായം വേണോ?",
    whatsappLink: "വാട്സ്ആപ്പിൽ ഞങ്ങളുമായി സംസാരിക്കുക",
  },
} satisfies Record<Language, unknown>;

const TRAIL_ICONS = [MessageCircle, PhoneCall, FileText, Trophy];
const LINK = "font-semibold text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 rounded";
const NOTICE = "rounded-control border px-3 py-2.5 text-sm";

export default function Home() {
  const router = useRouter();
  const isOnline = useOnlineStatus();
  const { state, submit, reset } = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const [validationMessage, setValidationMessage] = useState("");
  const offlineRef = useRef<HTMLParagraphElement>(null);

  const t = COPY[language];
  const isSubmitting = state.status === "loading" || state.status === "success";
  const apiError = state.status === "error" ? state.error : null;
  const isWebBlocked = apiError?.kind === "web_not_allowed";
  const message = validationMessage || (isWebBlocked ? "" : apiError?.message) || "";

  function clearErrors() {
    setValidationMessage("");
    if (state.status === "error") reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    if (!isOnline) {
      // No request while offline: bring the offline warning into focus so the user sees why nothing happened.
      offlineRef.current?.focus();
      return;
    }
    if (!email.trim() || !password) {
      setValidationMessage(t.missingFields);
      // Move focus to the first empty field so the user can fix it straight away.
      document.getElementById(email.trim() ? "password" : "email")?.focus();
      return;
    }
    setValidationMessage("");
    if (await submit(email, password)) {
      toast.success(t.signedIn);
      router.push("/dashboard");
    }
  }

  const languageSwitch = (
    <div role="group" aria-label="Language" className="flex rounded-full bg-navy-50 p-1 ring-1 ring-navy-100">
      {([["en", "English"], ["ml", "മലയാളം"]] as const).map(([value, label]) => (
        <button key={value} type="button" lang={value} aria-pressed={language === value} onClick={() => setLanguage(value)}
          className={cn("tap rounded-full px-3 py-1 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35",
            language === value ? "bg-white text-navy-900 shadow-xs" : "text-navy-500 hover:text-navy-800")}>
          {label}
        </button>
      ))}
    </div>
  );

  // The one picture on the page: what the product does with a lead, in the order it happens.
  const trail = (
    <>
      <h2 className="text-[28px] font-semibold leading-snug tracking-[-0.02em]">{t.panelTitle}</h2>
      <ol className="mt-8 space-y-6">
        {t.trail.map(([title, detail], index) => {
          const Icon = TRAIL_ICONS[index];
          const last = index === t.trail.length - 1;
          return (
            <li key={title} className="relative flex gap-4">
              {!last && <span aria-hidden="true" className="absolute -bottom-6 left-[21px] top-11 w-px bg-white/25" />}
              <span aria-hidden="true" className={cn("grid size-11 shrink-0 place-items-center rounded-full", last ? "bg-brand-300 text-navy-900" : "bg-white/10 ring-1 ring-white/25")}>
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 pt-0.5">
                <span className="block text-[15px] font-semibold">{title}</span>
                <span className="block text-sm text-white/70">{detail}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );

  return (
    <AuthShell lang={language} titleId="login-title" panel={trail} corner={languageSwitch} copyright={t.copyright} logoAlt={t.logoAlt}>
      <h1 id="login-title" className="text-[28px] font-semibold tracking-[-0.02em] text-navy-900">{t.title}</h1>
      <p className="mt-1.5 text-sm text-navy-500">{t.subtitle}</p>

      <form className="mt-7 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <Input
          id="email" name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} label={t.emailLabel}
          placeholder="name@company.com" leading={<Mail className="size-4" aria-hidden="true" />} className="min-h-12 sm:min-h-12"
          value={email} onChange={(event) => { setEmail(event.target.value); clearErrors(); }}
          aria-describedby={message ? "login-message" : undefined} aria-invalid={Boolean(validationMessage) && !email.trim()}
        />
        <Input
          id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" label={t.passwordLabel}
          placeholder={t.passwordPlaceholder} leading={<Lock className="size-4" aria-hidden="true" />} className="min-h-12 pr-12 sm:min-h-12"
          value={password} onChange={(event) => { setPassword(event.target.value); clearErrors(); }}
          aria-describedby={message ? "login-message" : undefined} aria-invalid={Boolean(validationMessage) && !password}
          trailing={
            <button type="button" aria-label={showPassword ? t.hidePassword : t.showPassword}
              // Keep focus in the password field so the keyboard stays put and the layout doesn't shift before the tap lands.
              onMouseDown={(event) => event.preventDefault()} onClick={() => setShowPassword((visible) => !visible)}
              className="tap-square grid size-10 place-items-center rounded-control hover:text-navy-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
              {showPassword ? <Eye className="size-5" aria-hidden="true" /> : <EyeOff className="size-5" aria-hidden="true" />}
            </button>
          }
        />

        {!isOnline && <p ref={offlineRef} tabIndex={-1} role="alert" className={cn(NOTICE, "border-warning-200 bg-warning-50 text-warning-600")}>{t.offline}</p>}
        {message && <p id="login-message" role="alert" className={cn(NOTICE, "border-danger-200 bg-danger-50 text-danger-700")}>{message}</p>}

        <Button variant="primary" size="lg" type="submit" loading={isSubmitting} className="min-h-12 w-full text-[15px]">
          {state.status === "loading" ? t.signingIn : state.status === "success" ? t.redirecting : apiError?.retryable ? t.tryAgain : t.login}
        </Button>
      </form>

      <div className="mt-6 space-y-2 border-t border-navy-100 pt-5 text-sm text-navy-500">
        <p>{t.forgotPrefix} <Link href="/forgot-password" className={cn(LINK, "tap inline-flex items-center")}>{t.resetLink}</Link></p>
        <p>{t.helpPrefix} <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={cn(LINK, "tap inline-flex items-center")}>{t.whatsappLink}</a></p>
      </div>
    </AuthShell>
  );
}
