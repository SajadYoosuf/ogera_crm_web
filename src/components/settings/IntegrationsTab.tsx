"use client";

/**
 * IntegrationsTab (admin) — API keys for the inbound lead channels.
 *
 * - List, create and revoke keys (GET/POST/DELETE /api-keys).
 * - A new key's raw value is shown ONCE; only its SHA-256 hash is stored.
 * - Ready-to-paste snippets: a website form (fetch) and a Google Sheet Apps Script,
 *   both posting to /leads/inbound/{website|sheet}/{tenant_slug} with X-Api-Key.
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { API_BASE_URL } from "@/lib/api/auth";
import { createApiKey, listApiKeys, revealApiKey, revokeApiKey, type TenantApiKey } from "@/features/leads/api/leads";
import { Copy } from "lucide-react";
import { Button, ErrorState, Input, SegmentedControl, Skeleton, StatusPill } from "@/components/ui";
import { RecordPanel } from "@/components/ui/Record";
import { Toast, errorText } from "./ui";

/** The tenant slug is the `tenant` claim of the signed-in JWT (e.g. "ventino"). */
export function tenantSlugFromToken(token: string | null): string {
  if (!token) return "";
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const slug = (JSON.parse(json) as { tenant?: unknown }).tenant;
    return typeof slug === "string" ? slug : "";
  } catch {
    return "";
  }
}

export function websiteSnippet(base: string, slug: string, key: string): string {
  return `<script>
// Ogera CRM — send your enquiry form to the Leads inbox
async function sendLeadToOgera(form) {
  await fetch("${base}/leads/inbound/website/${slug}", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Api-Key": "${key}" },
    body: JSON.stringify({
      first_name: form.name.value,
      phone: form.phone.value,
      address: form.address ? form.address.value : undefined,
      notes: form.notes ? form.notes.value : undefined,
    }),
  });
}
</script>`;
}

export function appsScriptSnippet(base: string, slug: string, key: string): string {
  return `// Google Sheet → Ogera CRM (Extensions → Apps Script). Add an "On form submit" or time trigger.
// Columns: A = first name, B = phone, C = email, D = ad name, E = form name, F = sent flag.
function sendNewRowsToOgera() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var last = sheet.getLastRow();
  for (var row = 2; row <= last; row++) {
    if (sheet.getRange(row, 6).getValue() === "sent") continue;
    var payload = {
      first_name: sheet.getRange(row, 1).getValue(),
      phone: String(sheet.getRange(row, 2).getValue()),
      address: sheet.getRange(row, 3).getValue(),
      ad_name: sheet.getRange(row, 4).getValue(),
      form_name: sheet.getRange(row, 5).getValue(),
    };
    var res = UrlFetchApp.fetch("${base}/leads/inbound/sheet/${slug}", {
      method: "post",
      contentType: "application/json",
      headers: { "X-Api-Key": "${key}" },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() < 300 || res.getResponseCode() === 409) sheet.getRange(row, 6).setValue("sent");
  }
}`;
}

