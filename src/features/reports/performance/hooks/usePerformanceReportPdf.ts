"use client";

/** Downloads the Employee Performance Report PDF from GET /api/reports/employee-performance/pdf, which forwards the JWT in a header. */

import { useCallback, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import type { PerformanceFilters } from "../types";

export function usePerformanceReportPdf(labels: { employee: string }) {
  const { token, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = useCallback(async (filters: PerformanceFilters) => {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters.from) params.set("date_from", filters.from);
      if (filters.to) params.set("date_to", filters.to);
      if (filters.employee != null) params.set("assigned_to", String(filters.employee));
      params.set("employee_label", labels.employee);
      params.set("company", user?.company?.name ?? "Ogera CRM");

      const response = await fetch(`/api/reports/employee-performance/pdf?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
        throw new Error(typeof body?.detail === "string" ? body.detail : `PDF request failed (${response.status})`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `employee-performance-${filters.from ?? "all"}_to_${filters.to ?? "all"}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e: unknown) {
      console.error("[Ogera CRM] Performance report PDF failed", e);
      setError("Could not create the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }, [token, user, busy, labels.employee]);

  return { download, busy, error, clearError: () => setError(null) };
}
