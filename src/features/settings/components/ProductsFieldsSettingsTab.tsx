"use client";

/**
 * Settings → Products & Fields (admin and manager only; the tab is hidden from other roles, and the server checks every write).
 *
 * Only the custom fields are managed here:
 *   Contact — the contact profile fields
 *   Product — the extra product fields (product management itself lives at /dashboard/products)
 */

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";
import ContactFieldsTab, { type EntityType } from "@/components/settings/ContactFieldsTab";
import ProductFieldsList from "./ProductFieldsList";
import { SegmentedControl } from "@/components/ui";

type FieldsList = EntityType | "product";

export default function ProductsFieldsSettingsTab() {
  const { user, token } = useAuth();
  const [fieldsList, setFieldsList] = useState<FieldsList>("consumer");

  // The Settings menu already hides this tab from staff; this check keeps the content gated too.
  if (!isHeadRole(user?.role)) return null;

  return (
    <div className="space-y-4">
      {/* One choice: which form the extra fields belong to. */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium text-navy-700">Extra fields on the form for</span>
        <SegmentedControl label="Form" value={fieldsList} onValueChange={(v) => v && setFieldsList(v as FieldsList)}
          options={[{ value: "consumer", label: "Consumers" }, { value: "partner", label: "Partners" }, { value: "dealer", label: "Dealers" }, { value: "product", label: "Products" }]} />
      </div>

      {fieldsList === "product" ? <ProductFieldsList token={token ?? ""} /> : <ContactFieldsTab audience={fieldsList} />}
    </div>
  );
}
