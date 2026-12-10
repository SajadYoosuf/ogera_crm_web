import { apiCall } from "@/lib/api/auth";
import { apiPeriodParams } from "@/features/performance-analytics/query";
import type { PeriodQuery } from "@/features/performance-analytics/types";
import type {
  ActivityData, CompareData, DirectoryData, LeaderboardData, PipelineData, RecordsData, SalesData, SummaryData, TargetsData, WorkforceData,
} from "../types";

const BASE = "/employee-analytics";
const withPeriod = (period: PeriodQuery, extra: Record<string, string | number | undefined> = {}) => {
  const params = apiPeriodParams(period);
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  return params.toString();
};

export const getDirectory = (token: string, period: PeriodQuery) => apiCall<DirectoryData>(token, "GET", `${BASE}/directory?${withPeriod(period)}`);
export const getSummary = (token: string, id: number, period: PeriodQuery) => apiCall<SummaryData>(token, "GET", `${BASE}/employees/${id}/summary?${withPeriod(period)}`);
export const getActivity = (token: string, id: number, period: PeriodQuery) => apiCall<ActivityData>(token, "GET", `${BASE}/employees/${id}/activity?${withPeriod(period)}`);
export const getPipeline = (token: string, id: number, period: PeriodQuery) => apiCall<PipelineData>(token, "GET", `${BASE}/employees/${id}/pipeline?${withPeriod(period)}`);
export const getSales = (token: string, id: number, period: PeriodQuery) => apiCall<SalesData>(token, "GET", `${BASE}/employees/${id}/sales?${withPeriod(period)}`);
export const getWorkforce = (token: string, id: number, period: PeriodQuery) => apiCall<WorkforceData>(token, "GET", `${BASE}/employees/${id}/workforce?${withPeriod(period)}`);
export const getRecords = (token: string, id: number, kind: string, period: PeriodQuery, skip: number, limit = 25) =>
  apiCall<RecordsData>(token, "GET", `${BASE}/employees/${id}/records?${withPeriod(period, { kind, skip, limit })}`);
export const getCompare = (token: string, ids: number[], period: PeriodQuery) => apiCall<CompareData>(token, "GET", `${BASE}/compare?${withPeriod(period, { ids: ids.join(",") })}`);
export const getLeaderboard = (token: string, metric: string, period: PeriodQuery) => apiCall<LeaderboardData>(token, "GET", `${BASE}/leaderboard?${withPeriod(period, { metric })}`);
export const getTargets = (token: string, month: string) => apiCall<TargetsData>(token, "GET", `${BASE}/targets?month=${encodeURIComponent(month)}`);
export const saveTargets = (token: string, month: string, rows: { employee_id: number; metric: string; value: string | null }[]) =>
  apiCall<TargetsData & { saved: number }>(token, "PUT", `${BASE}/targets`, { month, rows });
