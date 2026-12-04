/**
 * Performance API — Phase 1 wraps GET /dashboard/summary and reshapes the response.
 * When GET /analytics/performance (B2) is live, replace the fetch here and update PerformanceData.
 */

import { apiCall } from "@/lib/api/auth";
import type { DashboardSummary } from "@/features/dashboard/api/dashboard";
import type { PerformanceData, PerformancePeriodKey } from "./types";

export async function getPerformanceData(
  token: string,
  period: PerformancePeriodKey,
  assignedTo?: number | null,
  signal?: AbortSignal,
): Promise<PerformanceData> {
  const params = new URLSearchParams({ period });
  if (assignedTo) params.set("assigned_to", String(assignedTo));

  // Phase 1: use the existing dashboard summary endpoint. Swap to /analytics/performance once B2 lands.
  const summary = await apiCall<DashboardSummary>(
    token,
    "GET",
    `/dashboard/summary?${params.toString()}`,
    undefined,
    undefined,
  );

  // Abort support: if already aborted, discard the result.
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  return reshape(summary, period);
}

function reshape(s: DashboardSummary, period: PerformancePeriodKey): PerformanceData {
  return {
    period: { key: period, date_from: s.period.date_from, date_to: s.period.date_to },
    employee: {
      kpis: {
        conversions: s.leads.converted_in_period,
        calls: s.activity.calls,
        connect_rate: s.activity.connect_rate,
        overdue_followups: s.followups.overdue,
      },
      team: s.team
        ? s.team.map((row) => ({
            employee_id: row.employee_id,
            name: row.name,
            role: row.role,
            role_name: row.role_name,
            converted: row.converted,
            calls: row.calls,
            activities: row.activities,
            overdue: row.overdue,
          }))
        : null,
      activity_breakdown: s.activity.by_type,
      calls_dialled: s.activity.calls,
      calls_connected: s.activity.calls_answered,
    },
    business: {
      kpis: {
        new_leads: s.leads.new_in_period,
        converted: s.leads.converted_in_period,
        conversion_rate: s.leads.conversion_rate,
        total_contacts: s.contacts.total,
      },
      funnel: s.leads.by_status,
      sources: s.leads.by_source,
      pipelines: s.contacts.pipelines.map((p) => ({
        type: p.type,
        total: p.total,
        stages: p.stages,
      })),
      trend: s.activity.by_day.map((d) => ({
        date: d.date,
        total: d.total,
        calls: d.calls,
      })),
      trend_days_per_point: s.leads.trend_days_per_point,
    },
  };
}
