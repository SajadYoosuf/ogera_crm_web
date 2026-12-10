"use client";

import { fieldInput, primaryButton, rowButton, rowPrimaryButton } from "./ui";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listRoles,
  getPermissionsCatalog,
  getRolePermissions,
  setRolePermissions,
  createRole,
  type RoleSummary,
  type PermissionModule,
  type RolePermissions,
} from "@/lib/api/settings";

// ---------------------------------------------------------------------------
// Level logic
// ---------------------------------------------------------------------------

type Level = "none" | "view" | "edit" | "full" | "custom";

function actionsForLevel(level: Exclude<Level, "custom">, available: string[]): string[] {
  if (level === "none") return [];
  if (level === "full") return [...available];
  if (level === "view") return available.includes("read") ? ["read"] : [];
  // edit = read + create + update
  if (level === "edit") {
    return ["read", "create", "update"].filter((a) => available.includes(a));
  }
  return [];
}

function levelFromGranted(granted: string[], available: string[]): Level {
  if (granted.length === 0) return "none";
  if (available.length === 0) return "none";
  const hasAll = available.every((a) => granted.includes(a));
  if (hasAll) return "full";
  const viewSet = actionsForLevel("view", available);
  if (viewSet.length > 0 && viewSet.every((a) => granted.includes(a)) && granted.filter((a) => available.includes(a)).length === viewSet.length) return "view";
  const editSet = actionsForLevel("edit", available);
  if (editSet.length > 0 && editSet.every((a) => granted.includes(a)) && granted.filter((a) => available.includes(a)).length === editSet.length) return "edit";
  return "custom";
}

function displayLevel(level: Level): string {
  if (level === "none") return "None";
  if (level === "view") return "View";
  if (level === "edit") return "Edit";
  if (level === "full") return "Full";
  return "Custom";
}

// ---------------------------------------------------------------------------
// Level pill radio button
// ---------------------------------------------------------------------------

type LevelOption = { value: Exclude<Level, "custom">; label: string; color: string; activeBg: string; activeText: string };

const LEVEL_OPTIONS: LevelOption[] = [
  { value: "none", label: "None", color: "border-navy-200 text-navy-500", activeBg: "bg-navy-200", activeText: "text-navy-700" },
  { value: "view", label: "View", color: "border-info-50 text-info-600", activeBg: "bg-info-50", activeText: "text-info-600" },
  { value: "edit", label: "Edit", color: "border-warning-50 text-warning-600", activeBg: "bg-warning-50", activeText: "text-warning-600" },
  { value: "full", label: "Full", color: "border-brand-100 text-brand-800", activeBg: "bg-brand-100", activeText: "text-brand-800" },
];

