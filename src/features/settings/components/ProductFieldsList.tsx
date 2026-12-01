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
import { ErrorBlock, Icon, Spinner, Toast, accentButton, errorText, icons, secondaryButton } from "@/components/settings/ui";

const inputClass =
  "h-10 w-full rounded-[8px] border border-[#D8DAE0] bg-white px-3 text-sm text-[#1A1C21] placeholder:text-[#9AA0AC] focus:border-[#0E4D3A] focus:outline-none focus:ring-2 focus:ring-[#0E4D3A]/20";
const labelClass = "text-xs font-semibold text-[#6B7080]";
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

  async function move(field: ProductFieldDefinition, dir: -1 | 1) {
    if (!fields) return;
    const index = fields.findIndex((f) => f.id === field.id);
    const other = fields[index + dir];
    if (!other) return;
    setBusyId(field.id);
    setToast(null);
    try {
      // Swap the two sort orders. If they are equal, nudge this one so the swap is visible.
      const mine = other.sort_order === field.sort_order ? field.sort_order + dir : other.sort_order;
      await updateProductField(token, field.id, { sort_order: mine });
      await updateProductField(token, other.id, { sort_order: field.sort_order });
      await load();
    } catch (caught) {
      setToast({ message: errorText(caught, "Could not change the order."), tone: "error" });
    } finally {
      setBusyId(null);
    }
  }

  if (loadError && !fields) return <ErrorBlock message={loadError} onRetry={() => void load()} />;
  if (!fields) return <Spinner />;

  const taken = fields.map((f) => f.field_name);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-[#6B7080]">
          Extra details each product carries. Mark a field &ldquo;Show in list&rdquo; to add a column to the products list.
        </p>
        {!adding && (
          <button type="button" onClick={() => { setAdding(true); setEditingId(null); }} className={accentButton}>
            <Icon>{icons.plus}</Icon> Add product field
          </button>
        )}
      </div>

      {toast && <Toast message={toast.message} tone={toast.tone} />}

      {adding && (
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
      )}

      {fields.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-[#D8DAE0] bg-white px-6 py-10 text-center text-sm text-[#6B7080]">
          No product fields yet. Add one, for example &ldquo;Capacity (litres)&rdquo;.
        </div>
      ) : (
        <ul className="divide-y divide-[#EEF0F3] overflow-hidden rounded-[14px] border border-[#E5E7EA] bg-white" aria-label="Product fields">
          {fields.map((field, index) => {
            const isEditing = editingId === field.id;
            return (
              <li key={field.id} className={`px-4 py-3 ${field.is_active ? "" : "bg-[#FAFAFB]"}`}>
                {isEditing ? (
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
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm font-semibold ${field.is_active ? "text-[#1A1C21]" : "text-[#9AA0AC] line-through"}`}>
                          {field.field_label}
                        </span>
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] text-gray-500">{field.field_name}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-full bg-[#EEF4F1] px-2 py-0.5 text-[#0E4D3A]">{PRODUCT_FIELD_TYPE_LABELS[field.field_type]}</span>
                        {field.field_type === "dropdown" && field.options && (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">{field.options.length} options</span>
                        )}
                        {field.is_required && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">Required</span>}
                        {field.show_in_list && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-sky-700">In list</span>}
                        {!field.is_active && <span className="rounded-full bg-gray-200 px-2 py-0.5 text-gray-600">Hidden</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" aria-label={`Move ${field.field_label} up`} disabled={index === 0 || busyId === field.id} onClick={() => void move(field, -1)} className={`${secondaryButton} px-2.5`}>
                        <Icon className="h-3.5 w-3.5">{icons.up}</Icon>
                      </button>
                      <button type="button" aria-label={`Move ${field.field_label} down`} disabled={index === fields.length - 1 || busyId === field.id} onClick={() => void move(field, 1)} className={`${secondaryButton} px-2.5`}>
                        <Icon className="h-3.5 w-3.5">{icons.down}</Icon>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === field.id}
                        onClick={() => { setEditingId(field.id); setAdding(false); }}
                        className={secondaryButton}
                      >
                        <Icon className="h-3.5 w-3.5">{icons.pencil}</Icon> Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === field.id}
                        onClick={() => {
                          const next = !field.is_active;
                          if (!next && !window.confirm(`Hide "${field.field_label}"? Existing products keep their value, but it won't show on the form.`)) return;
                          void save(field.id, { is_active: next }, next ? `"${field.field_label}" is shown again.` : `"${field.field_label}" is hidden.`);
                        }}
                        className={secondaryButton}
                      >
                        {field.is_active ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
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
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4 rounded-[14px] border border-[#0E4D3A]/30 bg-white p-4 sm:p-5">
      <p className="text-sm font-bold text-[#1A1C21]">New product field</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelClass}>Label</span>
          <input value={label} maxLength={100} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Capacity (litres)" className={inputClass} aria-invalid={showErrors && !labelOk} />
          {showErrors && !labelOk && <span className="block text-xs text-rose-600">Enter a label.</span>}
          {label.trim() && <span className="block text-[11px] text-[#9AA0AC]">Key: {makeFieldKey(label.trim(), taken)}</span>}
        </label>
        <label className="space-y-1.5">
          <span className={labelClass}>Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as ProductFieldType)} className={inputClass}>
            {TYPES.map((t) => <option key={t} value={t}>{PRODUCT_FIELD_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
      </div>
      {type === "dropdown" && (
        <label className="block space-y-1.5">
          <span className={labelClass}>Options</span>
          <input value={optionsRaw} onChange={(e) => setOptionsRaw(e.target.value)} placeholder="Separate with commas, e.g. Small, Medium, Large" className={inputClass} aria-invalid={showErrors && !optionsOk} />
          {showErrors && !optionsOk && <span className="block text-xs text-rose-600">Add at least one option.</span>}
        </label>
      )}
      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2 text-sm text-[#3A3E4A]"><input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="h-4 w-4 accent-[#0E4D3A]" /> Required</label>
        <label className="flex items-center gap-2 text-sm text-[#3A3E4A]"><input type="checkbox" checked={showInList} onChange={(e) => setShowInList(e.target.checked)} className="h-4 w-4 accent-[#0E4D3A]" /> Show in list</label>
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
      <p className="text-xs text-[#6B7080]">
        Key <span className="font-mono">{field.field_name}</span> and type <span className="font-semibold">{PRODUCT_FIELD_TYPE_LABELS[field.field_type]}</span> cannot be changed.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className={labelClass}>Label</span>
          <input value={label} maxLength={100} onChange={(e) => setLabel(e.target.value)} className={inputClass} aria-invalid={showErrors && !labelOk} />
          {showErrors && !labelOk && <span className="block text-xs text-rose-600">Enter a label.</span>}
        </label>
        {isDropdown && (
          <label className="space-y-1.5">
            <span className={labelClass}>Options</span>
            <input value={optionsRaw} onChange={(e) => setOptionsRaw(e.target.value)} className={inputClass} aria-invalid={showErrors && !optionsOk} />
            {showErrors && !optionsOk && <span className="block text-xs text-rose-600">Add at least one option.</span>}
          </label>
        )}
      </div>
      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2 text-sm text-[#3A3E4A]"><input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="h-4 w-4 accent-[#0E4D3A]" /> Required</label>
        <label className="flex items-center gap-2 text-sm text-[#3A3E4A]"><input type="checkbox" checked={showInList} onChange={(e) => setShowInList(e.target.checked)} className="h-4 w-4 accent-[#0E4D3A]" /> Show in list</label>
        <label className="flex items-center gap-2 text-sm text-[#3A3E4A]"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#0E4D3A]" /> Active</label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
        <button type="submit" disabled={busy} className={accentButton}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
