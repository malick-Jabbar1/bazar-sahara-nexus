import { describe, it, expect } from "vitest";
import { extractPdfText, supplierIdsFromPdf, parseCsv } from "./exportParsers";

/**
 * Tricky PDF text-layout fixtures. We hand-craft minimal PDF-like byte
 * sequences so we can deterministically assert the parser still finds the
 * supplier emails even when:
 *   - a word is split across two `Tj` operators (line wrap)
 *   - characters are emitted as hex strings
 *   - octal/escape sequences appear inside a literal string
 *   - the email straddles a newline / TJ array boundary
 */

const RESOLVER = [
  { id: "s1", name: "Acme Pharma", email: "acme@example.com" },
  { id: "s2", name: "Beta Medical", email: "beta@example.com" },
  { id: "s3", name: "Gamma Devices", email: "gamma@example.com" },
];

function pdfFrom(body: string): Buffer {
  // Wrap a body of operators in something that looks enough like a PDF for
  // our parser — it only scans for `(...)` and `<...>` strings.
  return Buffer.from(`%PDF-1.4\n${body}\n%%EOF`, "latin1");
}

describe("parseCsv", () => {
  it("handles quoted fields with embedded commas and quotes", () => {
    const rows = parseCsv(`name,email\n"Acme, Inc","a@b.com"\n"He said ""hi""","c@d.com"`);
    expect(rows).toEqual([
      ["name", "email"],
      ["Acme, Inc", "a@b.com"],
      [`He said "hi"`, "c@d.com"],
    ]);
  });

  it("handles CRLF and trailing newline", () => {
    const rows = parseCsv("a,b\r\n1,2\r\n");
    expect(rows).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("extractPdfText", () => {
  it("rejoins a word split across two Tj operators", () => {
    const pdf = pdfFrom("BT (ac) Tj (me@example.com) Tj ET");
    const text = extractPdfText(pdf);
    // Glued form (after the sentinel) must reconstruct the email.
    expect(text).toContain("acme@example.com");
  });

  it("decodes hex strings", () => {
    // hex for "beta@example.com"
    const hex = Buffer.from("beta@example.com", "latin1").toString("hex");
    const pdf = pdfFrom(`BT <${hex}> Tj ET`);
    expect(extractPdfText(pdf)).toContain("beta@example.com");
  });

  it("handles escape sequences and parentheses inside literals", () => {
    const pdf = pdfFrom(`BT (gamma@example.com \\(VIP\\)) Tj ET`);
    expect(extractPdfText(pdf)).toContain("gamma@example.com (VIP)");
  });

  it("handles octal escape sequences", () => {
    // \101 = 'A'
    const pdf = pdfFrom(`BT (\\101cme) Tj ET`);
    expect(extractPdfText(pdf)).toContain("Acme");
  });

  it("handles TJ array fragments split across newlines", () => {
    const pdf = pdfFrom("BT\n(ac)Tj\n(me@example.com)Tj\nET");
    expect(extractPdfText(pdf)).toContain("acme@example.com");
  });
});

describe("supplierIdsFromPdf (tricky layouts)", () => {
  it("finds IDs when emails are wrapped across operators", () => {
    const pdf = pdfFrom(`
      BT (Acme Pharma) Tj (ac) Tj (me@example.com) Tj ET
      BT (Beta Medical) Tj (beta@) Tj (example.com) Tj ET
    `);
    const ids = supplierIdsFromPdf(pdf, RESOLVER).sort();
    expect(ids).toEqual(["s1", "s2"]);
  });

  it("finds IDs when emails are in hex strings", () => {
    const hex = Buffer.from("gamma@example.com", "latin1").toString("hex");
    const pdf = pdfFrom(`BT <${hex}> Tj ET`);
    expect(supplierIdsFromPdf(pdf, RESOLVER)).toEqual(["s3"]);
  });

  it("does not return IDs for suppliers absent from the PDF", () => {
    const pdf = pdfFrom(`BT (acme@example.com) Tj ET`);
    expect(supplierIdsFromPdf(pdf, RESOLVER)).toEqual(["s1"]);
  });

  it("falls back to the name token when the email is missing", () => {
    const pdf = pdfFrom(`BT (Beta Medical Co.) Tj ET`);
    expect(supplierIdsFromPdf(pdf, RESOLVER)).toEqual(["s2"]);
  });
});
