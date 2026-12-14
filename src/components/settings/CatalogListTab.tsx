"use client";

/**
 * CatalogListTab — one reusable Settings list: add, rename, turn on or off, and delete.
 * Used by Branches, Lead sources and Districts.
 *
 * The caller passes the API calls. The server enforces the rules (for example a branch
 * still used by a contact cannot be deleted; the API message is shown as-is).
 * Locked items (the app depends on them) can be renamed but not turned off or deleted.
 */

import { Lock, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState, ErrorState, Input, SegmentedControl, Skeleton, Switch, UiIcon, cn, toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import DeleteDialog from "./DeleteDialog";
import { DeleteButton, RenameButton } from "./RowActions";
import { errorText } from "./ui";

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

const tidy = (value: string) => value.trim().replace(/\s+/g, " ");
/** Search only appears once a list is long enough to need it. */
const SEARCH_FROM = 8;

export default function CatalogListTab(props: Props) {
  const { title, subtitle, noun, maxLength, load: loadItems, create, rename, setActive, remove } = props;
  const { token, user } = useAuth();
  const canEdit = isLeadHead(user);
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  const [editing, setEditing] = useState<{ id: number; value: string } | null>(null);
  const [deleting, setDeleting] = useState<CatalogItem | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) { setLoadError(`Sign in again to view ${title.toLowerCase()}.`); return; }
    setLoadError("");
    try { setItems(await loadItems(token)); }
    catch (caught) { setLoadError(errorText(caught, `${title} could not be loaded.`)); }
  }, [token, title, loadItems]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function run(action: (t: string) => Promise<unknown>, done: string) {
    if (!token) { toast.error("Sign in again before saving."); return false; }
    setBusy(true);
    try {
      await action(token);
      toast.success(done);
      await load();
      return true;
    } catch (caught) {
      toast.error(errorText(caught, "Could not save. Please try again."));
      return false;
    } finally { setBusy(false); }
  }

  const invalid = (value: string) => value.length < 2 || value.length > maxLength;
  const badName = () => toast.error(`Enter a ${noun} name between 2 and ${maxLength} characters.`);

  async function addItem() {
    const clean = tidy(name);
    if (invalid(clean)) { badName(); return; }
    if (await run((t) => create(t, clean), `${clean} added.`)) setName("");
  }

  async function saveRename() {
    if (!editing) return;
    const clean = tidy(editing.value);
    if (invalid(clean)) { badName(); return; }
    if (await run((t) => rename(t, editing.id, clean), "Name saved.")) setEditing(null);
  }

  /** Returns why the server refused, so the dialog can say so. */
  async function erase(item: CatalogItem) {
    if (!token || !remove) return "Sign in again before deleting.";
    setBusy(true);
    try {
      await remove(token, item.id);
      toast.success(`${item.label} deleted.`);
      await load();
      return null;
    } catch (caught) {
      return errorText(caught, "Could not delete. Please try again.");
    } finally { setBusy(false); }
  }

  const toggle = (item: CatalogItem, on: boolean) => void run((t) => setActive(t, item.id, on), on ? `${item.label} turned on.` : `${item.label} turned off.`);

  if (loadError) return <ErrorState description={loadError} onRetry={() => void load()} />;
  if (!items) return <Skeleton className="h-64 w-full" />;

  const needle = query.trim().toLowerCase();
  const off = items.filter((i) => !i.is_active).length;
  const rows = items.filter((i) => (view === "all" || i.is_active === (view === "on")) && (!needle || i.label.toLowerCase().includes(needle)));

  return (
    <section aria-label={title} className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
      <p className="sr-only">{subtitle}</p>
      {canEdit && (
        <form className="flex flex-wrap gap-2 border-b border-navy-100 bg-navy-50/50 p-3 sm:p-4" onSubmit={(e) => { e.preventDefault(); void addItem(); }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={`New ${noun} name`} aria-label={`New ${noun} name`} maxLength={maxLength + 20} wrapperClassName="min-w-0 flex-1" />
          <Button type="submit" variant="primary" disabled={busy || !name.trim()} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>Add {noun}</Button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4">
        <SegmentedControl label={`Show ${title.toLowerCase()}`} value={view} onValueChange={(v) => v && setView(v)} options={[
          { value: "all", label: `All ${items.length}` },
          { value: "on", label: `On ${items.length - off}` },
          { value: "off", label: `Off ${off}` },
        ]} />
        {items.length >= SEARCH_FROM && <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label={`Search ${title.toLowerCase()}`} leading={<UiIcon name="search" className="size-4" />} wrapperClassName="w-full sm:w-64" />}
      </div>

      {rows.length === 0 ? (
        <div className="border-t border-navy-100 p-6">
          <EmptyState title={items.length === 0 ? `No ${title.toLowerCase()} yet` : "Nothing matches"} description={items.length === 0 ? `Add your first ${noun} above.` : "Try another search or tab."} />
        </div>
      ) : (
        <ul className="divide-y divide-navy-100 border-t border-navy-100">
          {rows.map((item) => (
            <li key={item.id} className="flex min-h-16 flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
              {editing?.id === item.id ? (
                <form className="flex min-w-0 flex-1 flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void saveRename(); }}>
                  <Input autoFocus value={editing.value} onChange={(e) => setEditing({ id: item.id, value: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} aria-label={`Rename ${item.label}`} maxLength={maxLength + 20} wrapperClassName="min-w-0 flex-1" />
                  <Button type="submit" variant="primary" disabled={busy}>Save</Button>
                  <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                </form>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm font-semibold", item.is_active ? "text-navy-900" : "text-navy-500")}>{item.label}</p>
                    <p className="truncate text-[13px] text-navy-500">
                      {[item.hint, item.usage != null ? `${item.usage} in use` : null].filter(Boolean).join(", ")}
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-1">
                    <div className="mr-2 flex w-28 items-center justify-end gap-2">
                      {item.locked ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-100 px-2.5 py-1 text-xs font-medium text-navy-600" title="The app relies on it, so it stays on">
                          <Lock className="size-3" aria-hidden="true" />Always on
                        </span>
                      ) : (
                        <>
                          <span aria-hidden="true" className="text-xs text-navy-500">{item.is_active ? "On" : "Off"}</span>
                          {canEdit && <Switch className="shrink-0 items-center gap-0 [&>button]:mt-0" label={<span className="sr-only">{item.label} is on</span>} checked={item.is_active} disabled={busy} onCheckedChange={(on) => toggle(item, on)} />}
                        </>
                      )}
                    </div>
                    {canEdit && <RenameButton name={item.label} disabled={busy} onClick={() => setEditing({ id: item.id, value: item.label })} />}
                    {canEdit && remove && (item.locked
                      ? <span className="size-11 sm:size-9" aria-hidden="true" />
                      : <DeleteButton name={item.label} disabled={busy} onClick={() => setDeleting(item)} />)}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {deleting && (
        <DeleteDialog name={deleting.label} busy={busy} onClose={() => setDeleting(null)} onDelete={() => erase(deleting)}
          hideLabel="Turn off instead" onHide={deleting.is_active ? () => toggle(deleting, false) : undefined} />
      )}
    </section>
  );
}
