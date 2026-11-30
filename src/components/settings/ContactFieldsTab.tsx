"use client";

/**
 * ContactFieldsTab (admin) — configure contact profile fields.
 *
 * Three panels: Consumer, Partner, Dealer.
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

import { useCallback, useEffect, useId, useState, type FormEvent, type KeyboardEvent } from "react";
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
import { ErrorBlock, Icon, Panel, Spinner, Toast, accentButton, errorText, icons } from "./ui";

// ── Shared styles ─────────────────────────────────────────────────────────────

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]";

const secondaryButton =
  `inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] border border-[#D8DAE0] bg-white px-4 text-sm font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`;

const inputClass =
  "h-10 w-full rounded-[8px] border border-[#D8DAE0] bg-white px-3 text-sm text-[#1A1C21] placeholder:text-[#9AA0AC] focus:border-[#0E4D3A] focus:outline-none focus:ring-2 focus:ring-[#0E4D3A]/20 disabled:opacity-60";

const labelClass = "text-xs font-semibold text-[#6B7080]";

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

type EntityType = "consumer" | "partner" | "dealer";

const PANEL_META: Record<EntityType, { title: string; subtitle: string }> = {
  consumer: {
    title: "Consumer Fields",
    subtitle: "Shown on individual buyer and dealer contact profiles",
  },
  partner: {
    title: "Partner Fields",
    subtitle: "Shown on trade and professional partner contact profiles",
  },
  dealer: {
    title: "Dealer Fields",
    subtitle: "Shown on dealer contact profiles",
  },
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
              className="flex items-center gap-1 rounded-full border border-[#D8DAE0] bg-white py-1 pl-3 pr-1 text-xs font-medium text-[#3A3E4A]"
            >
              {opt}
              <button
                type="button"
                aria-label={`Remove option ${opt}`}
                disabled={disabled}
                onClick={() => onChange(options.filter((o) => o !== opt))}
                className={`flex h-6 w-6 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 ${FOCUS_RING}`}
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
      <p className="text-[11px] text-[#9AA0AC]">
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
              className={`inline-flex h-10 cursor-pointer items-center rounded-[8px] border px-3.5 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#0E4D3A] ${
                selected
                  ? "border-[#0E4D3A] bg-[#0E4D3A]/5 text-[#0E4D3A]"
                  : "border-[#D8DAE0] bg-white text-[#3A3E4A] hover:bg-[#F3F3F5]"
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
      <button type="button" className={accentButton} onClick={() => setOpen(true)}>
        <Icon>{icons.plus}</Icon> Add Field
      </button>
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
      className="space-y-5 rounded-[12px] border border-[#E5E7EA] bg-[#FAFAFA] p-5 shadow-sm"
    >
      <h3 className="text-sm font-bold text-[#1A1C21]">New Field</h3>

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
          className={`${inputClass} ${labelMissing ? "border-red-400" : ""}`}
        />
        {labelMissing ? (
          <p className="text-[11px] text-red-600">Enter a display label for this field.</p>
        ) : (
          <p id={`${uid}-key`} className="text-[11px] text-[#9AA0AC]">
            Key used in data:{" "}
            <code className="font-mono text-[#6B7080]">{keyPreview || "—"}</code>
          </p>
        )}
      </div>

      <TypeSelector value={type} onChange={setType} name={`${uid}-type`} />

      {isDropdown && (
        <div className="space-y-1.5">
          <span className={labelClass}>Options</span>
          <OptionsEditor options={options} onChange={setOptions} disabled={submitting} />
          {optionsMissing && (
            <p className="text-[11px] text-red-600">Add at least one option for the dropdown.</p>
          )}
        </div>
      )}

      <label className="flex h-6 cursor-pointer items-center gap-2 text-sm text-[#3A3E4A]">
        <input
          type="checkbox"
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
          className="h-4 w-4 rounded border-[#D8DAE0] accent-[#0E4D3A]"
        />
        Required field
      </label>

      <div className="flex flex-wrap gap-2 border-t border-[#E5E7EA] pt-4">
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
  isFirst,
  isLast,
  busy,
  onMove,
  onSave,
}: {
  field: ContactFieldDefinition;
  isFirst: boolean;
  isLast: boolean;
  busy: boolean;
  onMove: (dir: -1 | 1) => void;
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

  const moveLabel = `Move ${displayName}`;

  return (
    <li className={`px-4 py-4 ${field.is_active ? "" : "bg-gray-50"}`}>
      <div className="flex items-start gap-3">
        {/* Reorder */}
        <div className="flex flex-col pt-0.5">
          <button
            type="button"
            aria-label={`${moveLabel} up`}
            disabled={busy || isFirst}
            onClick={() => onMove(-1)}
            className={`flex h-6 w-6 items-center justify-center rounded text-gray-400 transition-colors hover:text-gray-700 disabled:opacity-30 ${FOCUS_RING}`}
          >
            <Icon className="h-4 w-4">{icons.up}</Icon>
          </button>
          <button
            type="button"
            aria-label={`${moveLabel} down`}
            disabled={busy || isLast}
            onClick={() => onMove(1)}
            className={`flex h-6 w-6 items-center justify-center rounded text-gray-400 transition-colors hover:text-gray-700 disabled:opacity-30 ${FOCUS_RING}`}
          >
            <Icon className="h-4 w-4">{icons.down}</Icon>
          </button>
        </div>

        {/* Summary */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-sm font-semibold ${field.is_active ? "text-[#1A1C21]" : "text-[#6B7080]"}`}>
              {displayName}
            </span>
            <span className="rounded-full bg-[#EDF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#3B6FE0]">
              {FIELD_TYPE_LABELS[field.field_type as FieldType] ?? field.field_type}
            </span>
            {field.is_required && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                Required
              </span>
            )}
            {!field.is_active && (
              <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                Hidden
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-xs text-[#9AA0AC]">
            <code className="font-mono">{field.field_name}</code>
            {isDropdown && currentOptions.length > 0 && (
              <> · {currentOptions.join(", ")}</>
            )}
          </p>
        </div>

        {/* Actions */}
        {!editing && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={startEdit}
              disabled={busy}
              aria-label={`Edit ${displayName}`}
              className={secondaryButton}
            >
              <Icon className="h-3.5 w-3.5">{icons.pencil}</Icon> Edit
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={`${field.is_active ? "Hide" : "Show"} ${displayName}`}
              onClick={() => void onSave({ is_active: !field.is_active })}
              className={secondaryButton}
            >
              {field.is_active ? "Hide" : "Show"}
            </button>
          </div>
        )}
      </div>

      {/* Inline editor */}
      {editing && (
        <form
          onSubmit={(e) => void save(e)}
          noValidate
          className="ml-9 mt-4 space-y-5 rounded-[12px] border border-[#E5E7EA] bg-[#FAFAFA] p-5"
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
                className={`${inputClass} ${showErrors && !labelTrimmed ? "border-red-400" : ""}`}
              />
              {showErrors && !labelTrimmed && (
                <p className="text-[11px] text-red-600">Enter a display label for this field.</p>
              )}
            </div>
            <label className="flex h-10 cursor-pointer items-center gap-2 text-sm text-[#3A3E4A]">
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
                className="h-4 w-4 rounded border-[#D8DAE0] accent-[#0E4D3A]"
              />
              Required field
            </label>
          </div>

          {isDropdown && (
            <div className="space-y-1.5">
              <span className={labelClass}>Options</span>
              <OptionsEditor options={options} onChange={setOptions} disabled={busy} />
              {showErrors && optionsMissing && (
                <p className="text-[11px] text-red-600">Add at least one option for the dropdown.</p>
              )}
            </div>
          )}

          <p className="text-[11px] text-[#9AA0AC]">
            Key <code className="font-mono">{field.field_name}</code> and type cannot be changed after creation.
          </p>

          <div className="flex flex-wrap gap-2 border-t border-[#E5E7EA] pt-4">
            <button type="submit" disabled={!canSave} className={accentButton}>
              {busy ? "Saving…" : "Save Changes"}
            </button>
            <button type="button" className={secondaryButton} onClick={() => setEditing(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </li>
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
  const { title, subtitle } = PANEL_META[entityType];
  const activeCount = fields.filter((f) => f.is_active).length;

  async function move(index: number, dir: -1 | 1) {
    const field = fields[index];
    const other = fields[index + dir];
    if (!field || !other) return;
    // Swap sort orders. If they are equal, nudge one so the swap sticks.
    const fieldOrder = other.sort_order === field.sort_order ? field.sort_order + dir : other.sort_order;
    await onSave(field.id, { sort_order: fieldOrder });
    await onSave(other.id, { sort_order: field.sort_order });
  }

  return (
    <Panel
      title={title}
      subtitle={subtitle}
      status={<span className="text-xs font-semibold text-[#6B7080]">{activeCount} active</span>}
    >
      <div className="space-y-4">
        <AddFieldForm
          entityType={entityType}
          takenKeys={fields.map((f) => f.field_name)}
          onAdd={onAdd}
        />

        {fields.length === 0 ? (
          <p className="rounded-[10px] border border-dashed border-[#D8DAE0] px-4 py-6 text-center text-sm text-[#6B7080]">
            No fields yet. Add your first field to start collecting this information.
          </p>
        ) : (
          <ul className="divide-y divide-[#F0F0F3] rounded-[12px] border border-[#E5E7EA]">
            {fields.map((field, i) => (
              <FieldRow
                key={field.id}
                field={field}
                isFirst={i === 0}
                isLast={i === fields.length - 1}
                busy={busy}
                onMove={(dir) => void move(i, dir)}
                onSave={(patch) => onSave(field.id, patch)}
              />
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

// ── Root component ────────────────────────────────────────────────────────────

export default function ContactFieldsTab() {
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

  if (loadError) return <ErrorBlock message={loadError} onRetry={() => void load()} />;
  if (!fields) return <Spinner />;

  const panelFields = (et: EntityType) => sortFields(fields.filter((f) => f.entity_type === et));

  return (
    <div className="space-y-5">
      {notice && <Toast message={notice.text} tone={notice.tone} />}
      <FieldPanel entityType="consumer" fields={panelFields("consumer")} busy={busy} onSave={save} onAdd={add} />
      <FieldPanel entityType="partner" fields={panelFields("partner")} busy={busy} onSave={save} onAdd={add} />
      <FieldPanel entityType="dealer" fields={panelFields("dealer")} busy={busy} onSave={save} onAdd={add} />
    </div>
  );
}
