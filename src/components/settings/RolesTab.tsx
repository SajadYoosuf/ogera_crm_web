"use client";

import { useCallback, useEffect, useReducer, useState } from "react";
import DeleteDialog from "./DeleteDialog";
import { Lock, Plus } from "lucide-react";
import { RecordPanel } from "@/components/ui/Record";
import { Button, Checkbox, ErrorState, Input, Modal, SegmentedControl, Skeleton, Switch, cn, toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import {
  listRoles,
  getPermissionsCatalog,
  getRolePermissions,
  setRolePermissions,
  createRole,
  deleteRole,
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

const LEVEL_LABELS: Record<Exclude<Level, "custom">, string> = { none: "None", view: "View", edit: "Edit", full: "Full" };

/**
 * The levels that mean something for a resource. A level that would grant the same actions as a lower one
 * is left out: Dashboard can only be read, so it offers None and View, not Edit and Full as well.
 */
function levelsFor(available: string[]): Exclude<Level, "custom">[] {
  const seen = new Set<string>();
  return (["none", "view", "edit", "full"] as const).filter((level) => {
    const actions = actionsForLevel(level, available);
    if (level !== "none" && actions.length === 0) return false;
    const signature = [...actions].sort().join();
    if (seen.has(signature)) return false;
    seen.add(signature);
    return true;
  });
}

function levelFromGranted(granted: string[], available: string[]): Level {
  const held = granted.filter((a) => available.includes(a)).sort().join();
  return levelsFor(available).find((level) => [...actionsForLevel(level, available)].sort().join() === held) ?? "custom";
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
  | { type: "ROLE_CREATED"; role: RoleSummary }
  | { type: "ROLE_DELETED"; id: number };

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
    case "ROLE_DELETED":
      return { ...state, roles: state.roles.filter((r) => r.id !== action.id) };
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

  const [deleting, setDeleting] = useState<RoleSummary | null>(null);
  const [removing, setRemoving] = useState(false);

  /** Returns why the server refused, so the dialog can say so. */
  async function removeRole(role: RoleSummary) {
    if (!token) return "Sign in again before deleting.";
    setRemoving(true);
    try {
      await deleteRole(token, role.id);
      dispatch({ type: "ROLE_DELETED", id: role.id });
      if (state.roles[0]) dispatch({ type: "SELECT_ROLE", id: state.roles[0].id });
      toast.success(`${role.name} deleted.`);
      return null;
    } catch (err: unknown) {
      return err instanceof Error ? err.message : "Could not delete the role.";
    } finally { setRemoving(false); }
  }

  // Derived values
  const selectedRole = state.roles.find((r) => r.id === state.selectedId);
  const effectivePerms = state.dirty ?? (state.rolePerms ? { permissions: state.rolePerms.permissions, data_scope: state.rolePerms.data_scope } : null);
  const isLocked = state.rolePerms ? !state.rolePerms.editable : selectedRole?.slug === "admin";
  const isDirty = !!state.dirty;

  if (state.error) return <ErrorState description={state.error} />;
  if (state.loadingRoles) return <Skeleton className="h-96 w-full" />;

  const groups = [
    { title: "Work areas", rows: state.catalog.filter((m) => m.group === "module" && m.actions.length > 0) },
    { title: "Settings access", rows: state.catalog.filter((m) => m.group === "settings" && m.actions.length > 0) },
  ];
  const scope = effectivePerms?.data_scope ?? state.rolePerms?.data_scope;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card lg:sticky lg:top-[140px]">
        <div className="border-b border-navy-100 p-3">
          <Button variant="primary" className="w-full" onClick={() => dispatch({ type: "SHOW_NEW_ROLE", show: true })} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>New role</Button>
        </div>
        <ul className="max-h-72 overflow-y-auto p-2 lg:max-h-[60vh]">
          {state.roles.map((role) => {
            const active = role.id === state.selectedId;
            return (
              <li key={role.id}>
                <button type="button" onClick={() => handleSelectRole(role.id)} aria-current={active ? "true" : undefined}
                  className={cn("tap flex w-full items-center gap-2 rounded-control px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35", active ? "bg-brand-50" : "hover:bg-navy-50")}>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm font-semibold", active ? "text-brand-700" : "text-navy-900")}>{role.name}</span>
                    <span className="block text-xs text-navy-500">{role.employee_count} {role.employee_count === 1 ? "person" : "people"}{role.is_system ? ", built in" : ""}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="min-w-0 space-y-4">
        {/* Built-in roles stay; one you made can go once nobody holds it. */}
        {selectedRole && !selectedRole.is_system && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-navy-200/70 bg-white px-4 py-2.5 shadow-card">
            <p className="text-sm text-navy-700">
              <strong className="text-navy-900">{selectedRole.name}</strong> is a role you made.
              {selectedRole.employee_count > 0 && ` Move its ${selectedRole.employee_count} ${selectedRole.employee_count === 1 ? "person" : "people"} to another role before deleting it.`}
            </p>
            <Button variant="danger" size="sm" disabled={selectedRole.employee_count > 0} onClick={() => setDeleting(selectedRole)}>Delete role</Button>
          </div>
        )}
        {deleting && <DeleteDialog name={deleting.name} busy={removing} onClose={() => setDeleting(null)} onDelete={() => removeRole(deleting)} />}

        {!selectedRole && <p className="rounded-card border border-dashed border-navy-300 p-10 text-center text-sm text-navy-500">Select a role to configure</p>}

        {selectedRole && isLocked && (
          <p className="flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 px-4 py-4 text-sm text-navy-800">
            <Lock className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
            <span><strong>{selectedRole.name}</strong> always has full access and cannot be edited.</span>
          </p>
        )}

        {state.loadingPerms && <Skeleton className="h-96 w-full" />}

        {selectedRole && !isLocked && state.rolePerms !== null && (
          <>
            <RecordPanel title="Which records they see">
              <div role="radiogroup" aria-label="Record visibility" className="grid gap-2 md:grid-cols-3">
                {SCOPE_OPTIONS.map((opt) => (
                  <button key={opt.value} type="button" role="radio" aria-checked={scope === opt.value} onClick={() => handleScopeChange(opt.value)}
                    className={cn("rounded-control border p-3 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35", scope === opt.value ? "border-brand-600 bg-brand-50" : "border-navy-200 hover:bg-navy-50")}>
                    <span className="block text-sm font-semibold text-navy-900">{opt.label}</span>
                    <span className="block text-[13px] text-navy-500">{opt.description}</span>
                  </button>
                ))}
              </div>
            </RecordPanel>

            <section aria-label="What they can do" className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 px-4 py-3">
                <h3 className="text-sm font-semibold text-navy-900">What they can do</h3>
                <Switch className="items-center gap-2 [&>button]:mt-0" label="Choose single actions" checked={state.showAdvanced} onCheckedChange={() => dispatch({ type: "TOGGLE_ADVANCED" })} />
              </div>
              <div className="grid xl:grid-cols-2 xl:divide-x xl:divide-navy-100">
                {groups.map((group) => group.rows.length > 0 && (
                  <div key={group.title} className="min-w-0">
                    <h4 className="bg-navy-50/70 px-4 py-2 text-[13px] font-semibold text-navy-700">{group.title}</h4>
                    <div className="divide-y divide-navy-100">
                      {group.rows.map((mod) => (
                        <PermissionRow key={mod.resource} mod={mod} effectivePerms={effectivePerms?.permissions ?? []} showAdvanced={state.showAdvanced}
                          onLevelChange={handleLevelChange} onToggleCheckbox={(resource, action) => dispatch({ type: "TOGGLE_CHECKBOX", resource, action })} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {isDirty && (
          <div aria-live="polite" className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-card border border-navy-200 bg-white/95 p-3 shadow-card backdrop-blur">
            {state.saveError && <span role="alert" className="mr-auto text-[13px] text-danger-600">{state.saveError}</span>}
            <span className="text-[13px] text-navy-500">Unsaved changes</span>
            <Button variant="ghost" onClick={handleDiscard} disabled={state.saving}>Discard</Button>
            <Button variant="primary" onClick={handleSave} disabled={state.saving}>{state.saving ? "Saving…" : "Save changes"}</Button>
          </div>
        )}
      </div>

      <Modal open={state.showNewRole} onClose={() => dispatch({ type: "SHOW_NEW_ROLE", show: false })} busy={state.creatingRole} size="sm" title="New role"
        footer={
          <>
            <Button onClick={() => dispatch({ type: "SHOW_NEW_ROLE", show: false })} disabled={state.creatingRole}>Cancel</Button>
            <Button variant="primary" disabled={!state.newRoleName.trim() || state.creatingRole} onClick={() => void handleCreateRole()}>{state.creatingRole ? "Creating…" : "Create"}</Button>
          </>
        }>
        <form onSubmit={(e) => { e.preventDefault(); void handleCreateRole(); }}>
          <Input label="Role name" autoFocus value={state.newRoleName} maxLength={50} error={state.newRoleError ?? undefined}
            onChange={(e) => dispatch({ type: "SET_NEW_ROLE_NAME", name: e.target.value })} />
        </form>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Permission row
// ---------------------------------------------------------------------------

function PermissionRow({ mod, effectivePerms, showAdvanced, onLevelChange, onToggleCheckbox }: {
  mod: PermissionModule;
  effectivePerms: string[];
  showAdvanced: boolean;
  onLevelChange: (resource: string, level: Exclude<Level, "custom">) => void;
  onToggleCheckbox: (resource: string, action: string) => void;
}) {
  const granted = effectivePerms.filter((p) => p.startsWith(`${mod.resource}:`)).map((p) => p.split(":")[1]);
  const level = levelFromGranted(granted, mod.actions);

  return (
    <div className="px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="min-w-0 text-sm font-medium text-navy-900">
          {mod.label}
          {level === "custom" && <span className="ml-2 text-xs font-normal text-info-600">Custom</span>}
        </span>
        {!showAdvanced && (
          <SegmentedControl label={`Permission level for ${mod.label}`} value={level === "custom" ? "" : level}
            onValueChange={(v) => v && onLevelChange(mod.resource, v as Exclude<Level, "custom">)}
            options={levelsFor(mod.actions).map((value) => ({ value, label: LEVEL_LABELS[value] }))} />
        )}
      </div>
      {showAdvanced && (
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {mod.actions.map((action) => (
            <Checkbox key={action} label={<span className="capitalize">{action.replace(/_/g, " ")}</span>}
              checked={effectivePerms.includes(`${mod.resource}:${action}`)} onCheckedChange={() => onToggleCheckbox(mod.resource, action)} />
          ))}
        </div>
      )}
      {!showAdvanced && level === "custom" && <p className="mt-1 text-xs text-navy-500">{granted.map((a) => a.replace(/_/g, " ")).join(", ")}</p>}
    </div>
  );
}
