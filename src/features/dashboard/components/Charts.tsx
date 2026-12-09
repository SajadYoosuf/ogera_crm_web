"use client";

/**
 * The dashboard and Performance pages import their charts from here. The charts themselves live in
 * src/components/ui/charts, so every screen draws them the same way.
 */
export { BarList, ColumnChart, niceMax, type BarItem as Bar, type ChartSeries as Series, type ChartPoint as ColumnPoint } from "@/components/ui/charts";

/** Series colours: green first, navy second (the shared chart palette). */
export const SERIES_GREEN = "#0E7A4F";
export const SERIES_NAVY = "#1B3B5A";
