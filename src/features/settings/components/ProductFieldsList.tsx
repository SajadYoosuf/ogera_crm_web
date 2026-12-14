"use client";

/**
 * ProductFieldsList — admin and manager edit the extra product fields (the Product list in Settings → Products & Fields).
 *
 * Each field: add, edit label / options / required / show in list / active, and reorder.
 * The key (field_name) is made from the label when the field is added. Type is fixed after creation.
 */

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  createProductField,
  listAllProductFields,
  makeFieldKey,
  PRODUCT_FIELD_TYPE_LABELS,
  updateProductField,
  type ProductFieldDefinition,
  type ProductFieldType,
  type ProductFieldUpdate,
} from "@/features/settings/api/fields";
import { Plus } from "lucide-react";
import { RenameButton } from "@/components/settings/RowActions";
import SortableList from "@/components/settings/SortableList";
import SettingsColumns from "@/components/settings/SettingsColumns";
import { Toast, errorText, fieldInput, fieldLabel } from "@/components/settings/ui";
import { Button, ErrorState, Skeleton, StatusPill, Switch, buttonClass } from "@/components/ui";
import { RecordPanel } from "@/components/ui/Record";

import { Select } from "@/components/ui";
const accentButton = buttonClass("primary", "md");
const secondaryButton = buttonClass("secondary", "md");
const inputClass = fieldInput;
const labelClass = fieldLabel;
const TYPES: ProductFieldType[] = ["text", "number", "boolean", "dropdown"];

/** "red, blue, red" → ["red", "blue"]: trims, drops blanks and case-insensitive repeats. */
function parseOptions(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const clean = part.trim().slice(0, 80);
    if (!clean || seen.has(clean.toLowerCase())) continue;
    seen.add(clean.toLowerCase());
    out.push(clean);
  }
  return out;
}