export default function IntegrationsTab() {
  const { token } = useAuth();
  const slug = tenantSlugFromToken(token);
  const [keys, setKeys] = useState<TenantApiKey[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [channel, setChannel] = useState("website");
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError("Sign in again to view integrations."); return; }
    setLoadError("");
    try { setKeys(await listApiKeys(token)); }
    catch (caught) { setLoadError(errorText(caught, "API keys could not be loaded.")); }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function create() {
    if (!token || !label.trim()) return;
    setBusy(true); setNotice(null);
    try {
      const created = await createApiKey(token, label.trim());
      setNewKey(created.raw_key);
      setLabel("");
      await load();
    } catch (caught) { setNotice({ text: errorText(caught, "The key could not be created."), tone: "error" }); }
    finally { setBusy(false); }
  }

  async function revoke(id: number) {
    if (!token) return;
    setBusy(true); setNotice(null);
    try {
      await revokeApiKey(token, id);
      setConfirmId(null);
      setNotice({ text: "Key revoked. Scripts using it will stop working.", tone: "ok" });
      await load();
    } catch (caught) { setNotice({ text: errorText(caught, "The key could not be revoked."), tone: "error" }); }
    finally { setBusy(false); }
  }

  /** Fetches a stored key from the server and copies its raw value. */
  async function copyStoredKey(id: number) {
    if (!token) return;
    setBusy(true); setNotice(null);
    try {
      const { raw_key } = await revealApiKey(token, id);
      await navigator.clipboard.writeText(raw_key);
      setNotice({ text: "API key copied to clipboard.", tone: "ok" });
    } catch (caught) {
      setNotice({ text: errorText(caught, "The key could not be copied."), tone: "error" });
    } finally { setBusy(false); }
  }

  function copy(text: string) {
    void navigator.clipboard?.writeText(text).then(
      () => setNotice({ text: "Copied to clipboard.", tone: "ok" }),
      () => setNotice({ text: "Copy failed — select the text and copy it by hand.", tone: "error" }),
    );
  }

  if (loadError) return <ErrorState description={loadError} onRetry={() => void load()} />;
  if (!keys) return <Skeleton className="h-96 w-full" />;

  const shownKey = newKey ?? "YOUR_API_KEY";
  const active = keys.filter((k) => k.is_active);
  const website = channel === "website";
  const snippet = (website ? websiteSnippet : appsScriptSnippet)(API_BASE_URL, slug, shownKey);
  const copyIcon = <Copy className="size-4" aria-hidden="true" />;

  return (
    <div className="space-y-4">
      {notice && <Toast message={notice.text} tone={notice.tone} />}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <RecordPanel title="API keys">
          <p className="mb-3 text-[13px] text-navy-500">Website forms and Google Sheets use a key to send leads into Ogera CRM.</p>
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <Input aria-label="Key label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="Label, e.g. Website form" wrapperClassName="min-w-0 flex-1" />
            <Button type="submit" variant="primary" disabled={busy || !label.trim()}>Generate key</Button>
          </form>

          {newKey && (
            <div role="status" className="mt-3 space-y-2 rounded-control border border-warning-200 bg-warning-50 p-4">
              <p className="text-sm font-semibold text-navy-900">Copy this key now. It will not be shown again.</p>
              <code data-testid="new-api-key" className="block break-all rounded-lg bg-white px-3 py-2 text-xs text-navy-900">{newKey}</code>
              <div className="flex gap-2">
                <Button size="sm" variant="primary" leadingIcon={copyIcon} onClick={() => copy(newKey)}>Copy key</Button>
                <Button size="sm" onClick={() => setNewKey(null)}>I&apos;ve saved it</Button>
              </div>
            </div>
          )}

          {keys.length === 0 ? (
            <p className="mt-4 text-center text-sm text-navy-500">No API keys yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-navy-100 border-t border-navy-100">
              {keys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy-900">{k.label}</p>
                    <p className="text-[13px] text-navy-500">
                      Created {new Date(k.created_at).toLocaleDateString("en-IN")}
                      {k.is_active && !k.can_reveal && ". Made before copying existed, so generate a new one to copy it."}
                    </p>
                  </div>
                  {!k.is_active ? <StatusPill tone="neutral">Revoked</StatusPill> : confirmId === k.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] text-danger-700">Scripts using it will stop.</span>
                      <Button size="sm" variant="danger" disabled={busy} onClick={() => void revoke(k.id)}>Revoke</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      {k.can_reveal && <Button size="sm" disabled={busy} leadingIcon={copyIcon} onClick={() => void copyStoredKey(k.id)}>Copy key</Button>}
                      <Button size="sm" variant="ghost" onClick={() => setConfirmId(k.id)}>Revoke</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </RecordPanel>

        <RecordPanel title="Connect a lead source">
          <SegmentedControl label="Lead source" value={channel} onValueChange={(v) => v && setChannel(v)} options={[{ value: "website", label: "Website form" }, { value: "sheet", label: "Google Sheet" }]} />
          <p className="my-3 break-all text-[13px] text-navy-500">
            {website ? "Add this script to your enquiry form." : "For Meta Ads leads exported to a sheet. Paste this under Extensions, Apps Script."} It posts to /leads/inbound/{channel}/{slug || "<tenant>"}.
          </p>
          {active.length === 0 && !newKey && <p className="mb-2 text-[13px] text-warning-600">Generate a key first, then paste it where the code says YOUR_API_KEY.</p>}
          <pre className="max-h-80 overflow-auto rounded-control bg-navy-900 p-4 text-xs leading-relaxed text-navy-200">{snippet}</pre>
          <Button className="mt-3" leadingIcon={copyIcon} onClick={() => copy(snippet)}>{website ? "Copy snippet" : "Copy script"}</Button>
        </RecordPanel>
      </div>
    </div>
  );
}
