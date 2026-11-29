import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { requireSeededAdmin } from './db-fixtures';

// The short tracking code of a chip order (29/11/2026) on the DB, against a
// throwaway database (WA_TEST_DATABASE_URL), never prod: the column's default
// gives EVERY new order row a code — whichever way the row is written — in
// the right shape and unlike any other; the public form's save returns it;
// the tracking view is found by it (in any case), and by nothing that is not
// a code. Fixtures: one numeric apartment far from the seed and orders named
// by this run, removed by their exact ids.
const TEST_URL = process.env.WA_TEST_DATABASE_URL;
const d = describe.skipIf(!TEST_URL);

let pool: Pool;

vi.mock('@/lib/db', () => ({
  getDbPool: () => pool,
  query: (text: string, params?: unknown[]) => pool.query(text, params),
  queryOne: async (text: string, params?: unknown[]) => (await pool.query(text, params)).rows[0] ?? null,
  withTransaction: async (fn: (c: PoolClient) => Promise<unknown>) => {
    const c = await pool.connect();
    try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
    catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
  },
}));

const db = await import('@/lib/db/chipOrders');
const { SHORT_CODE_ALPHABET, normalizeShortCode } = await import('@/lib/chipOrders/shortCode');
const { DEFAULT_CHIP_ORDER_SETTINGS } = await import('@/lib/chipOrders/model');

const tag = String(Date.now()).slice(-6);
const APT = `993${tag}1`;
const CODE_RE = new RegExp(`^[${SHORT_CODE_ALPHABET}]{10}$`);
// What the table asks of an order of the public page (its CHECKs).
const PHONE = '+972539300001';
const EMAIL = 'short-code@example.test';
const ADDRESS = 'הרצל 1 חיפה';
const made = { contacts: [] as string[], orders: [] as string[] };

/** An order row written by plain SQL, naming no short code — as a seed, the
 *  reception and the extras order of the order window write theirs. */
async function insertBare(n: number): Promise<{ id: string; short_code: string }[]> {
  const rows: { id: string; short_code: string }[] = [];
  for (let i = 0; i < n; i++) {
    const r = await pool.query<{ id: string; short_code: string }>(
      `insert into public.chip_orders (full_name, phone_e164, email, address, role, total, tracking_token)
       values ($1, $2, $3, $4, 'owner', 50, $5) returning id, short_code`,
      [`קוד קצר ${tag}-${i}`, PHONE, EMAIL, ADDRESS, randomBytes(32).toString('base64url')],
    );
    made.orders.push(r.rows[0]!.id);
    rows.push(r.rows[0]!);
  }
  return rows;
}

