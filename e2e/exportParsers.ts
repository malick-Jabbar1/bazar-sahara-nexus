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
 * Parse a Suppliers PDF export. PDF text streams can split words, so we
 * search the raw latin1 buffer for each candidate email (preferred, unique)
 * or name token and preserve seed/resolver order.
 */
export function supplierIdsFromPdf(
  buffer: Buffer,
  resolver: readonly IdResolver[],
): string[] {
  const ascii = buffer.toString("latin1");
  const ids: string[] = [];
  for (const s of resolver) {
    const emailHit = s.email && ascii.includes(s.email);
    const nameHit = !emailHit && s.name && ascii.includes(s.name.split(" ")[0]);
    if (emailHit || nameHit) ids.push(s.id);
  }
  return ids;
}
