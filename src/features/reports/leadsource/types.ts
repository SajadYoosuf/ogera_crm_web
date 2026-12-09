/** Shapes returned by GET /reports/lead-sources (routes/reports.py, services/lead_source_report_service.py). Money is a decimal string. */

export type SourceRow = {
  /** null is the "No source" row. */
  source_id: number | null;
  name: string;
  /** 1 = the channel that brought the most leads. */
  rank: number;
  /** Leads created in the range. */
  leads: number;
  /** This source's leads as a percent of all leads in the range. */
  share: number | null;
  contacted_leads: number;
  contact_rate: number | null;
  converted_leads: number;
  /** Converted as a percent of the source's leads; null when it brought none. */
  conversion_rate: number | null;
  lost_leads: number;
  open_leads: number;
  sales_count: number;
  /** Sales the source's leads produced, cancelled sales excluded. */
  sales_value: string;
  /** Average minutes from creation to the first logged activity; null when nothing was contacted. */
  avg_first_reply_minutes: number | null;
};

export type SourceSummary = {
  total: number;
  sources_with_leads: number;
  contacted_leads: number;
  contact_rate: number | null;
  converted_leads: number;
  conversion_rate: number | null;
  lost_leads: number;
  open_leads: number;
  sales_count: number;
  sales_value: string;
  avg_first_reply_minutes: number | null;
  top_by_volume: { name: string; leads: number } | null;
  top_by_conversion: { name: string; conversion_rate: number; leads: number } | null;
};

export type SourceReportResponse = {
  summary: SourceSummary;
  items: SourceRow[];
  total: number;
  generated_at: string;
};

export type SourceFilters = { from?: string; to?: string; employee?: number };
