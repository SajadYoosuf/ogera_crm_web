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
import ContactFieldsTab from "@/components/settings/ContactFieldsTab";
import ProductFieldsList from "./ProductFieldsList";

type FieldsList = "contact" | "product";

export default function ProductsFieldsSettingsTab() {
  const { user, token } = useAuth();
  const [fieldsList, setFieldsList] = useState<FieldsList>("contact");

  // The Settings menu already hides this tab from staff; this check keeps the content gated too.
  if (!isHeadRole(user?.role)) return null;

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Field list" className="inline-flex flex-wrap gap-1 rounded-[10px] border border-[#E5E7EA] bg-white p-1">
        {([
          { key: "contact", label: "Contact" },
          { key: "product", label: "Product" },
        ] as const).map((opt) => {
          const selected = opt.key === fieldsList;
          return (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setFieldsList(opt.key)}
              className={`h-8 rounded-[7px] px-3.5 text-[13px] font-semibold transition-colors ${
                selected ? "bg-[#0E4D3A] text-white" : "text-[#3A3E4A] hover:bg-[#F3F3F5]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {fieldsList === "contact" && <ContactFieldsTab />}
      {fieldsList === "product" && <ProductFieldsList token={token ?? ""} />}
    </div>
  );
}
