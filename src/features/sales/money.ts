/**
 * Money for the new-sale form. Amounts are held as whole paise (integers) while the user types and
 * calculates, so totals never drift. The API receives 2-place strings (see types.ts Money).
 */

/** Parses a typed amount ("1,250.5") to paise. Blank or invalid input gives null. */
export function toPaise(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const text = String(input).replace(/,/g, "").trim();
  if (text === "") return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

/** Paise to a 2-place string for the API, e.g. 64998 -> "649.98". */
export function fromPaise(paise: number): string {
  return (paise / 100).toFixed(2);
}

/** Quantity × price for one line, rounded to paise. */
export function linePaise(quantity: string, unitPrice: string): number {
  const qty = Number(quantity);
  const price = toPaise(unitPrice) ?? 0;
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  return Math.round(qty * price);
}

/** Strips spaces, dashes, dots and brackets as the user types, keeping digits and a leading +. */
export function normalisePhoneInput(raw: string): string {
  return raw.replace(/[\s\-().]/g, "");
}

/** Digits only, for counting (a phone is 7 to 15 digits). */
export function phoneDigits(raw: string): string {
  return raw.replace(/\D/g, "");
}
