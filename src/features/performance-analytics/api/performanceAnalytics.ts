import { apiCall } from "@/lib/api/auth";
import { apiPeriodParams } from "../query";
import type { OverviewData, PeriodQuery, ScorecardData } from "../types";

const BASE = "/performance-analytics";

export function getOverview(token: string, period: PeriodQuery): Promise<OverviewData> {
  return apiCall<OverviewData>(token, "GET", `${BASE}/overview?${apiPeriodParams(period)}`);
}

export function getScorecard(token: string, employeeId: number, period: PeriodQuery): Promise<ScorecardData> {
  return apiCall<ScorecardData>(token, "GET", `${BASE}/employees/${employeeId}/scorecard?${apiPeriodParams(period)}`);
}

export function getMyScorecard(token: string, period: PeriodQuery): Promise<ScorecardData> {
  return apiCall<ScorecardData>(token, "GET", `${BASE}/me?${apiPeriodParams(period)}`);
}
