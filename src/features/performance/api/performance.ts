import { apiCall } from "@/lib/api/auth";
import type { PerformanceData, PerformancePeriodKey } from "./types";

export async function getPerformanceData(
  token: string,
  period: PerformancePeriodKey,
  assignedTo?: number | null,
  signal?: AbortSignal,
): Promise<PerformanceData> {
  const params = new URLSearchParams({ period });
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
