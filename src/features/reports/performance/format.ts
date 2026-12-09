/** "33.3%" for a rate, "—" when there was nothing to divide. */
export const rate = (value: number | null | undefined): string => (value == null ? "—" : `${value}%`);
