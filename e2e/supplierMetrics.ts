import { Page, expect } from "@playwright/test";

/**
 * Single source of truth for reading supplier metrics off the UI.
 * Used by axe / realtime / visual / dashboard-count / reconnect specs
 * so a selector change only updates one place.
 *
 * Notes:
 * - The table is hidden at mobile breakpoints (replaced by `.md:hidden` cards),
 *   so `rowCount` falls back to counting visible supplier card containers.
 * - `activeBadgeCount` matches the small "Active" pill rendered per row/card.
 * - `headerBadgeCount` reads the "X of Y suppliers" badge in the page header
 *   (the value most realtime/dashboard specs care about).
 */

const TABLE_ROW = "table tbody tr";
const MOBILE_CARD = '[data-testid="supplier-card"], .md\\:hidden [role="article"]';
const ACTIVE_PILL = /^Active$/;
const HEADER_BADGE = /(\d+)\s+of\s+(\d+)\s+suppliers/i;

export async function rowCount(page: Page): Promise<number> {
  const tableRows = await page.locator(TABLE_ROW).count();
  if (tableRows > 0) return tableRows;
  return page.locator(MOBILE_CARD).count();
}

export async function activeBadgeCount(page: Page): Promise<number> {
  return page.getByText(ACTIVE_PILL).count();
}

/**
 * Reads the "showing X of Y suppliers" badge. Returns {visible, total} or null
 * if the badge isn't rendered yet (e.g. RoleGate still resolving).
 */
export async function headerCounts(
  page: Page,
): Promise<{ visible: number; total: number } | null> {
  const el = page.getByText(HEADER_BADGE).first();
  if ((await el.count()) === 0) return null;
  const text = (await el.textContent()) ?? "";
  const m = text.match(HEADER_BADGE);
  if (!m) return null;
  return { visible: Number(m[1]), total: Number(m[2]) };
}

/**
 * Polls until `rowCount(page)` equals `expected`. Centralised so we don't
 * sprinkle bespoke `expect.poll` blocks with subtly different timeouts.
 */
export async function expectRowCount(
  page: Page,
  expected: number,
  opts: { timeout?: number; message?: string } = {},
) {
  await expect
    .poll(() => rowCount(page), {
      timeout: opts.timeout ?? 15_000,
      intervals: [250, 500, 1000, 1500],
      message: opts.message ?? `expected ${expected} supplier rows`,
    })
    .toBe(expected);
}

export async function expectHeaderTotal(
  page: Page,
  expected: number,
  opts: { timeout?: number; message?: string } = {},
) {
  await expect
    .poll(async () => (await headerCounts(page))?.total ?? -1, {
      timeout: opts.timeout ?? 15_000,
      intervals: [250, 500, 1000, 1500],
      message: opts.message ?? `expected header total of ${expected} suppliers`,
    })
    .toBe(expected);
}
