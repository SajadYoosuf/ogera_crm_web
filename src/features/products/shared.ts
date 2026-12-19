import { useCallback, useEffect, useState } from "react";
import { errorText } from "@/components/settings/ui";
import { useAuth } from "@/context/AuthContext";
import { listProductFields, type ProductFieldDefinition } from "@/features/settings/api/fields";
import { useCanDo } from "@/hooks/usePermission";
import { isHeadRole } from "@/lib/shared/roles";
import { getProduct, type Product } from "./api/products";

/** A custom product field's value as people read it. */
export function fieldValue(type: string, value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  if (type === "boolean") return value === true ? "Yes" : "No";
  if (type === "number" && typeof value === "number") return value.toLocaleString("en-IN");
  return String(value);
}

/** Admin and manager may add and change products. The server checks every write too. */
export function useCanManageProducts(): boolean {
  const { user } = useAuth();
  const can = useCanDo();
  return isHeadRole(user?.role) && can("products", "create");
}

/** One product and the active custom fields that describe it. Pass null to load only the fields (new product). */
export function useProduct(id: number | null) {
  const { token } = useAuth();
  const [state, setState] = useState<{ product: Product | null; fields: ProductFieldDefinition[] } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      id === null ? Promise.resolve(null) : getProduct(token, id),
      listProductFields(token).catch(() => [] as ProductFieldDefinition[]),
    ])
      .then(([product, fields]) => { if (!cancelled) { setState({ product, fields }); setError(""); } })
      .catch((caught) => { if (!cancelled) setError(errorText(caught, "Could not open the product.")); });
    return () => { cancelled = true; };
  }, [token, id, attempt]);

  const setProduct = useCallback((product: Product) => setState((prev) => (prev ? { ...prev, product } : prev)), []);
  return { token, product: state?.product ?? null, fields: state?.fields ?? [], ready: state !== null, error, setProduct, retry: () => setAttempt((n) => n + 1) };
}
