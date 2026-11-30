"use client";

/**
 * Settings tabs for the company's own lists: Branches, Lead sources and Districts.
 * Each one is CatalogListTab wired to its API. Admin and manager can add, rename and turn items on or off;
 * the server enforces the rules for delete and for locked items.
 */

import CatalogListTab, { type CatalogItem } from "./CatalogListTab";
import {
  createBranch,
  createEnum,
  createLeadSource,
  deleteBranch,
  deleteEnum,
  listAllBranches,
  listAllEnums,
  listAllLeadSources,
  updateBranch,
  updateEnum,
  updateLeadSource,
} from "@/lib/api/settings";

export function BranchesTab() {
  return (
    <CatalogListTab
      title="Branches"
      subtitle="Office branches. Employees and contacts pick one from this list."
      noun="branch"
      maxLength={100}
      load={async (token) =>
        (await listAllBranches(token)).map((b): CatalogItem => ({
          id: b.id, label: b.name, hint: b.code, is_active: b.is_active, locked: false,
        }))
      }
      create={(token, name) => createBranch(token, name)}
      rename={(token, id, name) => updateBranch(token, id, { name })}
      setActive={(token, id, active) => updateBranch(token, id, { is_active: active })}
      remove={(token, id) => deleteBranch(token, id)}
    />
  );
}

export function LeadSourcesTab() {
  return (
    <CatalogListTab
      title="Lead sources"
      subtitle="Where leads come from. Field Visit is used by the mobile app and cannot be turned off."
      noun="lead source"
      maxLength={60}
      load={async (token) =>
        (await listAllLeadSources(token)).map((s): CatalogItem => ({
          id: s.id, label: s.name, is_active: s.is_active, locked: s.locked, usage: s.usage_count,
        }))
      }
      create={(token, name) => createLeadSource(token, name)}
      rename={(token, id, name) => updateLeadSource(token, id, { name })}
      setActive={(token, id, active) => updateLeadSource(token, id, { is_active: active })}
    />
  );
}

export function DistrictsTab() {
  return (
    <CatalogListTab
      title="Districts"
      subtitle="Districts offered when someone enters an address."
      noun="district"
      maxLength={60}
      load={async (token) =>
        ((await listAllEnums(token)).district ?? []).map((d): CatalogItem => ({
          id: d.id, label: d.label, is_active: d.is_active, locked: d.locked, usage: d.usage_count,
        }))
      }
      create={(token, name) => createEnum(token, "district", name)}
      rename={(token, id, name) => updateEnum(token, "district", id, { label: name })}
      setActive={(token, id, active) => updateEnum(token, "district", id, { is_active: active })}
      remove={(token, id) => deleteEnum(token, "district", id)}
    />
  );
}
