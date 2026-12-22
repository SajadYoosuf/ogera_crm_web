"use client";

/**
 * Settings, General: the company profile. The form is on the left; on the right is the letterhead
 * those details produce on quotations, updating as you type.
 */

import Image from "next/image";
import { Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Checkbox, ErrorState, Input, Skeleton, Textarea, cn } from "@/components/ui";
import { RECORD_BAND, RecordPanel } from "@/components/ui/Record";
import { useAuth } from "@/context/AuthContext";
import { getCompany, updateCompany, uploadLogo, uploadSignature, type Company } from "@/lib/api/settings";
import { MEDIA_ORIGIN } from "@/lib/api/auth";
import { Toast, errorText } from "./ui";

function absoluteUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${MEDIA_ORIGIN}${path}`;
}

/** One image the company prints (logo, signature): its thumbnail, then upload or remove. Drop a file on the thumbnail too. */
function ImageRow({ label, hint, currentUrl, onUpload, onRemove, busy }: {
  label: string;
  hint: string;
  currentUrl: string | null;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
  busy: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const url = absoluteUrl(currentUrl);

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div
        className="relative grid h-16 w-28 shrink-0 place-items-center overflow-hidden rounded-control border border-dashed border-navy-300 bg-navy-50"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); const file = e.dataTransfer.files?.[0]; if (file && !busy) void onUpload(file); }}
      >
        {url ? <Image src={url} alt={label} fill className="object-contain p-1.5" unoptimized loading="eager" /> : <span className="text-xs text-navy-500">None yet</span>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-navy-900">{label}</p>
        <p className="text-[13px] text-navy-500">{busy ? "Uploading…" : hint}</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => inputRef.current?.click()} leadingIcon={<Upload className="size-4" aria-hidden="true" />}>{url ? "Replace" : "Upload"}</Button>
        {url && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void onRemove()}>Remove</Button>}
      </div>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg" className="hidden" aria-label={`Upload ${label.toLowerCase()}`}
        onChange={(e) => { const file = e.target.files?.[0]; if (file) void onUpload(file); e.target.value = ""; }} />
    </div>
  );
}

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

type GstFields = { enabled: boolean; gstin: string; rate: string };

function gstFrom(c: Company): GstFields {
  return { enabled: Boolean(c.gst_enabled), gstin: c.gstin ?? "", rate: c.gst_default_rate ?? "" };
}

// 2 digit state code, 10 character PAN, entity number, "Z", check character. The server checks it again.
const GSTIN_PATTERN = /^(0[1-9]|[1-2][0-9]|3[0-8]|97|99)[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const RATE_PATTERN = /^\d{1,3}(\.\d{1,2})?$/;

export default function GeneralTab() {
  const { token } = useAuth();
  const [company, setCompany] = useState<Company | null>(null);
  const [fields, setFields] = useState<Fields>({ name: "", address: "", pan: "", phone: "", email: "" });
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [gst, setGst] = useState<GstFields>({ enabled: false, gstin: "", rate: "" });
  const [gstBusy, setGstBusy] = useState(false);
  const [gstShowErrors, setGstShowErrors] = useState(false);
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
      setGst(gstFrom(data));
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

  const gstinValue = gst.gstin.trim().toUpperCase();
  const gstErrors: { gstin?: string; rate?: string } = {};
  if (gstinValue && !GSTIN_PATTERN.test(gstinValue)) gstErrors.gstin = "Enter a valid 15-character GSTIN, for example 32ABCDE1234F1Z5.";
  if (gst.enabled && !gstinValue) gstErrors.gstin = "Enter the GSTIN before turning GST on.";
  if (gst.rate.trim() && (!RATE_PATTERN.test(gst.rate.trim()) || Number(gst.rate) > 100)) gstErrors.rate = "Enter a rate from 0 to 100.";
  if (gst.enabled && !gst.rate.trim()) gstErrors.rate = "Enter the default rate used when a product has none.";
  const gstDirty = company !== null && (
    gst.enabled !== Boolean(company.gst_enabled) ||
    gstinValue !== (company.gstin ?? "") ||
    gst.rate.trim() !== (company.gst_default_rate ?? "")
  );

  async function saveGst() {
    if (!token || !company) return;
    setGstShowErrors(true);
    if (gstErrors.gstin || gstErrors.rate) return;
    setGstBusy(true); setNotice(null);
    try {
      const data = await updateCompany(token, {
        gstin: gstinValue,
        gst_enabled: gst.enabled,
        ...(gst.rate.trim() ? { gst_default_rate: gst.rate.trim() } : {}),
      });
      setCompany(data); setGst(gstFrom(data)); setGstShowErrors(false);
      setNotice({ text: data.gst_enabled ? "GST is on. New bills will show the tax split." : "GST settings saved.", tone: "ok" });
    } catch (caught) { setNotice({ text: errorText(caught, "Could not save GST settings."), tone: "error" }); }
    finally { setGstBusy(false); }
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

  if (loadError) return <ErrorState description={loadError} onRetry={() => void load()} />;
  if (!company) return <Skeleton className="h-96 w-full" />;

  const logo = absoluteUrl(company.company_logo_url);
  const signature = absoluteUrl(company.company_signature_url);
  const save = (
    <Button type="submit" form="company-form" variant="primary" disabled={busy || !dirty} className="w-full">
      {busy ? "Saving…" : "Save Changes"}
    </Button>
  );

  return (
    <div className="space-y-4">
      {notice && <Toast message={notice.text} tone={notice.tone} />}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <RecordPanel title="Company details">
            <form id="company-form" onSubmit={(e) => { e.preventDefault(); if (dirty) void saveProfile(); }} className="grid gap-4 sm:grid-cols-2">
              <Input label="Company Name" value={fields.name} maxLength={120} disabled={busy} onChange={set("name")} />
              <Input label="PAN" value={fields.pan} maxLength={20} disabled={busy} onChange={set("pan")} placeholder="ABCDE1234F" />
              <Input label="Phone" type="tel" inputMode="tel" value={fields.phone} maxLength={30} disabled={busy} onChange={set("phone")} placeholder="+91 98765 43210" />
              <Input label="Email" type="email" inputMode="email" value={fields.email} maxLength={120} disabled={busy} onChange={set("email")} placeholder="info@company.com" />
              <Textarea label="Address" rows={3} value={fields.address} maxLength={500} disabled={busy} onChange={set("address")} wrapperClassName="sm:col-span-2" />
            </form>
          </RecordPanel>

          <RecordPanel title="Logo and signature">
            <div className="space-y-4">
              <ImageRow label="Company logo" hint="PNG or JPEG, up to 2 MB, about 240 × 80 px" currentUrl={company.company_logo_url} onUpload={handleLogoUpload} onRemove={handleLogoRemove} busy={logoBusy} />
              <ImageRow label="Authorised signature" hint="PNG or JPEG, up to 2 MB, transparent works best" currentUrl={company.company_signature_url} onUpload={handleSigUpload} onRemove={handleSigRemove} busy={sigBusy} />
            </div>
          </RecordPanel>

          <RecordPanel title="GST">
            <form onSubmit={(e) => { e.preventDefault(); if (gstDirty) void saveGst(); }} className="space-y-4" noValidate>
              <Checkbox
                label="Charge GST on bills"
                description="Prices you enter already include GST. Bills show the taxable value with CGST and SGST, and totals do not change."
                checked={gst.enabled}
                disabled={gstBusy}
                onCheckedChange={(checked) => setGst((prev) => ({ ...prev, enabled: checked }))}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="GSTIN"
                  value={gst.gstin}
                  maxLength={15}
                  disabled={gstBusy}
                  autoCapitalize="characters"
                  placeholder="32ABCDE1234F1Z5"
                  hint="15 characters. The first 2 digits are your state code (Kerala is 32)."
                  error={gstShowErrors ? gstErrors.gstin : undefined}
                  onChange={(e) => setGst((prev) => ({ ...prev, gstin: e.target.value.toUpperCase() }))}
                />
                <Input
                  label="Default GST rate (%)"
                  inputMode="decimal"
                  value={gst.rate}
                  maxLength={6}
                  disabled={gstBusy}
                  placeholder="18"
                  hint="Used for products that have no GST rate of their own."
                  error={gstShowErrors ? gstErrors.rate : undefined}
                  onChange={(e) => setGst((prev) => ({ ...prev, rate: e.target.value }))}
                />
              </div>
              <p className="rounded-control bg-navy-50 px-3.5 py-2.5 text-xs text-navy-600">
                Applies to sales made after you turn it on. Older sales keep the way they were billed. Supply within your state only (CGST and SGST).
              </p>
              <div className="flex justify-end">
                <Button type="submit" disabled={gstBusy || !gstDirty} className="w-full sm:w-auto">
                  {gstBusy ? "Saving…" : "Save GST settings"}
                </Button>
              </div>
            </form>
          </RecordPanel>
        </div>

        <aside className="hidden min-w-0 lg:sticky lg:top-[140px] lg:block">
          <div className={cn("space-y-3 rounded-card p-4 shadow-card", RECORD_BAND)}>
            <p className="text-[13px] text-white/70">On your quotations</p>
            <div className="space-y-3 rounded-control bg-white p-4 text-navy-900" aria-label="Letterhead preview">
              {logo && <div className="relative h-10 w-32"><Image src={logo} alt="" fill className="object-contain object-left" unoptimized /></div>}
              <div className="break-words">
                <p className="text-sm font-semibold">{fields.name.trim() || "Company name"}</p>
                {fields.address.trim() && <p className="whitespace-pre-line text-xs leading-5 text-navy-500">{fields.address.trim()}</p>}
                <p className="text-xs leading-5 text-navy-500">{[fields.phone.trim(), fields.email.trim()].filter(Boolean).join(", ")}</p>
                {fields.pan.trim() && <p className="text-xs leading-5 text-navy-500">PAN {fields.pan.trim()}</p>}
              </div>
              {signature && (
                <div className="border-t border-navy-100 pt-2">
                  <div className="relative ml-auto h-10 w-28"><Image src={signature} alt="" fill className="object-contain object-right" unoptimized /></div>
                  <p className="text-right text-xs text-navy-500">Authorised signature</p>
                </div>
              )}
            </div>
            {save}
          </div>
        </aside>
      </div>
      <div className="sticky bottom-0 -mx-4 border-t border-navy-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-7 lg:hidden">{save}</div>
    </div>
  );
}