function LevelPills({
  resource,
  available,
  current,
  onChange,
  disabled,
}: {
  resource: string;
  available: string[];
  current: Level;
  onChange: (resource: string, level: Exclude<Level, "custom">) => void;
  disabled: boolean;
}) {
  const opts = available.length === 0
    ? [LEVEL_OPTIONS[0]]
    : available.includes("read") || available.length > 0
    ? LEVEL_OPTIONS.filter((o) => {
        if (o.value === "none") return true;
        if (o.value === "view") return available.includes("read");
        if (o.value === "edit") return actionsForLevel("edit", available).length > 0;
        if (o.value === "full") return true;
        return false;
      })
    : LEVEL_OPTIONS;

  return (
    <div className="flex gap-1" role="radiogroup" aria-label={`Permission level for ${resource}`}>
      {opts.map((opt) => {
        const isActive = current === opt.value || (current === "custom" && opt.value === "full");
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            disabled={disabled}
            onClick={() => !disabled && onChange(resource, opt.value)}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 ${
              disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"
            } ${isActive ? `${opt.activeBg} ${opt.activeText} border-transparent` : `border-navy-200 bg-white text-navy-500 hover:border-navy-300`}`}
          >
            {opt.label}
          </button>
        );
      })}
      {current === "custom" && (
        <span className="rounded-full border border-info-50 bg-info-50 px-2.5 py-0.5 text-[11px] font-semibold text-info-600">
          Custom
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Data scope
// ---------------------------------------------------------------------------

const SCOPE_OPTIONS = [
  { value: "own", label: "Own records", description: "Only records they created or are assigned to" },
  { value: "team", label: "Team records", description: "Their own plus their direct reports'" },
  { value: "all", label: "All records", description: "Every record in the company" },
];

// ---------------------------------------------------------------------------
// State management
// ---------------------------------------------------------------------------

type DirtyState = { permissions: string[]; data_scope: string } | null;

type State = {
  roles: RoleSummary[];
  catalog: PermissionModule[];
  dataScopes: string[];
  selectedId: number | null;
  rolePerms: RolePermissions | null;
  dirty: DirtyState;
  loadingRoles: boolean;
  loadingPerms: boolean;
  saving: boolean;
  error: string | null;
  saveError: string | null;
  showAdvanced: boolean;
  showNewRole: boolean;
  newRoleName: string;
  newRoleError: string | null;
  creatingRole: boolean;
};

type Action =
  | { type: "SET_ROLES"; roles: RoleSummary[] }
  | { type: "SET_CATALOG"; modules: PermissionModule[]; dataScopes: string[] }
  | { type: "SET_ROLE_PERMS"; perms: RolePermissions }
  | { type: "SELECT_ROLE"; id: number }
  | { type: "SET_LEVEL"; resource: string; level: Exclude<Level, "custom">; available: string[] }
  | { type: "SET_SCOPE"; scope: string }
  | { type: "DISCARD" }
  | { type: "SET_SAVING"; saving: boolean }
  | { type: "SAVE_SUCCESS"; perms: RolePermissions }
  | { type: "SET_ERROR"; error: string | null }
  | { type: "SET_SAVE_ERROR"; error: string | null }
  | { type: "TOGGLE_ADVANCED" }
  | { type: "TOGGLE_CHECKBOX"; resource: string; action: string }
  | { type: "SHOW_NEW_ROLE"; show: boolean }
  | { type: "SET_NEW_ROLE_NAME"; name: string }
  | { type: "SET_CREATING"; creating: boolean }
  | { type: "SET_NEW_ROLE_ERROR"; error: string | null }
  | { type: "ROLE_CREATED"; role: RoleSummary };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "SET_ROLES":
      return { ...state, roles: action.roles, loadingRoles: false };
    case "SET_CATALOG":
      return { ...state, catalog: action.modules, dataScopes: action.dataScopes };
    case "SELECT_ROLE":
      return { ...state, selectedId: action.id, dirty: null, loadingPerms: true, rolePerms: null, saveError: null };
    case "SET_ROLE_PERMS":
      return { ...state, rolePerms: action.perms, loadingPerms: false };
    case "SET_LEVEL": {
      const base = state.dirty ?? (state.rolePerms ? { permissions: [...state.rolePerms.permissions], data_scope: state.rolePerms.data_scope } : null);
      if (!base) return state;
      const newActions = actionsForLevel(action.level, action.available);
      // Remove all existing actions for this resource, add the new ones
      const without = base.permissions.filter((p) => !p.startsWith(`${action.resource}:`));
      const added = newActions.map((a) => `${action.resource}:${a}`);
      return { ...state, dirty: { ...base, permissions: [...without, ...added] } };
    }
    case "SET_SCOPE": {
      const base = state.dirty ?? (state.rolePerms ? { permissions: [...state.rolePerms.permissions], data_scope: state.rolePerms.data_scope } : null);
      if (!base) return state;
      return { ...state, dirty: { ...base, data_scope: action.scope } };
    }
    case "TOGGLE_CHECKBOX": {
      const base = state.dirty ?? (state.rolePerms ? { permissions: [...state.rolePerms.permissions], data_scope: state.rolePerms.data_scope } : null);
      if (!base) return state;
      const key = `${action.resource}:${action.action}`;
      const has = base.permissions.includes(key);
      const updated = has ? base.permissions.filter((p) => p !== key) : [...base.permissions, key];
      return { ...state, dirty: { ...base, permissions: updated } };
    }
    case "DISCARD":
      return { ...state, dirty: null, saveError: null };
    case "SET_SAVING":
      return { ...state, saving: action.saving };
    case "SAVE_SUCCESS": {
      return { ...state, saving: false, dirty: null, rolePerms: action.perms, saveError: null };
    }
    case "SET_ERROR":
      return { ...state, error: action.error, loadingRoles: false };
    case "SET_SAVE_ERROR":
      return { ...state, saveError: action.error, saving: false };
    case "TOGGLE_ADVANCED":
      return { ...state, showAdvanced: !state.showAdvanced };
    case "SHOW_NEW_ROLE":
      return { ...state, showNewRole: action.show, newRoleName: "", newRoleError: null };
    case "SET_NEW_ROLE_NAME":
      return { ...state, newRoleName: action.name };
    case "SET_CREATING":
      return { ...state, creatingRole: action.creating };
    case "SET_NEW_ROLE_ERROR":
      return { ...state, newRoleError: action.error, creatingRole: false };
    case "ROLE_CREATED":
      return { ...state, roles: [...state.roles, action.role], showNewRole: false, creatingRole: false, newRoleName: "" };
    default:
      return state;
  }
}

const initialState: State = {
  roles: [],
  catalog: [],
  dataScopes: [],
  selectedId: null,
  rolePerms: null,
  dirty: null,
  loadingRoles: true,
  loadingPerms: false,
  saving: false,
  error: null,
  saveError: null,
  showAdvanced: false,
  showNewRole: false,
  newRoleName: "",
  newRoleError: null,
  creatingRole: false,
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function RolesTab() {
  const { token } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  const newRoleInputRef = useRef<HTMLInputElement>(null);

  // Load roles + catalog on mount
  useEffect(() => {
    if (!token) return;
    Promise.all([
      listRoles(token),
      getPermissionsCatalog(token),
    ])
      .then(([rolesResult, catalog]) => {
        dispatch({ type: "SET_ROLES", roles: rolesResult.items });
        dispatch({ type: "SET_CATALOG", modules: catalog.modules, dataScopes: catalog.data_scopes });
        if (rolesResult.items.length > 0) {
          dispatch({ type: "SELECT_ROLE", id: rolesResult.items[0].id });
        }
      })
      .catch((err) => dispatch({ type: "SET_ERROR", error: err?.message ?? "Failed to load roles" }));
  }, [token]);

  // Load role permissions when selected role changes
  useEffect(() => {
    if (!token || state.selectedId === null) return;
    getRolePermissions(token, state.selectedId)
      .then((perms) => dispatch({ type: "SET_ROLE_PERMS", perms }))
      .catch(() => {/* silent — editable flag will just stay unknown */});
  }, [token, state.selectedId]);

  // Focus the new-role input when it opens
  useEffect(() => {
    if (state.showNewRole) setTimeout(() => newRoleInputRef.current?.focus(), 50);
  }, [state.showNewRole]);

  const handleSelectRole = useCallback((id: number) => {
    dispatch({ type: "SELECT_ROLE", id });
  }, []);

  const handleLevelChange = useCallback((resource: string, level: Exclude<Level, "custom">) => {
    const mod = state.catalog.find((m) => m.resource === resource);
    dispatch({ type: "SET_LEVEL", resource, level, available: mod?.actions ?? [] });
  }, [state.catalog]);

  const handleScopeChange = useCallback((scope: string) => {
    dispatch({ type: "SET_SCOPE", scope });
  }, []);

  const handleSave = useCallback(async () => {
    if (!token || !state.dirty || state.selectedId === null) return;
    dispatch({ type: "SET_SAVING", saving: true });
    try {
      const perms = await setRolePermissions(token, state.selectedId, {
        permissions: state.dirty.permissions,
        data_scope: state.dirty.data_scope,
      });
      dispatch({ type: "SAVE_SUCCESS", perms });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Save failed";
      dispatch({ type: "SET_SAVE_ERROR", error: msg });
    }
  }, [token, state.dirty, state.selectedId]);

  const handleDiscard = useCallback(() => dispatch({ type: "DISCARD" }), []);

  const handleCreateRole = useCallback(async () => {
    if (!token || !state.newRoleName.trim()) return;
    dispatch({ type: "SET_CREATING", creating: true });
    try {
      const created = await createRole(token, { name: state.newRoleName.trim() });
      dispatch({ type: "ROLE_CREATED", role: created });
      dispatch({ type: "SELECT_ROLE", id: created.id });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create role";
      dispatch({ type: "SET_NEW_ROLE_ERROR", error: msg });
    }
  }, [token, state.newRoleName]);

  // Derived values
  const selectedRole = state.roles.find((r) => r.id === state.selectedId);
  const effectivePerms = state.dirty ?? (state.rolePerms ? { permissions: state.rolePerms.permissions, data_scope: state.rolePerms.data_scope } : null);
  const isLocked = state.rolePerms ? !state.rolePerms.editable : selectedRole?.slug === "admin";
  const isDirty = !!state.dirty;

  if (state.error) {
    return (
      <div className="rounded-xl border border-danger-50 bg-danger-50 px-5 py-4 text-sm text-danger-700">
        {state.error}
      </div>
    );
  }

  if (state.loadingRoles) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 animate-pulse rounded-xl bg-navy-100" />
        ))}
      </div>
    );
  }

  // Separate catalog into modules and settings groups
  const moduleRows = state.catalog.filter((m) => m.group === "module");
  const settingsRows = state.catalog.filter((m) => m.group === "settings");

  return (
    <div className="flex min-h-0 flex-col gap-4 lg:flex-row lg:gap-5">
      {/* ---- Left: role list ---- */}
      <aside className="lg:w-52 lg:shrink-0">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[13px] font-medium text-navy-600">Roles</span>
          <button
            type="button"
            onClick={() => dispatch({ type: "SHOW_NEW_ROLE", show: !state.showNewRole })}
            className="tap-square grid size-8 place-items-center rounded-lg text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            aria-label="New role"
            title="Create a new role"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>

        {/* New role form */}
        {state.showNewRole && (
          <div className="mb-3 rounded-xl border border-brand-100 bg-brand-50 p-3">
            <input
              ref={newRoleInputRef}
              type="text"
              value={state.newRoleName}
              onChange={(e) => dispatch({ type: "SET_NEW_ROLE_NAME", name: e.target.value })}
              onKeyDown={(e) => { if (e.key === "Enter") handleCreateRole(); if (e.key === "Escape") dispatch({ type: "SHOW_NEW_ROLE", show: false }); }}
              placeholder="Role name"
              className={fieldInput}
              maxLength={50}
            />
            {state.newRoleError && <p className="mt-1 text-[11px] text-danger-600">{state.newRoleError}</p>}
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={handleCreateRole}
                disabled={!state.newRoleName.trim() || state.creatingRole}
                className={`${rowPrimaryButton} flex-1`}
              >
                {state.creatingRole ? "Creating…" : "Create"}
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "SHOW_NEW_ROLE", show: false })}
                className={rowButton}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <ul className="flex flex-col gap-1" role="list">
          {state.roles.map((role) => {
            const isActive = role.id === state.selectedId;
            return (
              <li key={role.id}>
                <button
                  type="button"
                  onClick={() => handleSelectRole(role.id)}
                  aria-current={isActive ? "true" : undefined}
                  className={`tap group relative flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${
                    isActive ? "bg-white text-navy-900 shadow-xs ring-1 ring-navy-200/80" : "text-navy-600 hover:bg-white/70 hover:text-navy-900"
                  }`}
                >
                  {isActive && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brand-600" />}
                  <span className="flex-1 truncate text-[13px] font-semibold">{role.name}</span>
                  {role.is_system && (
                    <span className="shrink-0 text-[11px] text-navy-500">Built in</span>
                  )}
                  <span className="shrink-0 rounded-full bg-navy-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-navy-600" title={`${role.employee_count} employees`}>
                    {role.employee_count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* ---- Right: permissions panel ---- */}
      <div className="min-w-0 flex-1">
        {!selectedRole && (
          <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-navy-300 text-sm text-navy-500">
            Select a role to configure
          </div>
        )}

        {selectedRole && (
          <div className="flex flex-col gap-4">
            {/* Locked admin banner */}
            {isLocked && (
              <div className="flex items-center gap-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3">
                <svg className="h-4 w-4 shrink-0 text-success-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <p className="text-[13px] text-brand-800">
                  <span className="font-semibold">{selectedRole.name}</span> always has full access and cannot be edited.
                </p>
              </div>
            )}

            {/* Data scope */}
            {!isLocked && (
              <section className="rounded-2xl border border-navy-200 bg-white p-4">
                <h3 className="mb-3 text-[13px] font-semibold text-navy-900">Record visibility</h3>
                <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
                  {SCOPE_OPTIONS.map((opt) => {
                    const isChecked = (effectivePerms?.data_scope ?? state.rolePerms?.data_scope) === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex flex-1 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                          isChecked
                            ? "border-brand-600 bg-brand-50"
                            : "border-navy-200 bg-white hover:border-brand-100"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`scope-${selectedRole.id}`}
                          value={opt.value}
                          checked={isChecked}
                          onChange={() => handleScopeChange(opt.value)}
                          className="mt-0.5 h-3.5 w-3.5 accent-brand-700"
                        />
                        <span className="flex flex-col gap-0.5">
                          <span className={`text-[13px] font-semibold ${isChecked ? "text-brand-700" : "text-navy-900"}`}>{opt.label}</span>
                          <span className="text-[11.5px] text-navy-500">{opt.description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Permissions matrix */}
            {!isLocked && state.rolePerms !== null && (
              <section className="rounded-2xl border border-navy-200 bg-white">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-navy-200 px-4 py-3">
                  <h3 className="text-[13px] font-semibold text-navy-900">Module permissions</h3>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "TOGGLE_ADVANCED" })}
                    className="text-[11.5px] font-medium text-brand-700 hover:underline focus-visible:outline-none"
                  >
                    {state.showAdvanced ? "Simple view" : "Advanced"}
                  </button>
                </div>

                {/* Module rows */}
                <div className="divide-y divide-navy-50">
                  {moduleRows.length > 0 && (
                    <>
                      <div className="px-4 py-2">
                        <span className="text-[13px] font-medium text-navy-700">Work areas</span>
                      </div>
                      {moduleRows.map((mod) => (
                        <PermissionRow
                          key={mod.resource}
                          mod={mod}
                          effectivePerms={effectivePerms?.permissions ?? []}
                          showAdvanced={state.showAdvanced}
                          onLevelChange={handleLevelChange}
                          onToggleCheckbox={(resource, action) => dispatch({ type: "TOGGLE_CHECKBOX", resource, action })}
                          disabled={false}
                        />
                      ))}
                    </>
                  )}

                  {settingsRows.length > 0 && (
                    <>
                      <div className="px-4 py-2 pt-3">
                        <span className="text-[13px] font-medium text-navy-700">Settings access</span>
                      </div>
                      {settingsRows.map((mod) => (
                        <PermissionRow
                          key={mod.resource}
                          mod={mod}
                          effectivePerms={effectivePerms?.permissions ?? []}
                          showAdvanced={state.showAdvanced}
                          onLevelChange={handleLevelChange}
                          onToggleCheckbox={(resource, action) => dispatch({ type: "TOGGLE_CHECKBOX", resource, action })}
                          disabled={false}
                        />
                      ))}
                    </>
                  )}
                </div>
              </section>
            )}

            {state.loadingPerms && (
              <div className="flex flex-col gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-9 animate-pulse rounded-xl bg-navy-100" />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ---- Bottom save bar (sticky) ---- */}
      {isDirty && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-4"
          aria-live="polite"
        >
          <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-navy-200 bg-white px-5 py-3 shadow-lg">
            {state.saveError && (
              <span className="text-[12px] text-danger-600">{state.saveError}</span>
            )}
            <span className="text-[13px] text-navy-500">Unsaved changes</span>
            <button
              type="button"
              onClick={handleDiscard}
              disabled={state.saving}
              className="rounded-lg border border-navy-200 px-4 py-1.5 text-[13px] font-semibold text-navy-700 hover:bg-navy-50 disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={state.saving}
              className={primaryButton}
            >
              {state.saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Permission row
// ---------------------------------------------------------------------------

function PermissionRow({
  mod,
  effectivePerms,
  showAdvanced,
  onLevelChange,
  onToggleCheckbox,
  disabled,
}: {
  mod: PermissionModule;
  effectivePerms: string[];
  showAdvanced: boolean;
  onLevelChange: (resource: string, level: Exclude<Level, "custom">) => void;
  onToggleCheckbox: (resource: string, action: string) => void;
  disabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const granted = effectivePerms.filter((p) => p.startsWith(`${mod.resource}:`)).map((p) => p.split(":")[1]);
  const level = levelFromGranted(granted, mod.actions);

  if (mod.actions.length === 0) return null;

  return (
    <div className="px-4 py-2.5">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-navy-900">{mod.label}</span>
        <LevelPills
          resource={mod.resource}
          available={mod.actions}
          current={level}
          onChange={onLevelChange}
          disabled={disabled}
        />
        {showAdvanced && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? "Hide detail" : "Show detail"}
            className="ml-1 rounded p-0.5 text-navy-500 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-600"
          >
            <svg className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        )}
      </div>

      {/* Advanced checkboxes */}
      {showAdvanced && expanded && (
        <div className="mt-2 ml-0 flex flex-wrap gap-x-4 gap-y-1.5 rounded-xl bg-navy-50 px-3 py-2.5">
          {mod.actions.map((action) => {
            const key = `${mod.resource}:${action}`;
            const checked = effectivePerms.includes(key);
            return (
              <label key={action} className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onToggleCheckbox(mod.resource, action)}
                  className="h-3.5 w-3.5 rounded accent-brand-700"
                />
                <span className="text-[12px] text-navy-700 capitalize">{action.replace(/_/g, " ")}</span>
              </label>
            );
          })}
        </div>
      )}

      {/* Summary of current grants */}
      {!showAdvanced && level === "custom" && (
        <p className="mt-0.5 text-[11px] text-navy-500">
          {granted.map((a) => a.replace(/_/g, " ")).join(", ")}
        </p>
      )}
    </div>
  );
}
