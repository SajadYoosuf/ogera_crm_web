"use client";

/**
 * NewBroadcastModal — pick a template, fill its values, choose who gets it, see how many that is, then send.
 * Sending to many people cannot be undone, so the first press of "Send" asks once more with the exact number.
 */

import { useEffect, useMemo, useState } from "react";
import { Button, Input, Modal, SegmentedControl, SelectMenu, Textarea, toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listLeadStatuses, type LeadStatusOption } from "@/features/leads/api/leads";
import { fillSamples, listTemplates, variableIndices, type WhatsAppTemplate } from "@/features/whatsapp/api/templates";
import PeoplePicker, { type Person } from "./PeoplePicker";
import { parseNumbers } from "./numbers";
import { createBroadcast, previewAudience, type AudienceKind, type AudiencePreview, type Broadcast } from "./api";

const AUDIENCES: { value: AudienceKind; label: string; description: string }[] = [
  { value: "all_leads", label: "All leads", description: "Every lead that has a phone number" },
  { value: "leads_by_status", label: "Leads with a status", description: "For example only New or Contacted" },
  { value: "all_contacts", label: "All contacts", description: "Every contact that has a phone number" },
  { value: "selected", label: "Choose people", description: "Pick leads or contacts one by one (good for a test)" },
  { value: "numbers", label: "List of numbers", description: "Upload a CSV file or paste phone numbers" },
];

