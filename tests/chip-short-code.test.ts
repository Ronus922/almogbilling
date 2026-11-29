import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// The short tracking link of a chip order (29/11/2026): /t/<code>. The code is
// made by the database (the default of chip_orders.short_code); this file
// locks the SHAPE the app reads it in, the link the messages carry, and that
// the migration and the app agree on the alphabet.

vi.mock('@/lib/config', () => ({ appUrl: () => 'https://almog-haifa.co.il' }));

const { SHORT_CODE_ALPHABET, SHORT_CODE_LENGTH, normalizeShortCode, chipOrderShortPath } = await import('@/lib/chipOrders/shortCode');
const { chipOrderTrackUrl } = await import('@/lib/chipOrders/trackUrl');

const CODE = 'k7m2x9pqrt';

describe('the short code of a chip order', () => {
  it('is 10 characters of an alphabet with no look-alikes', () => {
    expect(SHORT_CODE_LENGTH).toBe(10);
    expect(SHORT_CODE_ALPHABET).toHaveLength(31);
    expect(new Set(SHORT_CODE_ALPHABET).size).toBe(31);
    // No 0 / o, no 1 / i / l — in either case; lower case and digits only.
    for (const ch of ['0', 'o', 'O', '1', 'i', 'I', 'l', 'L']) expect(SHORT_CODE_ALPHABET).not.toContain(ch);
    expect(SHORT_CODE_ALPHABET).toMatch(/^[2-9a-z]+$/);
  });

  it('reads a code as it arrives in a link: trimmed, in any case', () => {
    expect(normalizeShortCode(CODE)).toBe(CODE);
    expect(normalizeShortCode(CODE.toUpperCase())).toBe(CODE);
    expect(normalizeShortCode(`  ${CODE}\n`)).toBe(CODE);
    expect(normalizeShortCode('K7m2X9pQrT')).toBe(CODE);
  });

  it('refuses whatever cannot be a code', () => {
    for (const bad of [
      '', ' ', 'k7m2x9pqr', 'k7m2x9pqrtt', // 9 and 11 characters
      'k7m2x9pqr0', 'k7m2x9pqr1', 'k7m2x9pqri', 'k7m2x9pqrl', 'k7m2x9pqro', // a look-alike
      'k7m2x9pq-t', 'k7m2x9pq_t', 'k7m2x9pq/t', 'k7m2 x9pqr', 'קוד-מעקב-1', '%27%20or%201',
      'a'.repeat(43), // the long token is not a code
    ]) {
      expect(normalizeShortCode(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(normalizeShortCode(null)).toBeNull();
    expect(normalizeShortCode(undefined)).toBeNull();
  });

  it('builds the link of the messages: the site, /t/ and the code — nothing else', () => {
    expect(chipOrderShortPath(CODE)).toBe('/t/k7m2x9pqrt');
    const url = chipOrderTrackUrl(CODE);
    expect(url).toBe('https://almog-haifa.co.il/t/k7m2x9pqrt');
    expect(url).not.toContain('chip-order/track');
    // The whole point: short enough for one line of a WhatsApp message.
    expect(url.length).toBeLessThanOrEqual(40);
  });

  it('the migration makes codes of the same alphabet and length, and checks them', () => {
    const sql = readFileSync(path.resolve(__dirname, '../db/migrations/20261129090000_chip_order_short_code.sql'), 'utf8');
    expect(sql).toContain(`alphabet constant text := '${SHORT_CODE_ALPHABET}'`);
    expect(sql).toContain(`check (short_code ~ '^[${SHORT_CODE_ALPHABET}]{${SHORT_CODE_LENGTH}}$')`);
    expect(sql).toContain(`length(code) < ${SHORT_CODE_LENGTH}`);
    // 31 characters: a byte is used only below 248 (= 8 × 31), so each is equally likely.
    expect(sql).toContain('b < 248');
    expect(sql).toContain(`(b % ${SHORT_CODE_ALPHABET.length}) + 1`);
    expect(sql).toContain('create unique index chip_orders_short_code_uniq');
  });
});
