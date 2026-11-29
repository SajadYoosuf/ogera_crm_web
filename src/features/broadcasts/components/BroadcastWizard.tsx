"use client";
/**
 * 3-step wizard for creating a WhatsApp broadcast.
 *
 * Step 1 — Template: pick an APPROVED template, preview body.
 * Step 2 — Audience: all_leads or all_contacts; fill body variable params.
 * Step 3 — Confirm: name the broadcast and send.
 *
 * MIT attribution: broadcast concept ported from wacrm (© 2026 Arnas Donauskas).
 */
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AUDIENCE_LABELS, type AudienceType, type BroadcastCreateInput, createBroadcast } from "../api/broadcasts";
import { type WhatsAppTemplate, listTemplates } from "@/features/whatsapp/api/templates";
import { type Tag, listTags } from "@/features/tags/api/tags";

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

type Step = 1 | 2 | 3;

function extractBodyVars(template: WhatsAppTemplate | null): string[] {
  if (!template?.body_text) return [];
  const matches = template.body_text.matchAll(/\{\{(\d+)\}\}/g);
  const nums = new Set<number>();
  for (const m of matches) nums.add(parseInt(m[1], 10));
  return [...nums].sort((a, b) => a - b).map(String);
}

export default function BroadcastWizard({ onClose, onCreated }: Props) {
  const { token } = useAuth();
  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<WhatsAppTemplate | null>(null);

  // Step 2
  const [audienceType, setAudienceType] = useState<AudienceType>("all_leads");
  const [params, setParams] = useState<Record<string, string>>({});
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [selectedTagId, setSelectedTagId] = useState<number | null>(null);

  // Step 3
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    setTemplatesLoading(true);
    listTemplates(token, { status: "APPROVED" })
      .then((res) => setTemplates(res.items))
      .catch(() => setTemplates([]))
      .finally(() => setTemplatesLoading(false));
    listTags(token)
      .then((res) => setAllTags(res.items))
      .catch(() => setAllTags([]));
  }, [token]);

  const bodyVars = extractBodyVars(selectedTemplate);

  const handleSend = useCallback(async () => {
    if (!token || !selectedTemplate) return;
    setError("");
    setSending(true);
    try {
      const input: BroadcastCreateInput = {
        name: name.trim() || `Broadcast — ${selectedTemplate.name}`,
        template_id: selectedTemplate.id,
        params: Object.keys(params).length > 0 ? params : null,
        audience_type: audienceType,
        tag_id: audienceType === "by_tag" ? selectedTagId : null,
      };
      await createBroadcast(token, input);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create broadcast.");
    } finally {
      setSending(false);
    }
  }, [token, selectedTemplate, name, params, audienceType, selectedTagId, onCreated]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">New Broadcast</h2>
            <p className="text-xs text-gray-500 mt-0.5">Step {step} of 3</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>

        {/* Step indicators */}
        <div className="flex gap-1.5 px-6 pt-3">
          {([1, 2, 3] as Step[]).map((s) => (
            <div
              key={s}
              className={`h-1 flex-1 rounded-full transition-colors ${s <= step ? "bg-[#0e4d3a]" : "bg-gray-200"}`}
            />
          ))}
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* ── STEP 1: Template ─────────────────────────────────── */}
          {step === 1 && (
            <>
              <p className="text-sm font-medium text-gray-700">Choose an approved template</p>
              {templatesLoading ? (
                <p className="text-sm text-gray-500">Loading templates…</p>
              ) : templates.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No APPROVED templates found. Create and get a template approved in Settings → WhatsApp → Templates first.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => setSelectedTemplate(tpl)}
                      className={`w-full text-left rounded-lg border p-3 transition-colors ${
                        selectedTemplate?.id === tpl.id
                          ? "border-[#0e4d3a] bg-[#f0f7f4]"
                          : "border-gray-200 hover:border-[#0e4d3a]/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-sm text-gray-900">{tpl.name}</span>
                        <span className="text-xs text-gray-400 shrink-0">{tpl.language}</span>
                      </div>
                      {tpl.body_text && (
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{tpl.body_text}</p>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── STEP 2: Audience + Params ─────────────────────────── */}
          {step === 2 && (
            <>
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Select audience</p>
                {(["all_leads", "all_contacts", "by_tag"] as AudienceType[]).map((type) => (
                  <label key={type} className="flex items-center gap-3 p-3 rounded-lg border mb-2 cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="audience"
                      value={type}
                      checked={audienceType === type}
                      onChange={() => { setAudienceType(type); setSelectedTagId(null); }}
                      className="accent-[#0e4d3a]"
                    />
                    <span className="text-sm text-gray-800">{AUDIENCE_LABELS[type]}</span>
                  </label>
                ))}
                {audienceType === "by_tag" && (
                  <div className="mt-1 mb-2">
                    <p className="text-xs text-gray-500 mb-1.5">Select a tag</p>
                    {allTags.length === 0 ? (
                      <p className="text-sm text-gray-400">No tags available. Create tags in Settings → Tags first.</p>
                    ) : (
                      <select
                        value={selectedTagId ?? ""}
                        onChange={(e) => setSelectedTagId(e.target.value ? Number(e.target.value) : null)}
                        className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4d3a]/30"
                      >
                        <option value="">— choose a tag —</option>
                        {allTags.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>

              {bodyVars.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">
                    Template variables
                    <span className="font-normal text-gray-400 ml-1">(same value for all recipients)</span>
                  </p>
                  {bodyVars.map((varNum) => (
                    <div key={varNum} className="mb-2">
                      <label className="block text-xs text-gray-500 mb-1">{`{{${varNum}}}`}</label>
                      <input
                        type="text"
                        value={params[varNum] ?? ""}
                        onChange={(e) => setParams((p) => ({ ...p, [varNum]: e.target.value }))}
                        placeholder={`Value for {{${varNum}}}`}
                        className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4d3a]/30"
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── STEP 3: Confirm ───────────────────────────────────── */}
          {step === 3 && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Broadcast name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`Broadcast — ${selectedTemplate?.name ?? "template"}`}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4d3a]/30"
                />
              </div>

              <div className="rounded-lg bg-gray-50 border p-4 text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-500">Template</span>
                  <span className="font-medium text-gray-900">{selectedTemplate?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Language</span>
                  <span className="font-medium text-gray-900">{selectedTemplate?.language}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Audience</span>
                  <span className="font-medium text-gray-900">
                    {audienceType === "by_tag"
                      ? `Tag: ${allTags.find((t) => t.id === selectedTagId)?.name ?? "—"}`
                      : AUDIENCE_LABELS[audienceType]}
                  </span>
                </div>
                {bodyVars.length > 0 && (
                  <div>
                    <span className="text-gray-500">Variables</span>
                    <div className="mt-1 space-y-0.5">
                      {bodyVars.map((v) => (
                        <div key={v} className="flex gap-2 text-xs text-gray-700">
                          <span className="text-gray-400">{`{{${v}}}`}</span>
                          <span>{params[v] || <em className="text-gray-400">empty</em>}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                This will send a WhatsApp template message to every person in the audience. Each message
                is charged by Meta. Only APPROVED templates can be sent.
              </p>

              {error && <p className="text-sm text-red-600">{error}</p>}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 flex justify-between gap-3">
          {step > 1 ? (
            <button
              onClick={() => setStep((s) => (s - 1) as Step)}
              disabled={sending}
              className="px-4 py-2 rounded-lg border text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Back
            </button>
          ) : (
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border text-sm text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          )}

          {step < 3 ? (
            <button
              onClick={() => setStep((s) => (s + 1) as Step)}
              disabled={(step === 1 && !selectedTemplate) || (step === 2 && audienceType === "by_tag" && !selectedTagId)}
              className="px-4 py-2 rounded-lg bg-[#0e4d3a] text-white text-sm font-medium hover:bg-[#0d4234] disabled:opacity-40"
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={sending}
              className="px-4 py-2 rounded-lg bg-[#0e4d3a] text-white text-sm font-medium hover:bg-[#0d4234] disabled:opacity-40"
            >
              {sending ? "Sending…" : "Send Broadcast"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
