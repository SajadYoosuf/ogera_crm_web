import { apiCall } from "./auth";

export type StaffState = "moving" | "idle" | "connection_lost";

export type LiveStaff = {
  userId: number;
  name: string;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  recordedAt: string | null;
  state: StaffState;
  colorIndex: number;
  onDuty?: boolean;
  /** Set when a checked-in person's location stopped arriving (UTC). */
  missingSince?: string | null;
};

export type RoutePoint = { latitude: number; longitude: number; recordedAt: string; state: string };

export type TimelineEvent = {
  type: "contact_added" | "lead_added" | "field_visit" | "activity";
  timestamp: string;
  label: string;
  lat: number | null;
  lng: number | null;
  entity_id: number;
  entity_type: "contact" | "lead";
};

export type DayTimeline = { route: RoutePoint[]; events: TimelineEvent[] };

export const listLiveStaff = (token: string) =>
  apiCall<LiveStaff[]>(token, "GET", "/staff/locations/live");

export const getDayTimeline = (token: string, userId: number, date: string) =>
  apiCall<DayTimeline>(token, "GET", `/staff/locations/day-timeline?userId=${userId}&date=${encodeURIComponent(date)}`);
