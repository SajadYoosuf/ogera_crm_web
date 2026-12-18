"use client";

import { FormEvent, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { changePassword, updateMe, type MyProfile } from "@/lib/api/settings";
import { Button, Input } from "@/components/ui";
import { RecordPanel } from "@/components/ui/Record";
import { Toast, errorText } from "./ui";

// Same rule as the server: 6 to 15 characters with at least one letter and one digit.
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{6,15}$/;

type Notice = { text: string; tone: "ok" | "error" };

export default function AccountTab({ profile, onSaved }: { profile: MyProfile; onSaved?: (next: MyProfile) => void }) {
  const { token, user, setSession } = useAuth();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [emailEditing, setEmailEditing] = useState(false);
  const [emailPassword, setEmailPassword] = useState("");
  const [detailsSaving, setDetailsSaving] = useState(false);
  const [detailsNotice, setDetailsNotice] = useState<Notice | null>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<Notice | null>(null);

  const nameTrim = name.trim();
  const emailTrim = email.trim().toLowerCase();
  const emailChanged = emailTrim !== profile.email.toLowerCase();
  const detailsChanged = nameTrim !== profile.name || emailChanged;
  const detailsValid = nameTrim.length > 0 && (!emailChanged || emailPassword.length > 0);

  const passwordValid = PASSWORD_RULE.test(next);
  const passwordsMatch = next.length > 0 && next === confirm;
  const canUpdatePassword = current.length > 0 && passwordValid && passwordsMatch && !passwordSaving;

  function cancelEmailEdit() {
    setEmailEditing(false);
    setEmail(profile.email);
    setEmailPassword("");
  }

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    if (!token) { setDetailsNotice({ text: "Sign in again before saving.", tone: "error" }); return; }
    setDetailsSaving(true); setDetailsNotice(null);
    try {
      const patch: { name?: string; email?: string; current_password?: string } = {};
      if (nameTrim !== profile.name) patch.name = nameTrim;
      if (emailChanged) { patch.email = emailTrim; patch.current_password = emailPassword; }
      const saved = await updateMe(token, patch);
      if (token && user) setSession(token, { ...user, name: saved.name, email: saved.email });
      onSaved?.(saved);
      setName(saved.name); setEmail(saved.email);
      setEmailEditing(false); setEmailPassword("");
      setDetailsNotice({ text: "Your details are saved.", tone: "ok" });
    } catch (caught) {
      setDetailsNotice({ text: errorText(caught, "Your details could not be saved."), tone: "error" });
    } finally { setDetailsSaving(false); }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    if (!canUpdatePassword) return;
    if (!token) { setPasswordNotice({ text: "Sign in again before saving.", tone: "error" }); return; }
    setPasswordSaving(true); setPasswordNotice(null);
    try {
      await changePassword(token, { current_password: current, new_password: next });
      setCurrent(""); setNext(""); setConfirm("");
      setPasswordNotice({ text: "Password updated. We emailed you a confirmation.", tone: "ok" });
    } catch (caught) {
      setPasswordNotice({ text: errorText(caught, "Your password could not be changed."), tone: "error" });
    } finally { setPasswordSaving(false); }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <RecordPanel title="Your details">
        <form onSubmit={(event) => void saveDetails(event)} className="space-y-4">
          {detailsNotice && <Toast message={detailsNotice.text} tone={detailsNotice.tone} />}
          <Input label="Full Name" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} autoComplete="name" />
          <div>
            <Input label="Email Address" type="email" value={email} maxLength={120} disabled={!emailEditing} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
            {emailEditing
              ? <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={cancelEmailEdit}>Keep my current email</Button>
              : <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => setEmailEditing(true)}>Change email address</Button>}
          </div>
          {emailEditing && (
            <Input label="Password, to confirm the new email" type="password" value={emailPassword} onChange={(event) => setEmailPassword(event.target.value)} autoComplete="current-password" />
          )}
          <Button type="submit" variant="primary" disabled={!detailsChanged || !detailsValid || detailsSaving}>{detailsSaving ? "Saving…" : "Save Changes"}</Button>
        </form>
      </RecordPanel>

      <RecordPanel title="Change password">
        <form onSubmit={(event) => void savePassword(event)} className="space-y-4">
          {passwordNotice && <Toast message={passwordNotice.text} tone={passwordNotice.tone} />}
          <Input label="Current Password" type="password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" />
          <Input label="New Password" type="password" value={next} maxLength={15} onChange={(event) => setNext(event.target.value)} autoComplete="new-password"
            hint="6 to 15 characters, with a letter and a number" error={next.length > 0 && !passwordValid ? "Needs a letter and a number" : undefined} />
          <Input label="Confirm New Password" type="password" value={confirm} maxLength={15} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password"
            hint={passwordsMatch ? "Passwords match" : undefined} error={confirm.length > 0 && !passwordsMatch ? "Passwords do not match yet" : undefined} />
          <Button type="submit" variant="primary" disabled={!canUpdatePassword}>{passwordSaving ? "Updating…" : "Update Password"}</Button>
        </form>
      </RecordPanel>
    </div>
  );
}
