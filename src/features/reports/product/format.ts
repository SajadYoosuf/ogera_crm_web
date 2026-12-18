/** "33.3%" for a rate, "—" when there was nothing to divide. */
export const rate = (value: number | null | undefined): string => (value == null ? "—" : `${value}%`);

/** "Material: Steel · Size: 1000L", or "" when the product has no variant choices. */
export const variantText = (variants: { label: string; value: string }[]): string => variants.map((v) => `${v.label}: ${v.value}`).join(" · ");
