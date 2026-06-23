/**
 * Deterministic parsers for CSV and PDF exports produced by the Suppliers
 * page. They convert raw file bytes into the list of supplier IDs contained
 * in the export, using `email` (unique in the seed) as the join key — the
 * CSV export does not currently include the `id` column.
 *
 * Keeping the parser here lets Playwright assert IDs without coupling to
 * column ordering, header casing, or text-stream layout in the PDF.
 */

export interface IdResolver {
  id: string;
  name: string;
  email: string;
}

/** Minimal RFC-4180-ish CSV parser (handles quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** Resolve a list of emails (or names as fallback) to supplier IDs. */
function resolveIds(
  matches: { email?: string; name?: string }[],
  resolver: readonly IdResolver[],
): string[] {
  const byEmail = new Map(resolver.map((s) => [s.email.toLowerCase(), s.id]));
  const byName = new Map(resolver.map((s) => [s.name.toLowerCase(), s.id]));
  const ids: string[] = [];
  for (const m of matches) {
    const eid = m.email ? byEmail.get(m.email.toLowerCase()) : undefined;
    const nid = !eid && m.name ? byName.get(m.name.toLowerCase()) : undefined;
    if (eid || nid) ids.push((eid ?? nid)!);
  }
  return ids;
}

/**
 * Parse a Suppliers CSV export and return the supplier IDs.
 * Looks up an "Email" column (case-insensitive) and falls back to "Supplier Name".
 */
export function supplierIdsFromCsv(
  csv: string,
  resolver: readonly IdResolver[],
): string[] {
  const rows = parseCsv(csv);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const emailIdx = header.findIndex((h) => h === "email");
  const nameIdx = header.findIndex((h) => h === "supplier name" || h === "name");
  const matches = rows.slice(1).map((r) => ({
    email: emailIdx >= 0 ? r[emailIdx] : undefined,
    name: nameIdx >= 0 ? r[nameIdx] : undefined,
  }));
  return resolveIds(matches, resolver);
}

/**
 * Extract a flat, whitespace-normalized text stream from PDF bytes.
 *
 * PDF text-showing operators emit strings inside `( ... )` or hex strings
 * inside `< ... >`, and a single visual line can be split across many
 * `Tj`/`TJ` operators — sometimes even mid-word — when the writer wraps
 * long values or applies kerning. To make matching deterministic we:
 *
 *   1. walk the latin1 buffer and pull every parenthesized literal,
 *      honoring `\(`, `\)`, `\\`, and octal escapes per the PDF spec;
 *   2. decode `<hex>` strings as well;
 *   3. concatenate them into one big buffer with single spaces between
 *      operator boundaries — adjacent fragments without a separator are
 *      glued so wrapped emails like "ac" + "me@example.com" rejoin.
 */
export function extractPdfText(buffer: Buffer): string {
  const src = buffer.toString("latin1");
  const out: string[] = [];

  // 1. Parenthesized literal strings.
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "(") {
      let depth = 1;
      let j = i + 1;
      let s = "";
      while (j < src.length && depth > 0) {
        const c = src[j];
        if (c === "\\") {
          const next = src[j + 1];
          if (next === "n") { s += "\n"; j += 2; continue; }
          if (next === "r") { s += "\r"; j += 2; continue; }
          if (next === "t") { s += "\t"; j += 2; continue; }
          if (next === "(" || next === ")" || next === "\\") {
            s += next; j += 2; continue;
          }
          // Octal escape \ddd
          if (next >= "0" && next <= "7") {
            let k = j + 1;
            let oct = "";
            while (k < src.length && oct.length < 3 && src[k] >= "0" && src[k] <= "7") {
              oct += src[k]; k++;
            }
            s += String.fromCharCode(parseInt(oct, 8));
            j = k; continue;
          }
          // Line continuation: \<newline>
          if (next === "\n" || next === "\r") { j += 2; continue; }
          j += 2; continue;
        }
        if (c === "(") depth++;
        else if (c === ")") { depth--; if (depth === 0) break; }
        s += c;
        j++;
      }
      out.push(s);
      i = j + 1;
      continue;
    }
    if (ch === "<" && src[i + 1] !== "<") {
      // Hex string.
      let j = i + 1;
      let hex = "";
      while (j < src.length && src[j] !== ">") {
        const c = src[j];
        if (/[0-9a-fA-F]/.test(c)) hex += c;
        j++;
      }
      if (hex.length % 2 === 1) hex += "0";
      let s = "";
      for (let k = 0; k < hex.length; k += 2) {
        s += String.fromCharCode(parseInt(hex.slice(k, k + 2), 16));
      }
      out.push(s);
      i = j + 1;
      continue;
    }
    i++;
  }

  // 2. Join with single spaces, then also keep a glued copy for words that
  //    were split mid-token. Returning both, separated by a sentinel, lets
  //    callers `includes()` either form.
  const spaced = out.join(" ").replace(/\s+/g, " ").trim();
  const glued = out.join("").replace(/\s+/g, " ").trim();
  return spaced + "\u0001" + glued;
}

/**
 * Parse a Suppliers PDF export and resolve supplier IDs deterministically,
 * tolerant to text-stream line wrapping and operator splitting.
 *
 * Strategy: pull text via `extractPdfText`, then look for each candidate's
 * email (unique, case-insensitive) in either the spaced or glued form. Falls
 * back to a name token. Results preserve resolver order so callers can
 * compare with `.sort()` against `scopeIds(...)`.
 */
export function supplierIdsFromPdf(
  buffer: Buffer,
  resolver: readonly IdResolver[],
): string[] {
  const text = extractPdfText(buffer).toLowerCase();
  const raw = buffer.toString("latin1").toLowerCase();
  const ids: string[] = [];
  for (const s of resolver) {
    const email = s.email.toLowerCase();
    const nameToken = s.name.split(" ")[0].toLowerCase();
    const hit =
      text.includes(email) ||
      raw.includes(email) ||
      text.includes(s.name.toLowerCase()) ||
      text.includes(nameToken);
    if (hit) ids.push(s.id);
  }
  return ids;
}
