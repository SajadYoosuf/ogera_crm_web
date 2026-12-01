"use client";

/**
 * Settings → Products & Fields (admin and manager only; the tab is hidden from other roles, and the server checks every write).
 *
 *   Products  — the product list with add, edit and deactivate (the same table and form as /dashboard/products)
 *   Fields    — Contact (the contact profile fields) and Product (the extra product fields)
 */

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";
import ProductsTable from "@/features/products/components/ProductsTable";
import ContactFieldsTab from "@/components/settings/ContactFieldsTab";
import ProductFieldsList from "./ProductFieldsList";

type Section = "products" | "fields";
type FieldsList = "contact" | "product";

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { key: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-[10px] border border-[#E5E7EA] bg-white p-1">
      {options.map((opt) => {
        const selected = opt.key === value;
        return (
          <button
            key={opt.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(opt.key)}
            className={`h-8 rounded-[7px] px-3.5 text-[13px] font-semibold transition-colors ${
              selected ? "bg-[#0E4D3A] text-white" : "text-[#3A3E4A] hover:bg-[#F3F3F5]"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default function ProductsFieldsSettingsTab() {
  const { user, token } = useAuth();
  const [section, setSection] = useState<Section>("products");
  const [fieldsList, setFieldsList] = useState<FieldsList>("contact");

  // The Settings menu already hides this tab from staff; this check keeps the content gated too.
  if (!isHeadRole(user?.role)) return null;
  const accessToken = token ?? "";

  return (
    <div className="space-y-5">
      <Segmented<Section>
        label="Products and fields"
        value={section}
        onChange={setSection}
        options={[
          { key: "products", label: "Products" },
          { key: "fields", label: "Fields" },
        ]}
      />

      {section === "products" && <ProductsTable token={accessToken} canManage />}

      {section === "fields" && (
        <div className="space-y-5">
          <Segmented<FieldsList>
            label="Field list"
            value={fieldsList}
            onChange={setFieldsList}
            options={[
              { key: "contact", label: "Contact" },
              { key: "product", label: "Product" },
            ]}
          />
          {fieldsList === "contact" && <ContactFieldsTab />}
          {fieldsList === "product" && <ProductFieldsList token={accessToken} />}
        </div>
      )}
    </div>
  );
}
