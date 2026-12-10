"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { getCompany, updateCompany, uploadLogo, uploadSignature, type Company } from "@/lib/api/settings";
import { MEDIA_ORIGIN } from "@/lib/api/auth";
import { ErrorBlock, Panel, Spinner, Toast, accentButton, errorText, Icon, icons } from "./ui";

function absoluteUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${MEDIA_ORIGIN}${path}`;
}

// ── Image upload card ────────────────────────────────────────────────────────

type ImageUploadProps = {
  label: string;
  hint: string;
  currentUrl: string | null;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
  busy: boolean;
};

function ImageUpload({ label, hint, currentUrl, onUpload, onRemove, busy }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const absUrl = absoluteUrl(currentUrl);

  function handleFile(file: File) {
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);
    void onUpload(file).then(() => setPreview(null));
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  const displayUrl = preview ?? absUrl;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
      {/* Preview box */}
      <div
        className="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#E5E7EA] bg-[#F7F7F9] transition-colors hover:border-[#0E4D3A]/40"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        {displayUrl ? (
          <Image src={displayUrl} alt={label} fill className="object-contain p-2" unoptimized loading="eager" />
        ) : (
          <span className="text-[11px] font-medium text-[#9AA0AC] text-center px-2">No image</span>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#0E4D3A] border-t-transparent" />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold text-[#1A1C21]">{label}</p>
        <p className="text-xs text-[#9AA0AC]">{hint}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E7EA] bg-white px-3 text-xs font-semibold text-[#3A3E4A] hover:bg-[#F4F5F7] disabled:opacity-50 transition-colors"
          >
            <Icon className="h-3.5 w-3.5">{icons.upload}</Icon>
            {displayUrl ? "Replace" : "Upload"}
          </button>
          {displayUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onRemove()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E7EA] bg-white px-3 text-xs font-semibold text-[#B42323] hover:bg-red-50 disabled:opacity-50 transition-colors"
            >
              Remove
            </button>
          )}
        </div>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleChange} />
      </div>
    </div>
  );
}

// ── Main tab ─────────────────────────────────────────────────────────────────

type Fields = {
  name: string;
  address: string;
  pan: string;
  phone: string;
  email: string;
};

function fieldsFrom(c: Company): Fields {
  return { name: c.company_name, address: c.address ?? "", pan: c.pan ?? "", phone: c.phone ?? "", email: c.email ?? "" };
}

export default function GeneralTab() {
  const { token } = useAuth();
  const [company, setCompany] = useState<Company | null>(null);
  const [fields, setFields] = useState<Fields>({ name: "", address: "", pan: "", phone: "", email: "" });
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [sigBusy, setSigBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError("Sign in again to view settings."); return; }
    setLoadError("");
    try {
      const data = await getCompany(token);
      setCompany(data);
      setFields(fieldsFrom(data));
    } catch (caught) { setLoadError(errorText(caught, "Company details could not be loaded.")); }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function set(field: keyof Fields) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFields((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function saveProfile() {
    if (!token || !company) return;
    setBusy(true); setNotice(null);
    try {
      const data = await updateCompany(token, {
        company_name: fields.name.trim() || undefined,
        address: fields.address.trim() || "",
        pan: fields.pan.trim() || "",
        phone: fields.phone.trim() || "",
        email: fields.email.trim() || "",
      });
      setCompany(data); setFields(fieldsFrom(data));
      setNotice({ text: "Company profile saved.", tone: "ok" });
    } catch (caught) { setNotice({ text: errorText(caught, "Could not save."), tone: "error" }); }
    finally { setBusy(false); }
  }

  async function handleLogoUpload(file: File) {
    if (!token) return;
    setLogoBusy(true); setNotice(null);
    try {
      const data = await uploadLogo(token, file);
      setCompany(data); setNotice({ text: "Logo updated.", tone: "ok" });
    } catch (caught) { setNotice({ text: errorText(caught, "Logo upload failed."), tone: "error" }); }
    finally { setLogoBusy(false); }
  }

  async function handleLogoRemove() {
    if (!token) return;
    setLogoBusy(true); setNotice(null);
    try {
      const data = await updateCompany(token, { company_logo_url: "" });
      setCompany(data); setNotice({ text: "Logo removed.", tone: "ok" });
    } catch (caught) { setNotice({ text: errorText(caught, "Could not remove logo."), tone: "error" }); }
    finally { setLogoBusy(false); }
  }

  async function handleSigUpload(file: File) {
    if (!token) return;
    setSigBusy(true); setNotice(null);
    try {
      const data = await uploadSignature(token, file);
      setCompany(data); setNotice({ text: "Signature updated.", tone: "ok" });
    } catch (caught) { setNotice({ text: errorText(caught, "Signature upload failed."), tone: "error" }); }
    finally { setSigBusy(false); }
  }

  async function handleSigRemove() {
    if (!token) return;
    setSigBusy(true); setNotice(null);
    try {
      const data = await updateCompany(token, { company_signature_url: "" });
      setCompany(data); setNotice({ text: "Signature removed.", tone: "ok" });
    } catch (caught) { setNotice({ text: errorText(caught, "Could not remove signature."), tone: "error" }); }
    finally { setSigBusy(false); }
  }

  const dirty = company !== null && (
    fields.name.trim() !== company.company_name ||
    fields.address.trim() !== (company.address ?? "") ||
    fields.pan.trim() !== (company.pan ?? "") ||
    fields.phone.trim() !== (company.phone ?? "") ||
    fields.email.trim() !== (company.email ?? "")
  );

  if (loadError) return <ErrorBlock message={loadError} onRetry={() => void load()} />;
  if (!company) return <Spinner />;

  const FIELD = "crm-input";
  const LABEL = "text-xs font-semibold text-[#4B5060]";

  return (
    <div className="space-y-5">
      {notice && <Toast message={notice.text} tone={notice.tone} />}

      {/* ── Branding ── */}
      <Panel title="Branding" subtitle="Logo and authorized signature used on PDFs and documents">
        <div className="space-y-6">
          <ImageUpload
            label="Company Logo"
            hint="PNG or JPEG · max 2 MB · recommended 240 × 80 px"
            currentUrl={company.company_logo_url}
            onUpload={handleLogoUpload}
            onRemove={handleLogoRemove}
            busy={logoBusy}
          />
          <div className="border-t border-[#F0F0F4]" />
          <ImageUpload
            label="Authorized Signature"
            hint="PNG or JPEG · max 2 MB · transparent background works best"
            currentUrl={company.company_signature_url}
            onUpload={handleSigUpload}
            onRemove={handleSigRemove}
            busy={sigBusy}
          />
        </div>
      </Panel>

      {/* ── Company Details ── */}
      <Panel title="Company Details" subtitle="Printed on quotations and other customer-facing documents">
        <form
          onSubmit={(e) => { e.preventDefault(); if (dirty) void saveProfile(); }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="company-name" className={LABEL}>Company Name</label>
              <input id="company-name" value={fields.name} maxLength={120} disabled={busy} onChange={set("name")} className={FIELD} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="company-pan" className={LABEL}>PAN</label>
              <input id="company-pan" value={fields.pan} maxLength={20} disabled={busy} onChange={set("pan")} className={FIELD} placeholder="ABCDE1234F" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="company-phone" className={LABEL}>Phone</label>
              <input id="company-phone" type="tel" inputMode="tel" value={fields.phone} maxLength={30} disabled={busy} onChange={set("phone")} className={FIELD} placeholder="+91 98765 43210" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="company-email" className={LABEL}>Email</label>
              <input id="company-email" type="email" inputMode="email" value={fields.email} maxLength={120} disabled={busy} onChange={set("email")} className={FIELD} placeholder="info@company.com" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="company-address" className={LABEL}>Address</label>
            <textarea
              id="company-address"
              rows={3}
              value={fields.address}
              maxLength={500}
              disabled={busy}
              onChange={set("address")}
              className="crm-input resize-none"
              placeholder="52–59, HSR Layout, 3rd Floor, Bengaluru, Karnataka – 560055"
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={busy || !dirty} className={accentButton}>
              {busy ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
