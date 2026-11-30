"use client";

/**
 * CatalogListTab — one reusable Settings panel for a short admin-managed list:
 * add, rename, turn on or off, and delete. Used by Branches, Lead sources and Districts.
 *
 * The caller passes the API calls. The server enforces the rules (for example a branch
 * still used by a contact cannot be deleted; the API message is shown as-is).
 * Locked items (the app depends on them) can be renamed but not turned off or deleted.
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { ErrorBlock, Icon, Panel, Spinner, Toast, accentButton, errorText, iconButton, icons, secondaryButton } from "./ui";

export type CatalogItem = {
  id: number;
  label: string;
  /** Small grey text under the label, e.g. the branch code. */
  hint?: string | null;
  is_active: boolean;
  locked: boolean;
  /** Records that use the item, when the API reports it. */
  usage?: number | null;
};

type Props = {
  title: string;
  subtitle: string;
  /** Singular noun for button and message text, e.g. "branch". */
  noun: string;
  maxLength: number;
  load: (token: string) => Promise<CatalogItem[]>;
  create: (token: string, name: string) => Promise<unknown>;
  rename: (token: string, id: number, name: string) => Promise<unknown>;
  setActive: (token: string, id: number, active: boolean) => Promise<unknown>;
  /** Optional. Leave out when the API has no hard delete (lead sources only turn off). */
  remove?: (token: string, id: number) => Promise<unknown>;
};

export default function CatalogListTab(props: Props) {
  const { title, subtitle, noun, maxLength, load: loadItems, create, rename, setActive, remove } = props;
  const { token, user } = useAuth();
  const canEdit = isLeadHead(user);
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError(`Sign in again to view ${noun}s.`); return; }
    setLoadError("");
    try { setItems(await loadItems(token)); }
    catch (caught) { setLoadError(errorText(caught, `${title} could not be loaded.`)); }
  }, [token, noun, title, loadItems]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function run(action: (t: string) => Promise<unknown>, done: string) {
    if (!token) { setNotice({ text: "Sign in again before saving.", tone: "error" }); return false; }
    setBusy(true); setNotice(null);
    try {
      await action(token);
      setNotice({ text: done, tone: "ok" });
      await load();
      return true;
    } catch (caught) {
      setNotice({ text: errorText(caught, "Could not save. Please try again."), tone: "error" });
      return false;
    } finally { setBusy(false); }
  }

  async function addItem() {
    const clean = name.trim().replace(/\s+/g, " ");
    if (clean.length < 2) { setNotice({ text: `Enter a ${noun} name of at least 2 characters.`, tone: "error" }); return; }
    if (clean.length > maxLength) { setNotice({ text: `${title} names are at most ${maxLength} characters.`, tone: "error" }); return; }
    if (await run((t) => create(t, clean), `${clean} added.`)) setName("");
  }

  async function saveRename(id: number) {
    const clean = editName.trim().replace(/\s+/g, " ");
    if (clean.length < 2 || clean.length > maxLength) {
      setNotice({ text: `Enter a name between 2 and ${maxLength} characters.`, tone: "error" });
      return;
    }
    if (await run((t) => rename(t, id, clean), "Name saved.")) setEditingId(null);
  }

  if (loadError) return <ErrorBlock message={loadError} onRetry={() => void load()} />;
  if (!items) return <Spinner />;

  return (
    <div className="space-y-4">
      <Toast message={notice?.text ?? ""} tone={notice?.tone} />
      <Panel title={title} subtitle={subtitle}>
        {canEdit && (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => { event.preventDefault(); void addItem(); }}
          >
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={`New ${noun} name`}
              maxLength={maxLength + 20}
              aria-label={`New ${noun} name`}
              className="h-10 min-w-0 flex-1 rounded-[8px] border border-[#E1E1E6] px-3 text-sm outline-none focus:border-[#0E4D3A]"
            />
            <button type="submit" disabled={busy || !name.trim()} className={accentButton}>
              <Icon>{icons.plus}</Icon> Add {noun}
            </button>
          </form>
        )}

        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E1E1E6] p-6 text-center text-sm text-[#8A8F9C]">
            No {noun}s yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#EFEFF2] rounded-xl border border-[#EFEFF2]">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  {editingId === item.id ? (
                    <form
                      className="flex gap-2"
                      onSubmit={(event) => { event.preventDefault(); void saveRename(item.id); }}
                    >
                      <input
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        maxLength={maxLength + 20}
                        aria-label={`Rename ${item.label}`}
                        className="h-9 min-w-0 flex-1 rounded-[8px] border border-[#E1E1E6] px-2.5 text-sm outline-none focus:border-[#0E4D3A]"
                      />
                      <button type="submit" disabled={busy} className={accentButton}>Save</button>
                      <button type="button" onClick={() => setEditingId(null)} className={secondaryButton}>Cancel</button>
                    </form>
                  ) : (
                    <>
                      <p className={`truncate text-sm font-semibold ${item.is_active ? "text-[#1A1C21]" : "text-[#9AA0AC] line-through"}`}>
                        {item.label}
                        {item.locked && <span className="ml-2 align-middle text-[11px] font-medium text-[#8A8F9C]">· used by the app</span>}
                      </p>
                      <p className="text-[11.5px] text-[#9AA0AC]">
                        {item.hint ? `${item.hint} · ` : ""}
                        {item.usage != null ? `${item.usage} in use · ` : ""}
                        {item.is_active ? "On" : "Off"}
                      </p>
                    </>
                  )}
                </div>

                {canEdit && editingId !== item.id && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => { setEditingId(item.id); setEditName(item.label); }}
                      className="rounded-lg border border-[#DEE1E5] px-2.5 py-1 text-[11.5px] font-medium text-[#4B5060] hover:bg-[#F7F7F9]"
                    >
                      Rename
                    </button>
                    {!item.locked && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void run((t) => setActive(t, item.id, !item.is_active), item.is_active ? "Turned off." : "Turned on.")}
                          className="rounded-lg border border-[#DEE1E5] px-2.5 py-1 text-[11.5px] font-medium text-[#4B5060] hover:bg-[#F7F7F9]"
                        >
                          {item.is_active ? "Turn off" : "Turn on"}
                        </button>
                        {remove && (
                        <button
                          type="button"
                          disabled={busy || item.is_active}
                          title={item.is_active ? "Turn it off before deleting" : `Delete this ${noun}`}
                          aria-label={`Delete ${item.label}`}
                          onClick={() => {
                            if (window.confirm(`Delete ${item.label}? This cannot be undone.`)) {
                              void run((t) => remove(t, item.id), `${item.label} deleted.`);
                            }
                          }}
                          className={iconButton}
                        >
                          <Icon>{icons.trash}</Icon>
                        </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
