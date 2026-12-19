/** Colour ramp for stage charts: the Ogera green fading to a pale green, so earlier stages read as the heavier ones. */
const FROM = [14, 122, 79];
const TO = [182, 223, 198];

export type StageColour = { background: string; text: string };

/** One colour per stage, darkest first. `lastNavy` paints the final stage navy (a "Won" end point). */
export function stageColours(count: number, lastNavy = false): StageColour[] {
  return Array.from({ length: count }, (_, i) => {
    if (lastNavy && count > 2 && i === count - 1) return { background: "#1B3B5A", text: "#FFFFFF" };
    const span = lastNavy && count > 2 ? count - 1 : count;
    const t = span <= 1 ? 0 : i / (span - 1);
    const [r, g, b] = FROM.map((from, k) => Math.round(from + (TO[k] - from) * t));
    // White text on the darker half of the ramp, dark green on the lighter half (both pass 4.5:1).
    return { background: `rgb(${r} ${g} ${b})`, text: t < 0.55 ? "#FFFFFF" : "#073B27" };
  });
}
