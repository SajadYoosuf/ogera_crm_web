"use client";

/**
 * ContactFieldsTab (admin) — configure contact profile fields.
 *
 * One contact type at a time: Consumer, Partner, Dealer.
 *
 * Adding a field asks only for what a person actually decides:
 *   - Display label (the key is generated from it, e.g. "Tank Type" → tank_type)
 *   - Type (Text / Number / Yes-No / Dropdown)
 *   - Dropdown options, entered inline as chips
 *   - Required
 *
 * Each existing field can be edited in one place (label, required, options),
 * hidden or shown, and reordered. The key and type are fixed after creation.
 */

import { useCallback, useEffect, useId, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listAllContactFields,
  createContactField,
  updateContactField,
  type ContactFieldDefinition,
  type ContactFieldCreate,
  type ContactFieldUpdate,
  type FieldType,
} from "@/features/settings/api/contactFieldsSettings";
import { Plus } from "lucide-react";
import { Button, ErrorState, Skeleton, StatusPill, Switch, buttonClass } from "@/components/ui";
import { RecordPanel } from "@/components/ui/Record";
import { RenameButton } from "./RowActions";
import SettingsColumns from "./SettingsColumns";
import SortableList from "./SortableList";
import { Icon, Toast, errorText, icons, fieldInput, fieldLabel } from "./ui";

// ── Shared styles ─────────────────────────────────────────────────────────────

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700";

const secondaryButton = buttonClass("secondary", "md");
const accentButton = buttonClass("primary", "md");
const inputClass = fieldInput;
const labelClass = fieldLabel;

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Yes / No" },
  { value: "dropdown", label: "Dropdown" },
];

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Text",
  number: "Number",
  boolean: "Yes / No",
  dropdown: "Dropdown",
};

export type EntityType = "consumer" | "partner" | "dealer";

