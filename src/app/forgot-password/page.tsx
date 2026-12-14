"use client";

import { Check, Eye, EyeOff, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Button, Input, buttonClass, cn } from "@/components/ui";
import { AuthShell } from "@/features/auth/components/AuthShell";
import OtpInput from "@/features/auth/components/OtpInput";
import { ApiError } from "@/lib/api/auth";
import { requestResetCode, resetPassword, verifyResetCode } from "@/lib/api/password-reset";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, validateNewPassword } from "@/lib/password-rules";

type Step = "email" | "sending" | "send_failed" | "otp" | "reset" | "done";

const CODE_LENGTH = 6;
const emptyDigits = () => Array.from({ length: CODE_LENGTH }, () => "");

function errorText(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(emptyDigits);
  const [resetToken, setResetToken] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [needsNewCode, setNeedsNewCode] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // Count down the resend cooldown one second at a time.
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function sendCode() {
    setBusy(true);
    setMessage("");
    try {
      const sent = await requestResetCode(email);
      setMaskedEmail(sent.email_masked);
      setResendIn(sent.resend_in_seconds);
      setDigits(emptyDigits());
      setNeedsNewCode(false);
      setStep("otp");
    } catch (error) {
      if (step === "otp") {
        setMessage(errorText(error));
      } else {
        setStep("send_failed");
        setMessage(errorText(error));
      }
    } finally {
      setBusy(false);
    }
  }

  async function startSending() {
    setStep("sending");
    setMessage("");
    await sendCode();
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!email.trim()) {
      setMessage("Enter the email address on your account to get a code.");
      document.getElementById("reset-email")?.focus();
      return;
    }
    await startSending();
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = digits.join("");
    if (code.length !== CODE_LENGTH || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const verified = await verifyResetCode(email, code);
      setResetToken(verified.reset_token);
      setPassword("");
      setConfirm("");
      setStep("reset");
    } catch (error) {
      const text = errorText(error);
      setMessage(text);
      // A wrong code clears the boxes so the user can retype. An expired or locked code needs a new one.
      setDigits(emptyDigits());
      setNeedsNewCode(/expired|Too many|No active code/.test(text));
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const errors = validateNewPassword(password, confirm);
    if (!confirm && !errors.password) errors.confirm = "Re-enter your new password.";
    if (errors.password || errors.confirm) {
      // Focus the first field with an error so the user can correct it.
      document.getElementById(errors.password ? "new-password" : "confirm-password")?.focus();
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      await resetPassword(resetToken, password);
      setPassword("");
      setConfirm("");
      setStep("done");
    } catch (error) {
      setMessage(errorText(error));
      // An expired or already used link cannot be retried; the user has to start again.
      setNeedsNewCode(/expired or was already used/.test(errorText(error)));
    } finally {
      setBusy(false);
    }
  }

  const rules = validateNewPassword(password, confirm);
  const passwordError = (submitted || password.length > 0) ? rules.password : undefined;
  const confirmError = (submitted || confirm.length > 0) ? (rules.confirm ?? (submitted && !confirm ? "Re-enter your new password." : undefined)) : undefined;
  const codeComplete = digits.every(Boolean);

  // Which of the three things the person is doing: asking for a code, entering it, or choosing a password.
  const at = step === "done" ? 3 : step === "reset" ? 2 : step === "otp" ? 1 : 0;

  const panel = (
    <>
      <h2 className="text-[28px] font-semibold leading-snug tracking-[-0.02em]">Let&rsquo;s get you back in.</h2>
      <p lang="ml" className="mt-2 text-sm text-white/70">പാസ്‌വേഡ് മാറ്റാം, സുരക്ഷിതമായി.</p>
      <ol aria-label="Reset steps" className="mt-8 space-y-6">
        {STEPS.map(([title, detail], index) => (
          <li key={title} aria-current={index === at ? "step" : undefined} className="relative flex gap-4">
            {index < STEPS.length - 1 && <span aria-hidden="true" className="absolute -bottom-6 left-[21px] top-11 w-px bg-white/25" />}
            <span aria-hidden="true" className={cn("grid size-11 shrink-0 place-items-center rounded-full text-[15px] font-semibold",
              index < at ? "bg-brand-300 text-navy-900" : index === at ? "bg-white text-navy-900" : "bg-white/10 text-white/70 ring-1 ring-white/25")}>
              {index < at ? <Check className="size-5" /> : index + 1}
            </span>
            <span className={cn("min-w-0 pt-0.5", index > at && "opacity-60")}>
              <span className="block text-[15px] font-semibold">{title}</span>
              <span className="block text-sm text-white/70">{detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </>
  );

  const back = <Link href="/" className={cn(LINK, "tap mt-5 inline-flex items-center self-center text-sm")}>Back to Login</Link>;
  const heading = (title: string, note: React.ReactNode) => (
    <div className="mb-6">
      {/* Phones have no side panel, so the progress shows as three bars here. */}
      <div aria-hidden="true" className="mb-4 flex gap-1.5 lg:hidden">
        {STEPS.map(([label], index) => <span key={label} className={cn("h-1 flex-1 rounded-full", index <= at ? "bg-brand-600" : "bg-navy-100")} />)}
      </div>
      <h1 id="reset-title" className="text-[26px] font-semibold tracking-[-0.02em] text-navy-900">{title}</h1>
      {note && <p className="mt-1.5 break-words text-sm text-navy-500">{note}</p>}
    </div>
  );
  const eye = (shown: boolean, toggle: () => void) => (
    <button type="button" onClick={toggle} aria-label={shown ? "Hide password" : "Show password"}
      className="tap-square grid size-10 place-items-center rounded-control hover:text-navy-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
      {shown ? <Eye className="size-5" aria-hidden="true" /> : <EyeOff className="size-5" aria-hidden="true" />}
    </button>
  );

  return (
    <AuthShell titleId="reset-title" panel={panel} copyright="© 2026 Ogera Ventures Pvt. Ltd. · Made in Kerala">
      {step === "email" && (
        <form className="flex flex-col" onSubmit={handleEmailSubmit} noValidate>
          {heading("Reset Your Password", "Enter your account email and we’ll send you a 6-digit verification code.")}
          <Input
            id="reset-email" type="email" autoComplete="email" label="Email address" placeholder="you@ogera.com" autoFocus
            leading={<Mail className="size-4" aria-hidden="true" />} className={FIELD} value={email}
            onChange={(event) => { setEmail(event.target.value); setMessage(""); }} error={message || undefined}
          />
          <Button variant="primary" size="lg" type="submit" loading={busy} className={cn(SUBMIT, "mt-5")}>{busy ? "Sending…" : "Send Code"}</Button>
          {back}
        </form>
      )}

      {step === "sending" && (
        <div className="flex flex-col" role="status">
          {heading("Sending Your Code…", "We’re sending a 6-digit verification code to your email. This usually takes just a few seconds.")}
          <span aria-hidden="true" className="size-10 self-center rounded-full border-[3px] border-navy-100 border-t-brand-600 motion-safe:animate-spin" />
          {back}
        </div>
      )}

      {step === "send_failed" && (
        <div className="flex flex-col">
          {heading("Check Your Email", null)}
          <p role="alert" className={cn(NOTICE, "mb-4")}>{message}</p>
          <Button variant="primary" size="lg" loading={busy} className={SUBMIT} onClick={() => void startSending()}>{busy ? "Sending…" : "Try Again"}</Button>
          {back}
        </div>
      )}

      {step === "otp" && (
        <form className="flex flex-col" onSubmit={handleVerify} noValidate>
          {heading("Check Your Email", <>We’ve sent a 6-digit code to <strong className="font-semibold text-navy-800">{maskedEmail}</strong>. Enter it below to continue.</>)}
          <OtpInput digits={digits} onChange={setDigits} disabled={busy} />
          {message && <p role="alert" className={cn(NOTICE, "mt-4")}>{message}</p>}
          <Button variant="primary" size="lg" type="submit" loading={busy} disabled={!codeComplete} className={cn(SUBMIT, "mt-5")}>{busy ? "Verifying…" : "Verify Code"}</Button>
          <p className="mt-4 text-center text-sm text-navy-500">
            Didn’t get it?{" "}
            {resendIn > 0 ? (
              <span className="tabular-nums">Resend in {resendIn}s</span>
            ) : (
              <button type="button" className={cn(LINK, "tap")} onClick={() => void sendCode()} disabled={busy}>Resend Code</button>
            )}
            {needsNewCode && resendIn <= 0 && <span> (request a new code)</span>}
          </p>
          {back}
        </form>
      )}

      {step === "reset" && (
        <form className="flex flex-col gap-4" onSubmit={handleReset} noValidate>
          <div className="-mb-4">{heading("Create a New Password", `Use ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters. You’ll use this to log in next time.`)}</div>
          <Input
            id="new-password" type={showPassword ? "text" : "password"} autoComplete="new-password" label="New password" placeholder="Enter new password"
            leading={<Lock className="size-4" aria-hidden="true" />} className={cn(FIELD, "pr-12")} trailing={eye(showPassword, () => setShowPassword((v) => !v))}
            value={password} onChange={(event) => setPassword(event.target.value)} error={passwordError}
          />
          <Input
            id="confirm-password" type={showConfirm ? "text" : "password"} autoComplete="new-password" label="Confirm new password" placeholder="Re-enter new password"
            leading={<Lock className="size-4" aria-hidden="true" />} className={cn(FIELD, "pr-12")} trailing={eye(showConfirm, () => setShowConfirm((v) => !v))}
            value={confirm} onChange={(event) => setConfirm(event.target.value)} error={confirmError}
          />
          {message && <p role="alert" className={NOTICE}>{message}</p>}
          <Button variant="primary" size="lg" type="submit" loading={busy} className={SUBMIT}>{busy ? "Resetting…" : "Reset Password"}</Button>
          {needsNewCode && (
            <button type="button" className={cn(LINK, "tap self-center text-sm")} onClick={() => { setNeedsNewCode(false); void startSending(); }}>Start Again</button>
          )}
          <div className="-mt-4 flex flex-col">{back}</div>
        </form>
      )}

      {step === "done" && (
        <div className="flex flex-col">
          <span aria-hidden="true" className="mb-4 grid size-14 place-items-center rounded-full bg-success-50 text-success-600 ring-1 ring-success-200"><Check className="size-7" /></span>
          {heading("Password Updated", "You can now log in with your new password.")}
          <Link href="/" className={buttonClass("primary", "lg", SUBMIT)}>Back to Login</Link>
        </div>
      )}
    </AuthShell>
  );
}

const STEPS = [
  ["Your email", "We send a 6-digit code to it"],
  ["The code", "Enter it to show it is really you"],
  ["New password", "Set it and sign in again"],
] as const;
const LINK = "rounded font-semibold text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35";
const NOTICE = "rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700";
const FIELD = "min-h-12 sm:min-h-12";
const SUBMIT = "min-h-12 w-full text-[15px]";
