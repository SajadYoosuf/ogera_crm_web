"use client";

/**
 * WhatsAppLanguagesTab — Settings → Languages.
 *
 * The languages a WhatsApp template can be written in. Each template picks one of these, and
 * the value saved is Meta's language code (en_US, ml). Admin and manager can add a language from
 * the dropdown and turn one on or off. A language that is off stays on existing templates.
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { createLanguage, listAllEnums, updateEnum, type EnumValue } from "@/lib/api/settings";
import { ErrorBlock, Panel, Spinner, Toast, accentButton, errorText, secondaryButton } from "./ui";

/** Meta template language codes offered in the dropdown. The server accepts any code in the same format. */
const LANGUAGE_OPTIONS = [
  { code: "en_US", label: "English (US)" },
  { code: "en_GB", label: "English (UK)" },
  { code: "en", label: "English" },
  { code: "ml", label: "Malayalam" },
  { code: "hi", label: "Hindi" },
  { code: "ta", label: "Tamil" },
  { code: "kn", label: "Kannada" },
  { code: "ar", label: "Arabic" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "es", label: "Spanish" },
  { code: "pt_BR", label: "Portuguese (Brazil)" },
];

const inputClass = "h-10 min-w-0 rounded-[8px] border border-[#E1E1E6] bg-white px-3 text-sm outline-none focus:border-[#0E4D3A]";

export default function WhatsAppLanguagesTab() {
  const { token, user } = useAuth();
  const canEdit = isLeadHead(user);

  const [items, setItems] = useState<EnumValue[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [code, setCode] = useState(LANGUAGE_OPTIONS[0].code);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError("Sign in again to view languages."); return; }
    setLoadError("");
    try {
      const all = await listAllEnums(token);
      setItems(all.whatsapp_language ?? []);
    } catch (caught) {
      setLoadError(errorText(caught, "Languages could not be loaded."));
    }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function run(action: (t: string) => Promise<unknown>, done: string) {
    if (!token) { setNotice({ text: "Sign in again before saving.", tone: "error" }); return; }
    setBusy(true); setNotice(null);
    try {
      await action(token);
      setNotice({ text: done, tone: "ok" });
      await load();
    } catch (caught) {
      setNotice({ text: errorText(caught, "Could not save. Please try again."), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <ErrorBlock message={loadError} onRetry={() => void load()} />;
  if (!items) return <Spinner />;

  const chosen = LANGUAGE_OPTIONS.find((option) => option.code === code) ?? LANGUAGE_OPTIONS[0];

  return (
    <div className="space-y-4">
      <Toast message={notice?.text ?? ""} tone={notice?.tone} />
      <Panel
        title="WhatsApp template languages"
        subtitle="Templates are approved in one language. Pick the languages your business writes templates in."
      >
        {canEdit && (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void run((t) => createLanguage(t, chosen.code, chosen.label), `${chosen.label} added.`);
            }}
          >
            <select
              value={code}
              onChange={(event) => setCode(event.target.value)}
              aria-label="Language"
              className={`${inputClass} flex-1`}
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label} ({option.code})
                </option>
              ))}
            </select>
            <button type="submit" disabled={busy} className={accentButton}>Add language</button>
          </form>
        )}

        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E1E1E6] p-6 text-center text-sm text-[#8A8F9C]">
            No languages yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#EFEFF2] rounded-xl border border-[#EFEFF2]">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-semibold ${item.is_active ? "text-[#1A1C21]" : "text-[#9AA0AC] line-through"}`}>
                    {item.label}
                  </p>
                  <p className="text-[11.5px] text-[#9AA0AC]">
                    {item.value} · {item.is_active ? "On" : "Off"}
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(
                      (t) => updateEnum(t, "whatsapp_language", item.id, { is_active: !item.is_active }),
                      item.is_active ? "Turned off." : "Turned on.",
                    )}
                    className={secondaryButton}
                  >
                    {item.is_active ? "Turn off" : "Turn on"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