const AUDIENCE: Record<EntityType, { tab: string; hint: string }> = {
  consumer: { tab: "Consumers", hint: "Asked on individual buyers' and dealers' profiles" },
  partner: { tab: "Partners", hint: "Asked on trade and professional partner profiles" },
  dealer: { tab: "Dealers", hint: "Asked on dealer profiles" },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Builds a unique snake_case key from a display label.
 * "Tank Type" → "tank_type"; a clash becomes "tank_type_2".
 */
function makeFieldKey(label: string, taken: string[]): string {
  let base = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 45);
  if (!base) base = "field";
  if (/^[0-9]/.test(base)) base = `f_${base}`;

  const used = new Set(taken);
  let key = base;
  for (let n = 2; used.has(key); n++) key = `${base}_${n}`;
  return key;
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

function sortFields(list: ContactFieldDefinition[]): ContactFieldDefinition[] {
  return [...list].sort((a, b) => a.sort_order - b.sort_order);
}

// ── Options editor (chips) ────────────────────────────────────────────────────

function OptionsEditor({
  options,
  onChange,
  disabled,
}: {
  options: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");

  function addDraft() {
    const parts = draft
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const next = [...options];
    for (const part of parts) {
      const clean = part.slice(0, 80);
      if (!next.some((o) => o.toLowerCase() === clean.toLowerCase())) next.push(clean);
    }
    onChange(next);
    setDraft("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      // Stop Enter from submitting the surrounding form; add the option instead.
      e.preventDefault();
      addDraft();
    }
  }

  return (
    <div className="space-y-2">
      {options.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Dropdown options">
          {options.map((opt) => (
            <li
              key={opt}
              className="flex items-center gap-1 rounded-full border border-navy-300 bg-white py-1 pl-3 pr-1 text-xs font-medium text-navy-700"
            >
              {opt}
              <button
                type="button"
                aria-label={`Remove option ${opt}`}
                disabled={disabled}
                onClick={() => onChange(options.filter((o) => o !== opt))}
                className={`flex h-6 w-6 items-center justify-center rounded-full text-navy-400 transition-colors hover:bg-danger-50 hover:text-danger-600 disabled:opacity-50 ${FOCUS_RING}`}
              >
                <Icon className="h-3 w-3"><path d="M18 6 6 18M6 6l12 12" /></Icon>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          aria-label="Add an option"
          value={draft}
          disabled={disabled}
          maxLength={80}
          placeholder="Type an option and press Enter"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          className={inputClass}
        />
        <button
          type="button"
          disabled={disabled || !draft.trim()}
          onClick={addDraft}
          className={secondaryButton}
        >
          <Icon className="h-3.5 w-3.5">{icons.plus}</Icon> Add
        </button>
      </div>
      <p className="text-[11px] text-navy-500">
        Press Enter or type a comma to add more than one at a time.
      </p>
    </div>
  );
}

// ── Type selector ─────────────────────────────────────────────────────────────

function TypeSelector({
  value,
  onChange,
  name,
}: {
  value: FieldType;
  onChange: (next: FieldType) => void;
  name: string;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className={labelClass}>Field type</legend>
      <div className="flex flex-wrap gap-2">
        {FIELD_TYPES.map((t) => {
          const selected = value === t.value;
          return (
            <label
              key={t.value}
              className={`inline-flex h-10 cursor-pointer items-center rounded-[8px] border px-3.5 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700 ${
                selected
                  ? "border-brand-600 bg-brand-600/5 text-brand-700"
                  : "border-navy-300 bg-white text-navy-700 hover:bg-navy-50"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={t.value}
                checked={selected}
                onChange={() => onChange(t.value)}
                className="sr-only"
              />
              {t.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// ── Add-field form ────────────────────────────────────────────────────────────

function AddFieldForm({
  entityType,
  takenKeys,
  onAdd,
}: {
  entityType: EntityType;
  takenKeys: string[];
  onAdd: (body: ContactFieldCreate) => Promise<boolean>;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [type, setType] = useState<FieldType>("text");
  const [required, setRequired] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!open) {
    return (
      <RecordPanel title="Add a field">
        <Button variant="primary" className="w-full" onClick={() => setOpen(true)} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>Add Field</Button>
      </RecordPanel>
    );
  }

  const labelTrimmed = label.trim();
  const isDropdown = type === "dropdown";
  const labelMissing = showErrors && !labelTrimmed;
  const optionsMissing = showErrors && isDropdown && options.length === 0;
  const keyPreview = labelTrimmed ? makeFieldKey(labelTrimmed, takenKeys) : "";

  function reset() {
    setLabel("");
    setType("text");
    setRequired(false);
    setOptions([]);
    setShowErrors(false);
    setOpen(false);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setShowErrors(true);
    if (!labelTrimmed || (isDropdown && options.length === 0)) return;

    setSubmitting(true);
    const ok = await onAdd({
      entity_type: entityType,
      field_label: labelTrimmed,
      field_name: keyPreview,
      field_type: type,
      is_required: required,
      ...(isDropdown ? { options } : {}),
    });
    setSubmitting(false);
    if (ok) reset();
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      noValidate
      className="space-y-5 rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5"
    >
      <h3 className="text-sm font-bold text-navy-900">New Field</h3>

      <div className="space-y-1.5">
        <label htmlFor={`${uid}-label`} className={labelClass}>Display label</label>
        <input
          id={`${uid}-label`}
          autoFocus
          value={label}
          maxLength={100}
          placeholder="e.g. Tank Type"
          onChange={(e) => setLabel(e.target.value)}
          aria-invalid={labelMissing || undefined}
          aria-describedby={`${uid}-key`}
          className={`${inputClass} ${labelMissing ? "border-danger-600" : ""}`}
        />
        {labelMissing ? (
          <p className="text-[11px] text-danger-600">Enter a display label for this field.</p>
        ) : (
          <p id={`${uid}-key`} className="text-[11px] text-navy-500">
            Key used in data:{" "}
            <code className="font-mono text-navy-500">{keyPreview || "—"}</code>
          </p>
        )}
      </div>

      <TypeSelector value={type} onChange={setType} name={`${uid}-type`} />

      {isDropdown && (
        <div className="space-y-1.5">
          <span className={labelClass}>Options</span>
          <OptionsEditor options={options} onChange={setOptions} disabled={submitting} />
          {optionsMissing && (
            <p className="text-[11px] text-danger-600">Add at least one option for the dropdown.</p>
          )}
        </div>
      )}

      <label className="flex h-6 cursor-pointer items-center gap-2 text-sm text-navy-700">
        <input
          type="checkbox"
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
          className="h-4 w-4 rounded border-navy-300 accent-brand-700"
        />
        Required field
      </label>

      <div className="flex flex-wrap gap-2 border-t border-navy-200 pt-4">
        <button type="submit" disabled={submitting} className={accentButton}>
          {submitting ? "Adding…" : "Add Field"}
        </button>
        <button type="button" className={secondaryButton} onClick={reset} disabled={submitting}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ── Field row ─────────────────────────────────────────────────────────────────

function FieldRow({
  field,
  handle,
  busy,
  onSave,
}: {
  field: ContactFieldDefinition;
  handle: ReactNode;
  busy: boolean;
  onSave: (patch: ContactFieldUpdate) => Promise<boolean>;
}) {
  const uid = useId();
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState("");
  const [required, setRequired] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [showErrors, setShowErrors] = useState(false);

  const displayName = field.field_label ?? field.field_name;
  const isDropdown = field.field_type === "dropdown";
  const currentOptions = field.options ?? [];

  function startEdit() {
    setLabel(displayName);
    setRequired(field.is_required);
    setOptions(currentOptions);
    setShowErrors(false);
    setEditing(true);
  }

  const labelTrimmed = label.trim();
  const optionsMissing = isDropdown && options.length === 0;
  const changed =
    labelTrimmed !== displayName ||
    required !== field.is_required ||
    (isDropdown && !sameList(options, currentOptions));
  const canSave = !busy && !!labelTrimmed && !optionsMissing && changed;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setShowErrors(true);
    if (!labelTrimmed || optionsMissing || busy) return;
    if (!changed) {
      setEditing(false);
      return;
    }

    const patch: ContactFieldUpdate = {};
    if (labelTrimmed !== displayName) patch.field_label = labelTrimmed;
    if (required !== field.is_required) patch.is_required = required;
    if (isDropdown && !sameList(options, currentOptions)) patch.options = options;

    const ok = await onSave(patch);
    if (ok) setEditing(false);
  }

  return (
    <div className={`px-2 py-3 sm:px-3 ${field.is_active ? "" : "bg-navy-50/70"}`}>
      <div className="flex flex-wrap items-center gap-3">
        {handle}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-sm font-semibold ${field.is_active ? "text-navy-900" : "text-navy-500"}`}>{displayName}</span>
            <StatusPill tone="info">{FIELD_TYPE_LABELS[field.field_type as FieldType] ?? field.field_type}</StatusPill>
            {field.is_required && <StatusPill tone="warning">Required</StatusPill>}
          </div>
          {isDropdown && currentOptions.length > 0 && <p className="mt-0.5 truncate text-[13px] text-navy-500">Choices: {currentOptions.join(", ")}</p>}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <div className="mr-2 flex items-center gap-2">
            <span aria-hidden="true" className="w-20 text-right text-xs text-navy-500">{field.is_active ? "On forms" : "Hidden"}</span>
            <Switch className="shrink-0 items-center gap-0 [&>button]:mt-0" label={<span className="sr-only">Show {displayName} on forms</span>} checked={field.is_active} disabled={busy}
              onCheckedChange={(on) => void onSave({ is_active: on })} />
          </div>
          {editing ? <span className="size-11 sm:size-9" aria-hidden="true" /> : <RenameButton name={displayName} label="Edit" disabled={busy} onClick={startEdit} />}
        </div>
      </div>

      {/* Inline editor */}
      {editing && (
        <form
          onSubmit={(e) => void save(e)}
          noValidate
          className="mt-3 space-y-5 rounded-control border border-navy-200 bg-navy-50 p-4"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <label htmlFor={`${uid}-label`} className={labelClass}>Display label</label>
              <input
                id={`${uid}-label`}
                autoFocus
                value={label}
                maxLength={100}
                onChange={(e) => setLabel(e.target.value)}
                aria-invalid={(showErrors && !labelTrimmed) || undefined}
                className={`${inputClass} ${showErrors && !labelTrimmed ? "border-danger-600" : ""}`}
              />
              {showErrors && !labelTrimmed && (
                <p className="text-[11px] text-danger-600">Enter a display label for this field.</p>
              )}
            </div>
            <label className="flex h-10 cursor-pointer items-center gap-2 text-sm text-navy-700">
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
                className="h-4 w-4 rounded border-navy-300 accent-brand-700"
              />
              Required field
            </label>
          </div>

          {isDropdown && (
            <div className="space-y-1.5">
              <span className={labelClass}>Options</span>
              <OptionsEditor options={options} onChange={setOptions} disabled={busy} />
              {showErrors && optionsMissing && (
                <p className="text-[11px] text-danger-600">Add at least one option for the dropdown.</p>
              )}
            </div>
          )}

          <p className="text-xs text-navy-500">
            The type and the data key (<code className="font-mono">{field.field_name}</code>) stay as they are.
          </p>

          <div className="flex flex-wrap gap-2 border-t border-navy-200 pt-4">
            <button type="submit" disabled={!canSave} className={accentButton}>
              {busy ? "Saving…" : "Save Changes"}
            </button>
            <button type="button" className={secondaryButton} onClick={() => setEditing(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ── Field panel ───────────────────────────────────────────────────────────────

type FieldPanelProps = {
  entityType: EntityType;
  fields: ContactFieldDefinition[];
  busy: boolean;
  onSave: (id: number, patch: ContactFieldUpdate) => Promise<boolean>;
  onAdd: (body: ContactFieldCreate) => Promise<boolean>;
};

function FieldPanel({ entityType, fields, busy, onSave, onAdd }: FieldPanelProps) {
  const activeCount = fields.filter((f) => f.is_active).length;

  /** Saves the new order by renumbering the fields that changed place. */
  async function reorder(ids: number[]) {
    for (const [i, id] of ids.entries()) {
      const field = fields.find((f) => f.id === id);
      if (field && field.sort_order !== i + 1) await onSave(id, { sort_order: i + 1 });
    }
  }

  return (
    <SettingsColumns side={<AddFieldForm entityType={entityType} takenKeys={fields.map((f) => f.field_name)} onAdd={onAdd} />}>
      <section aria-label={`${AUDIENCE[entityType].tab} fields`} className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
        <p className="border-b border-navy-100 px-4 py-3 text-[13px] text-navy-500">{AUDIENCE[entityType].hint}. {activeCount} shown. Drag to set the order they are asked in.</p>
        {fields.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-navy-500">No fields yet. Add your first field to start collecting this information.</p>
        ) : (
          <SortableList items={fields} nameOf={(f) => f.field_label ?? f.field_name} disabled={busy} onReorder={(ids) => void reorder(ids)}>
            {(field, handle) => <FieldRow field={field} handle={handle} busy={busy} onSave={(patch) => onSave(field.id, patch)} />}
          </SortableList>
        )}
      </section>
    </SettingsColumns>
  );
}

// ── Root component ────────────────────────────────────────────────────────────

export default function ContactFieldsTab({ audience = "consumer" }: { audience?: EntityType }) {
  const { token } = useAuth();
  const [fields, setFields] = useState<ContactFieldDefinition[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError("Sign in again to view field definitions."); return; }
    setLoadError("");
    try { setFields(await listAllContactFields(token)); }
    catch (caught) { setLoadError(errorText(caught, "Field definitions could not be loaded.")); }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save(id: number, patch: ContactFieldUpdate): Promise<boolean> {
    if (!token) { setNotice({ text: "Sign in again before saving.", tone: "error" }); return false; }
    setBusy(true); setNotice(null);
    try {
      const updated = await updateContactField(token, id, patch);
      setFields((prev) => prev?.map((f) => (f.id === updated.id ? updated : f)) ?? prev);
      setNotice({ text: "Changes saved.", tone: "ok" });
      return true;
    } catch (caught) {
      setNotice({ text: errorText(caught, "Could not save. Please try again."), tone: "error" });
      return false;
    } finally { setBusy(false); }
  }

  async function add(body: ContactFieldCreate): Promise<boolean> {
    if (!token) { setNotice({ text: "Sign in again before saving.", tone: "error" }); return false; }
    setBusy(true); setNotice(null);
    try {
      const created = await createContactField(token, body);
      setFields((prev) => [...(prev ?? []), created]);
      setNotice({ text: `"${created.field_label ?? created.field_name}" added.`, tone: "ok" });
      return true;
    } catch (caught) {
      setNotice({ text: errorText(caught, "Could not add field. Please try again."), tone: "error" });
      return false;
    } finally { setBusy(false); }
  }

  if (loadError) return <ErrorState description={loadError} onRetry={() => void load()} />;
  if (!fields) return <Skeleton className="h-96 w-full" />;

  const panelFields = (et: EntityType) => sortFields(fields.filter((f) => f.entity_type === et));

  return (
    <div className="space-y-4">
      {notice && <Toast message={notice.text} tone={notice.tone} />}
      <FieldPanel key={audience} entityType={audience} fields={panelFields(audience)} busy={busy} onSave={save} onAdd={add} />
    </div>
  );
}
