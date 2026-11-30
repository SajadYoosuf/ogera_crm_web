"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listEnum } from "@/lib/api/settings";

/**
 * Active district names from Settings → Districts (GET /settings/enums/district, any signed-in user).
 * Empty until the list loads. Nothing is hardcoded: each company keeps its own list.
 */
export function useDistrictNames(): string[] {
  const { token } = useAuth();
  const [names, setNames] = useState<string[]>([]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listEnum(token, "district")
      .then((items) => { if (!cancelled) setNames(items.map((item) => item.label)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token]);

  return names;
}
