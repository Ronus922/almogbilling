// The short tracking code of a chip order (29/11/2026): /t/<code> opens the
// public tracking page. The code itself is made in the database — the default
// of chip_orders.short_code (chip_order_new_short_code(), migration
// 20261129090000) — so every way an order is written gets one. This module is
// the shape of a code, for whoever READS one: the /t route and the tests.
//
// Pure — no server-only import: the page and a unit test both load it.

/** The characters a code is made of: digits and lower-case letters with no
 *  look-alikes — no 0 / o, no 1 / i / l. The same string as the migration's. */
export const SHORT_CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

export const SHORT_CODE_LENGTH = 10;

const SHORT_CODE_RE = new RegExp(`^[${SHORT_CODE_ALPHABET}]{${SHORT_CODE_LENGTH}}$`);

/**
 * A code as it arrived in a URL → the code as it is stored, or null when it
 * cannot be one. Codes are stored in lower case; a link that was retyped in
 * capitals (or that a mail client upper-cased) is the same code.
 */
export function normalizeShortCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toLowerCase();
  return SHORT_CODE_RE.test(code) ? code : null;
}

/** The path of the short tracking link — the site's address goes before it. */
export function chipOrderShortPath(code: string): string {
  return `/t/${code}`;
}
