/**
 * Read phone numbers from a CSV or pasted text. One person per line: "98765 43210" or "Asha, 98765 43210".
 * If the first line is a header (it says phone, mobile, number, name...) the columns are found by name; otherwise the
 * column with the longest run of digits is the number and a text column next to it is the name.
 */

export type NumberRow = { phone: string; name: string };

export type ParsedNumbers = {
  rows: NumberRow[];
  /** Lines that had no usable number (fewer than 10 digits). */
  skipped: number;
  /** Same number seen again; the server keeps one copy. */
  duplicates: number;
};

const digits = (s: string) => s.replace(/\D/g, "");

/** Split one line on a comma, semicolon or tab, keeping "quoted, text" together. */
function cells(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "," || ch === ";" || ch === "\t")) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseNumbers(text: string): ParsedNumbers {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows: NumberRow[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  let duplicates = 0;
  let phoneCol = -1;
  let nameCol = -1;

  if (lines.length > 0) {
    const head = cells(lines[0]).map((c) => c.toLowerCase());
    const isHeader = head.length > 0 && head.every((c) => digits(c).length < 6) && head.some((c) => /phone|mobile|number|whatsapp|contact|name/.test(c));
    if (isHeader) {
      phoneCol = head.findIndex((c) => /phone|mobile|number|whatsapp/.test(c));
      nameCol = head.findIndex((c) => /name/.test(c));
      lines.shift();
    }
  }

  for (const line of lines) {
    const parts = cells(line);
    let p = phoneCol;
    if (p < 0 || p >= parts.length) {
      // Find the cell with the most digits.
      p = parts.reduce((best, c, i) => (digits(c).length > digits(parts[best] ?? "").length ? i : best), 0);
    }
    const number = digits(parts[p] ?? "");
    if (number.length < 10) { skipped += 1; continue; }
    const key = number.slice(-10);
    if (seen.has(key)) { duplicates += 1; continue; }
    seen.add(key);
    const nameCell = nameCol >= 0 ? parts[nameCol] : parts.find((c, i) => i !== p && /[A-Za-z]/.test(c));
    rows.push({ phone: number, name: (nameCell ?? "").slice(0, 150) });
  }
  return { rows, skipped, duplicates };
}