d('the short tracking code of a chip order, on the DB', () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_URL });
    pool.on('error', () => {});
    await requireSeededAdmin(pool);
    const c = await pool.query<{ id: string }>(
      `insert into public.contacts (apartment_number, owner_name, owner_phone) values ($1, 'בעלים של קוד קצר', '0539300001') returning id`,
      [APT],
    );
    made.contacts.push(c.rows[0]!.id);
  });

  afterAll(async () => {
    if (!pool) return;
    for (const id of made.orders) {
      await pool.query(`delete from public.chip_order_documents where order_id = $1`, [id])
        .catch((e: { code?: string }) => { if (e.code !== '42P01') throw e; });
      await pool.query(`delete from public.audit_log where entity_type = 'chip_order' and entity_id = $1`, [id]);
      await pool.query(`delete from public.chip_orders where id = $1`, [id]);
    }
    for (const id of made.contacts) await pool.query(`delete from public.contacts where id = $1`, [id]);
    await pool.end();
  });

  it('every order row gets a code from the column default: 10 characters, no look-alikes, all different', async () => {
    const rows = await insertBare(40);
    for (const r of rows) expect(r.short_code, r.short_code).toMatch(CODE_RE);
    expect(new Set(rows.map((r) => r.short_code)).size).toBe(rows.length);
    // The generator itself, many times over: the shape never breaks, and the
    // characters are spread over the whole alphabet (each of the 31 appears).
    const drawn = (await pool.query<{ c: string }>(
      `select public.chip_order_new_short_code() as c from generate_series(1, 400)`,
    )).rows.map((r) => r.c);
    for (const c of drawn) expect(c, c).toMatch(CODE_RE);
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(new Set(drawn.join('')).size).toBe(SHORT_CODE_ALPHABET.length);
  });

  it('no order in the table is without a code, and the table refuses a second order with the same one or a malformed one', async () => {
    const without = (await pool.query<{ n: number }>(`select count(*)::int as n from public.chip_orders where short_code is null`)).rows[0]!.n;
    expect(without).toBe(0);
    const [a] = await insertBare(1);
    const again = pool.query(
      `insert into public.chip_orders (full_name, phone_e164, email, address, role, total, tracking_token, short_code)
       values ($1, $2, $3, $4, 'owner', 50, $5, $6)`,
      [`קוד קצר ${tag}-dup`, PHONE, EMAIL, ADDRESS, randomBytes(32).toString('base64url'), a!.short_code],
    );
    await expect(again).rejects.toMatchObject({ code: '23505' });
    for (const bad of ['short', 'K7M2X9PQRT', 'k7m2x9pqr0', 'k7m2x9pqrtt']) {
      const malformed = pool.query(
        `insert into public.chip_orders (full_name, phone_e164, email, address, role, total, tracking_token, short_code)
         values ($1, $2, $3, $4, 'owner', 50, $5, $6)`,
        [`קוד קצר ${tag}-bad`, PHONE, EMAIL, ADDRESS, randomBytes(32).toString('base64url'), bad],
      );
      await expect(malformed, bad).rejects.toMatchObject({ code: '23514' });
    }
  });

  it('the public form’s save returns the order’s code, and saving the order again keeps it', async () => {
    const input = {
      fullName: 'דנה כהן', phoneE164: PHONE, email: EMAIL, address: ADDRESS, role: 'owner' as const,
      termsAccepted: true,
      lines: [{ apartmentNumber: APT, chipsCount: 1, lease: null, leaseEndDate: null }],
    };
    const o = await db.createChipOrder({ ...input, ip: null }, DEFAULT_CHIP_ORDER_SETTINGS);
    made.orders.push(o.id);
    expect(o.shortCode).toMatch(CODE_RE);
    const stored = (await pool.query<{ short_code: string; tracking_token: string }>(
      `select short_code, tracking_token from public.chip_orders where id = $1`, [o.id],
    )).rows[0]!;
    expect(stored.short_code).toBe(o.shortCode);
    // The code is not the token, and is not cut from it.
    expect(stored.tracking_token).toBe(o.trackingToken);
    expect(stored.tracking_token.toLowerCase()).not.toContain(o.shortCode);

    // The message of the order carries this code.
    expect((await db.getOrderForNotify(o.id))?.short_code).toBe(o.shortCode);
    expect(await db.getChipOrderShortCode(o.id)).toBe(o.shortCode);
    expect(await db.getChipOrderShortCode('00000000-0000-4000-8000-000000000000')).toBeNull();
  });

  it('the tracking view is found by the code — in any case — and shows what the long link shows', async () => {
    const [row] = await insertBare(1);
    const token = (await pool.query<{ tracking_token: string }>(`select tracking_token from public.chip_orders where id = $1`, [row!.id])).rows[0]!.tracking_token;
    const byToken = await db.getChipOrderTrackView(token);
    const byCode = await db.getChipOrderTrackViewByCode(row!.short_code);
    expect(byCode).not.toBeNull();
    expect(byCode).toEqual(byToken);
    expect(byCode).toMatchObject({ id: row!.id, status: 'pending_payment' });
    // Only what the page shows: no name, phone, apartment or amount — and no token.
    expect(Object.keys(byCode!).sort()).toEqual(['card_env', 'due_at', 'id', 'invoice_url', 'order_number', 'refund_status', 'reject_reason', 'status']);

    // A link retyped in capitals is the same code.
    const upper = row!.short_code.toUpperCase();
    expect(normalizeShortCode(upper)).toBe(row!.short_code);
    expect(await db.getChipOrderTrackViewByCode(upper)).toEqual(byToken);
    expect(await db.getChipOrderTrackViewByCode(`  ${upper} `)).toEqual(byToken);
  });

  it('a wrong code, a malformed code and a long token find nothing by code; a code finds nothing as a token', async () => {
    const [row] = await insertBare(1);
    const token = (await pool.query<{ tracking_token: string }>(`select tracking_token from public.chip_orders where id = $1`, [row!.id])).rows[0]!.tracking_token;
    // A well-formed code no order holds (drawn until it is not this run's).
    let other = row!.short_code;
    while (other === row!.short_code || (await pool.query(`select 1 from public.chip_orders where short_code = $1`, [other])).rowCount) {
      other = Array.from({ length: 10 }, () => SHORT_CODE_ALPHABET[Math.floor(Math.random() * SHORT_CODE_ALPHABET.length)]).join('');
    }
    expect(await db.getChipOrderTrackViewByCode(other)).toBeNull();
    for (const bad of ['', 'short', `${row!.short_code}x`, row!.short_code.slice(0, 9), "x' or '1'='1", '%', token]) {
      expect(await db.getChipOrderTrackViewByCode(bad), JSON.stringify(bad)).toBeNull();
    }
    // The short code is no credential of the long routes: it is not a token.
    expect(await db.getChipOrderTrackView(row!.short_code)).toBeNull();
  });
});
