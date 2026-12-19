/** "33.3%" for a rate, "—" when there was nothing to divide. */
export const rate = (value: number | null | undefined): string => (value == null ? "—" : `${value}%`);

/** Minutes as a wait: "12 min", "2 h 5 min", "3 d". "—" when no lead was contacted. */
export function waitLabel(minutes: number | null | undefined): string {
  if (minutes == null) return "—";
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) {
    const rest = minutes % 60;
    return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
  }
  return `${Math.round(minutes / 1440)} d`;
}