/** The value a datetime-local box wants for "now + 10 minutes", in the person's own time zone. */
function soonLocal(): string {
  const d = new Date(Date.now() + 10 * 60_000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** "1 person", "5 people": plain words for a count. */
function peopleText(n: number | null): string {
  return `${n} ${n === 1 ? "person" : "people"}`;
}

export default function NewBroadcastModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (b: Broadcast) => void }) {
  const { token } = useAuth();
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [statuses, setStatuses] = useState<LeadStatusOption[]>([]);
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [audience, setAudience] = useState<AudienceKind>("all_leads");
  const [status, setStatus] = useState("");
  const [chosen, setChosen] = useState<Person[]>([]);
  const [numbersText, setNumbersText] = useState("");
  const [fileName, setFileName] = useState("");
  const [timing, setTiming] = useState<"now" | "later">("now");
  const [startAt, setStartAt] = useState("");
  /** The earliest start the box accepts, fixed when "Send later" is chosen (a render must not read the clock). */
  const [earliest, setEarliest] = useState("");
  const [preview, setPreview] = useState<AudiencePreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    listTemplates(token, { status: "APPROVED" }).then((r) => { if (!cancelled) setTemplates(r.items); }).catch(() => { if (!cancelled) setTemplates([]); });
    listLeadStatuses(token).then((r) => { if (!cancelled) setStatuses(r); }).catch(() => { if (!cancelled) setStatuses([]); });
    return () => { cancelled = true; };
  }, [open, token]);

  const template = templates.find((t) => String(t.id) === templateId) ?? null;
  const vars = useMemo(() => (template ? variableIndices(template.body_text) : []), [template]);
  const needsStatus = audience === "leads_by_status";
  const picking = audience === "selected";
  const listing = audience === "numbers";
  const parsed = useMemo(() => parseNumbers(numbersText), [numbersText]);
  const startDate = timing === "later" && startAt ? new Date(startAt) : null;
  const timeOk = timing === "now" || (startDate !== null && !Number.isNaN(startDate.getTime()) && startAt >= earliest);

  // How many people this reaches. Waits a moment so a fast change of choice asks the server once.
  useEffect(() => {
    if (!open || !token || picking || listing || (needsStatus && !status)) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      previewAudience(token, audience as Exclude<AudienceKind, "selected" | "numbers">, status)
        .then((p) => { if (!cancelled) { setPreview(p); setPreviewError(""); } })
        .catch((caught) => { if (!cancelled) { setPreview(null); setPreviewError(caught instanceof ApiError ? caught.message : "Could not count the people."); } });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [open, token, audience, status, needsStatus, picking, listing]);

  function reset() {
    setName(""); setTemplateId(""); setValues({}); setAudience("all_leads"); setStatus(""); setChosen([]); setNumbersText(""); setFileName(""); setTiming("now"); setStartAt(""); setEarliest("");
    setPreview(null); setConfirming(false); setError(""); setPreviewError("");
  }
  function close() { reset(); onClose(); }

  const filled = vars.every((n) => (values[String(n)] ?? "").trim());
  const count = picking ? chosen.length : listing ? parsed.rows.length : needsStatus && !status ? null : preview?.count ?? null;
  const ready = name.trim() && template && filled && (!needsStatus || status) && (count ?? 0) > 0 && timeOk;

  async function send() {
    if (!token || !template) return;
    setBusy(true); setError("");
    try {
      const made = await createBroadcast(token, {
        name: name.trim(), template_id: template.id, values, audience, status: needsStatus ? status : null,
        lead_ids: chosen.filter((p) => p.kind === "lead").map((p) => p.id),
        contact_ids: chosen.filter((p) => p.kind === "contact").map((p) => p.id),
        numbers: listing ? parsed.rows : undefined,
        scheduled_at: timing === "later" && startDate ? startDate.toISOString() : null,
      });
      reset();
      toast.success(timing === "later" ? "Broadcast scheduled." : "Broadcast started.");
      onCreated(made);
    } catch (caught) {
      setConfirming(false);
      setError(caught instanceof ApiError ? caught.message : "Could not start the broadcast. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 2_000_000) { setError("That file is too big. Use a file under 2 MB."); return; }
    setError("");
    setFileName(file.name);
    setNumbersText(await file.text());
  }

  const when = startDate && !Number.isNaN(startDate.getTime()) ? startDate.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  const skipped = preview ? preview.skipped.no_number + preview.skipped.duplicate + preview.skipped.opted_out : 0;

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      size="lg"
      title="New broadcast"
      description="Send one approved template to many people. Each gets their own message."
      footer={confirming ? (
        <>
          <Button onClick={() => setConfirming(false)} disabled={busy}>Back</Button>
          <Button variant="primary" loading={busy} onClick={() => void send()}>{timing === "later" ? `Yes, schedule for ${peopleText(count)}` : `Yes, send to ${peopleText(count)} now`}</Button>
        </>
      ) : (
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" disabled={!ready} onClick={() => setConfirming(true)}>{timing === "later" ? "Schedule" : "Send"}{count ? ` to ${peopleText(count)}` : ""}</Button>
        </>
      )}
    >
      {confirming ? (
        <div role="alert" className="rounded-xl border border-warning-600/25 bg-warning-50 p-4 text-sm text-navy-800">
          <p className="font-semibold">{timing === "later" ? `Send “${name.trim()}” to ${peopleText(count)} on ${when}?` : `Send “${name.trim()}” to ${peopleText(count)} now?`}</p>
          <p className="mt-1">{timing === "later"
            ? "The people are fixed now. You can cancel it before the time comes. After it starts, messages already sent cannot be taken back."
            : "WhatsApp messages cannot be taken back after they are sent. You can pause while it is sending, but messages already sent stay sent."}</p>
        </div>
      ) : (
        <div className="space-y-5">
          <Input label="Broadcast name" hint="Only you see this. For example: Diwali offer" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} required />

          <SelectMenu
            label="Template"
            placeholder={templates.length === 0 ? "No approved templates yet" : "Choose a template"}
            value={templateId}
            onValueChange={(v) => { setTemplateId(v); setValues({}); }}
            disabled={templates.length === 0}
            options={templates.map((t) => ({ value: String(t.id), label: t.name, description: `${t.category} · ${t.language}` }))}
            hint={templates.length === 0 ? "Only templates approved by Meta can be sent. Check Settings → WhatsApp Templates." : undefined}
          />

          {template && (
            <>
              {vars.map((n) => (
                <Input key={n} label={`Value for {{${n}}}`} value={values[String(n)] ?? ""} required
                  hint={n === vars[0] ? "Type text, or use {first_name}, {name} or {phone} to fill in each person's own details." : undefined}
                  onChange={(e) => setValues((cur) => ({ ...cur, [String(n)]: e.target.value }))} />
              ))}
              <div className="rounded-xl bg-[#D9FDD3] p-3.5">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#54656F]">Preview</p>
                <p className="whitespace-pre-wrap text-sm text-[#111B21]">{fillSamples(template.body_text, vars.map((n) => (values[String(n)] ?? "").replace("{first_name}", "Asha").replace("{name}", "Asha K").replace("{phone}", "919876500001")))}</p>
                {template.footer_text && <p className="mt-2 text-xs text-[#667781]">{template.footer_text}</p>}
              </div>
            </>
          )}

          <SelectMenu label="Who should get it" value={audience} onValueChange={(v) => { setAudience(v as AudienceKind); setPreview(null); }} options={AUDIENCES} />
          {needsStatus && (
            <SelectMenu label="Lead status" placeholder="Choose a status" value={status} onValueChange={(v) => { setStatus(v); setPreview(null); }}
              options={statuses.map((s) => ({ value: s.value, label: s.label }))} />
          )}

          {picking && <PeoplePicker chosen={chosen} onChange={setChosen} />}

          {listing && (
            <div className="space-y-2">
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-navy-300 bg-white px-3.5 py-2.5 text-sm text-navy-700 hover:bg-navy-50">
                <span className="min-w-0 truncate">{fileName || "Choose a CSV or text file (one person per line)"}</span>
                <span className="shrink-0 font-semibold text-brand-700">Browse</span>
                <input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              <Textarea label="Or paste numbers" rows={4} value={numbersText} onChange={(e) => { setNumbersText(e.target.value); setFileName(""); }}
                placeholder={"Asha, 98765 43210\n+91 91234 56789"} hint="A name is optional. Numbers with 10 digits or more are used; each number is used once." />
              {numbersText.trim() && (
                <p className="text-xs text-navy-500">
                  {parsed.rows.length} usable {parsed.rows.length === 1 ? "number" : "numbers"}
                  {parsed.skipped > 0 && `, ${parsed.skipped} without a valid number`}{parsed.duplicates > 0 && `, ${parsed.duplicates} repeated`}.
                </p>
              )}
            </div>
          )}

          <div aria-live="polite" className="rounded-xl border border-navy-200 bg-navy-50 p-3.5 text-sm">
            {picking ? <span className="font-semibold text-navy-900">{chosen.length === 0 ? "Choose at least one person." : `This reaches ${chosen.length} ${chosen.length === 1 ? "person" : "people"}.`}</span>
              : listing ? <span className="font-semibold text-navy-900">{parsed.rows.length === 0 ? "Add at least one phone number." : `This reaches ${parsed.rows.length} ${parsed.rows.length === 1 ? "person" : "people"}.`}</span> : previewError ? <span className="text-danger-600">{previewError}</span>
              : count === null ? <span className="text-navy-500">{needsStatus && !status ? "Choose a status to see how many people." : "Counting people…"}</span>
              : count === 0 ? <span className="font-medium text-danger-600">Nobody to send to. Check that they have phone numbers.</span>
              : <>
                  <span className="font-semibold text-navy-900">This reaches {count} {count === 1 ? "person" : "people"}</span>
                  {preview && preview.sample.length > 0 && <span className="text-navy-500"> — {preview.sample.join(", ")}{count > preview.sample.length ? " and more" : ""}</span>}
                  {skipped > 0 && preview && (
                    <p className="mt-1 text-xs text-navy-500">
                      Left out: {[preview.skipped.no_number && `${preview.skipped.no_number} without a valid number`, preview.skipped.duplicate && `${preview.skipped.duplicate} with the same number`, preview.skipped.opted_out && `${preview.skipped.opted_out} who asked to stop`].filter(Boolean).join(", ")}.
                    </p>
                  )}
                </>}
          </div>
          <div className="space-y-2">
            <SegmentedControl label="When to send" value={timing} onValueChange={(v) => { setTiming(v as "now" | "later"); if (v === "later" && !startAt) { const t = soonLocal(); setStartAt(t); setEarliest(t); } }}
              options={[{ value: "now", label: "Send now" }, { value: "later", label: "Send later" }]} />
            {timing === "later" && (
              <Input type="datetime-local" label="Start at" value={startAt} min={earliest} onChange={(e) => setStartAt(e.target.value)}
                error={startAt && !timeOk ? "Choose a time in the future." : undefined} hint="It starts by itself at this time, as long as the server is running." />
            )}
          </div>
          {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