function sortFields(list: ProductFieldDefinition[]) {
  return [...list].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

export default function ProductFieldsList({ token }: { token: string }) {
  const [fields, setFields] = useState<ProductFieldDefinition[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      setFields(sortFields(await listAllProductFields(token)));
    } catch (caught) {
      setLoadError(errorText(caught, "Could not load product fields."));
    }
  }, [token]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [load]);

  async function save(id: number, patch: ProductFieldUpdate, okMessage: string) {
    setBusyId(id);
    setToast(null);
    try {
      await updateProductField(token, id, patch);
      setToast({ message: okMessage, tone: "ok" });
      await load();
      return true;
    } catch (caught) {
      setToast({ message: errorText(caught, "Could not save the field."), tone: "error" });
      return false;
    } finally {
      setBusyId(null);
    }
  }

  /** Saves the new order by renumbering the fields that changed place. */
  async function reorder(ids: number[]) {
    if (!fields) return;
    const next = ids.map((id) => fields.find((f) => f.id === id)!);
    const changed = next.map((f, i) => ({ ...f, sort_order: i + 1 })).filter((f, i) => f.sort_order !== next[i].sort_order);
    setFields(next);
    setBusyId(ids[0] ?? null);
    setToast(null);
    try {
      for (const f of changed) await updateProductField(token, f.id, { sort_order: f.sort_order });
    } catch (caught) {
      setToast({ message: errorText(caught, "Could not change the order."), tone: "error" });
    } finally {
      await load();
      setBusyId(null);
    }
  }

  if (loadError && !fields) return <ErrorState description={loadError} onRetry={() => void load()} />;
  if (!fields) return <Skeleton className="h-96 w-full" />;

  const taken = fields.map((f) => f.field_name);

  const side = adding ? (
    <AddFieldForm
      taken={taken}
      onCancel={() => setAdding(false)}
      onAdd={async (body) => {
        setToast(null);
        try {
          await createProductField(token, body);
          setAdding(false);
          setToast({ message: `"${body.field_label}" added.`, tone: "ok" });
          await load();
          return true;
        } catch (caught) {
          setToast({ message: errorText(caught, "Could not add the field."), tone: "error" });
          return false;
        }
      }}
    />
  ) : (
    <RecordPanel title="Add a field">
      <Button variant="primary" className="w-full" onClick={() => { setAdding(true); setEditingId(null); }} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>Add product field</Button>
    </RecordPanel>
  );

  return (
    <div className="space-y-4">
      {toast && <Toast message={toast.message} tone={toast.tone} />}
      <SettingsColumns side={side}>
        <section aria-label="Product fields" className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
          <p className="border-b border-navy-100 px-4 py-3 text-[13px] text-navy-500">Extra details each product carries. Drag to set the order they are asked in.</p>
          {fields.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-navy-500">No product fields yet. Add one, for example &ldquo;Capacity (litres)&rdquo;.</p>
          ) : (
            <SortableList items={fields} nameOf={(f) => f.field_label} disabled={busyId !== null} onReorder={(ids) => void reorder(ids)}>
              {(field, handle) => (
                <div className={`px-2 py-3 sm:px-3 ${field.is_active ? "" : "bg-navy-50/70"}`}>
                  {editingId === field.id ? (
                    <EditFieldForm
                      field={field}
                      busy={busyId === field.id}
                      onCancel={() => setEditingId(null)}
                      onSave={async (patch) => {
                        const ok = await save(field.id, patch, `"${patch.field_label ?? field.field_label}" saved.`);
                        if (ok) setEditingId(null);
                      }}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      {handle}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-sm font-semibold ${field.is_active ? "text-navy-900" : "text-navy-500"}`}>{field.field_label}</span>
                          <StatusPill tone="info">{PRODUCT_FIELD_TYPE_LABELS[field.field_type]}</StatusPill>
                          {field.is_required && <StatusPill tone="warning">Required</StatusPill>}
                          {field.show_in_list && <StatusPill tone="brand">Column in product list</StatusPill>}
                        </div>
                        {field.field_type === "dropdown" && field.options && <p className="mt-0.5 truncate text-[13px] text-navy-500">Choices: {field.options.join(", ")}</p>}
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <div className="mr-2 flex items-center gap-2">
                          <span aria-hidden="true" className="w-20 text-right text-xs text-navy-500">{field.is_active ? "On forms" : "Hidden"}</span>
                          <Switch className="shrink-0 items-center gap-0 [&>button]:mt-0" label={<span className="sr-only">Show {field.field_label} on forms</span>} checked={field.is_active} disabled={busyId === field.id}
                            onCheckedChange={(on) => void save(field.id, { is_active: on }, on ? `"${field.field_label}" is shown again.` : `"${field.field_label}" is hidden.`)} />
                        </div>
                        <RenameButton name={field.field_label} label="Edit" disabled={busyId === field.id} onClick={() => { setEditingId(field.id); setAdding(false); }} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </SortableList>
          )}
        </section>
      </SettingsColumns>
    </div>
  );
}

// ── Add ──────────────────────────────────────────────────────────────────────

function AddFieldForm({
  taken,
  onAdd,
  onCancel,
}: {
  taken: string[];
  onAdd: (body: { field_name: string; field_label: string; field_type: ProductFieldType; options?: string[]; is_required: boolean; show_in_list: boolean }) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState("");
  const [type, setType] = useState<ProductFieldType>("text");
  const [optionsRaw, setOptionsRaw] = useState("");
  const [required, setRequired] = useState(false);
  const [showInList, setShowInList] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const options = parseOptions(optionsRaw);
  const labelOk = label.trim().length > 0;
  const optionsOk = type !== "dropdown" || options.length > 0;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setShowErrors(true);
    if (!labelOk || !optionsOk) return;
    setSubmitting(true);
    await onAdd({
      field_name: makeFieldKey(label.trim(), taken),
      field_label: label.trim(),
      field_type: type,
      ...(type === "dropdown" ? { options } : {}),
      is_required: required,
      show_in_list: showInList,
    });
    setSubmitting(false);
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4 rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5">
      <p className="text-sm font-bold text-navy-900">New product field</p>
      <div className="grid gap-4">
        <label className="space-y-1.5">
          <span className={labelClass}>Label</span>
          <input value={label} maxLength={100} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Capacity (litres)" className={inputClass} aria-invalid={showErrors && !labelOk} />
          {showErrors && !labelOk && <span className="block text-xs text-danger-600">Enter a label.</span>}
          {label.trim() && <span className="block text-[11px] text-navy-500">Key: {makeFieldKey(label.trim(), taken)}</span>}
        </label>
        <label className="space-y-1.5">
          <span className={labelClass}>Type</span>
          <Select value={type} onChange={(e) => setType(e.target.value as ProductFieldType)} className={inputClass}>
            {TYPES.map((t) => <option key={t} value={t}>{PRODUCT_FIELD_TYPE_LABELS[t]}</option>)}
          </Select>
        </label>
      </div>
      {type === "dropdown" && (
        <label className="block space-y-1.5">
          <span className={labelClass}>Options</span>
          <input value={optionsRaw} onChange={(e) => setOptionsRaw(e.target.value)} placeholder="Separate with commas, e.g. Small, Medium, Large" className={inputClass} aria-invalid={showErrors && !optionsOk} />
          {showErrors && !optionsOk && <span className="block text-xs text-danger-600">Add at least one option.</span>}
        </label>
      )}
      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="h-4 w-4 accent-brand-700" /> Required</label>
        <label className="flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={showInList} onChange={(e) => setShowInList(e.target.checked)} className="h-4 w-4 accent-brand-700" /> Show in list</label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
        <button type="submit" disabled={submitting} className={accentButton}>{submitting ? "Adding…" : "Add field"}</button>
      </div>
    </form>
  );
}

// ── Edit ─────────────────────────────────────────────────────────────────────

function EditFieldForm({
  field,
  busy,
  onSave,
  onCancel,
}: {
  field: ProductFieldDefinition;
  busy: boolean;
  onSave: (patch: ProductFieldUpdate) => Promise<void>;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState(field.field_label);
  const [optionsRaw, setOptionsRaw] = useState((field.options ?? []).join(", "));
  const [required, setRequired] = useState(field.is_required);
  const [showInList, setShowInList] = useState(field.show_in_list);
  const [active, setActive] = useState(field.is_active);
  const [showErrors, setShowErrors] = useState(false);

  const isDropdown = field.field_type === "dropdown";
  const options = parseOptions(optionsRaw);
  const labelOk = label.trim().length > 0;
  const optionsOk = !isDropdown || options.length > 0;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setShowErrors(true);
    if (!labelOk || !optionsOk || busy) return;
    const patch: ProductFieldUpdate = {
      field_label: label.trim(),
      is_required: required,
      show_in_list: showInList,
      is_active: active,
      ...(isDropdown ? { options } : {}),
    };
    void onSave(patch);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-xs text-navy-500">
        Key <span className="font-mono">{field.field_name}</span> and type <span className="font-semibold">{PRODUCT_FIELD_TYPE_LABELS[field.field_type]}</span> cannot be changed.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelClass}>Label</span>
          <input value={label} maxLength={100} onChange={(e) => setLabel(e.target.value)} className={inputClass} aria-invalid={showErrors && !labelOk} />
          {showErrors && !labelOk && <span className="block text-xs text-danger-600">Enter a label.</span>}
        </label>
        {isDropdown && (
          <label className="space-y-1.5">
            <span className={labelClass}>Options</span>
            <input value={optionsRaw} onChange={(e) => setOptionsRaw(e.target.value)} className={inputClass} aria-invalid={showErrors && !optionsOk} />
            {showErrors && !optionsOk && <span className="block text-xs text-danger-600">Add at least one option.</span>}
          </label>
        )}
      </div>
      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="h-4 w-4 accent-brand-700" /> Required</label>
        <label className="flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={showInList} onChange={(e) => setShowInList(e.target.checked)} className="h-4 w-4 accent-brand-700" /> Show in list</label>
        <label className="flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-brand-700" /> Active</label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
        <button type="submit" disabled={busy} className={accentButton}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
