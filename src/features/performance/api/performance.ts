import { apiCall } from "@/lib/api/auth";
import type { PerformanceData, PerformancePeriodKey } from "./types";

export async function getPerformanceData(
  token: string,
  period: PerformancePeriodKey,
  assignedTo?: number | null,
  signal?: AbortSignal,
  range?: { from: string; to: string } | null,
): Promise<PerformanceData> {
  const params = new URLSearchParams({ period });
  if (period === "custom" && range) {
    params.set("date_from", range.from);
    params.set("date_to", range.to);
  }
  if (assignedTo) params.set("assigned_to", String(assignedTo));

  const data = await apiCall<PerformanceData>(
    token,
    "GET",
    `/analytics/performance?${params.toString()}`,
    undefined,
    undefined,
  );

  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  return data;
}
