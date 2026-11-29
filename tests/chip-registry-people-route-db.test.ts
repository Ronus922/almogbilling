import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import type { ModulePermission, Role } from '@/lib/permissions/constants';
import type { RegistryPrefill } from '@/lib/chips/registryPrefill';

// GET /api/chips/registry-people (29/11/2026) — what the residents register
// knows about the people of one apartment, for the issue window "הנפקת צ׳יפ" —
// through its route, against a throwaway database (WA_TEST_DATABASE_URL),
// never prod:
//   · chips:edit is enforced ON THE SERVER (the answer carries emails): a user
//     who may only see the chips gets 403, and so does the guard;
//   · a contact id that is no id → 400; an apartment that does not exist → 404;
//   · the people come in the register's order — the apartment's own row first,
//     then the additional people, owners before renters, then the operator —
//     each with a phone and an email as the register holds them; a person with
//     no name is not offered;
//   · a renter's lease end date is taken ONLY from a paid, real order of this
//     apartment whose renter line names the same person: not from an order
//     that was never paid, not from a test order, not from another renter's
//     line, not from another apartment;
//   · the register's one address line, split when its shape allows.
// The session is mocked; the permission check itself is the real hasPermission.
// Numeric fixture apartments far from the seed, removed by exact ids.
const TEST_URL = process.env.WA_TEST_DATABASE_URL;
const d = describe.skipIf(!TEST_URL);

let pool: Pool;

vi.mock('@/lib/db', () => ({
  getDbPool: () => pool,
  query: (text: string, params?: unknown[]) => pool.query(text, params),
  queryOne: async (text: string, params?: unknown[]) => (await pool.query(text, params)).rows[0] ?? null,
}));

const h = vi.hoisted(() => ({
  actor: null as null | { id: string; name: string; role: Role; permissions: ModulePermission[] },
}));
vi.mock('@/lib/auth/actor', async () => {
  const { AuthorizationError } = await import('@/lib/auth/errors');
  const { hasPermission } = await import('@/lib/permissions/check');
  return {
    requirePermission: vi.fn(async (module: string, action: 'view' | 'edit') => {
      if (!h.actor || !hasPermission(h.actor.role, h.actor.permissions, module, action)) {
        throw new AuthorizationError('אין הרשאה לבצע את הפעולה');
      }
      return { ...h.actor, isAuthenticated: true as const };
    }),
  };
});

const { GET } = await import('@/app/api/chips/registry-people/route');

const tag = String(Date.now()).slice(-6);
const APT = `996${tag}7`;
const APT_OTHER = `996${tag}8`;
const APT_BARE = `996${tag}9`;
const made = { contacts: {} as Record<string, string>, orders: [] as string[] };

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });
const israelDay = (days: number) => DAY.format(new Date(Date.now() + days * 86_400_000));

const may = (edit: boolean): ModulePermission[] => [{ module: 'chips', canView: true, canEdit: edit }];
const as = (role: Role, permissions: ModulePermission[]) => { h.actor = { id: 'route-test', name: 'בדיקת מרשם', role, permissions }; };
const call = (contactId: string) => GET(new NextRequest(`http://local/api/chips/registry-people?contact_id=${encodeURIComponent(contactId)}`));

/** A chip order of one apartment with one renter line, straight into the tables. */
async function renterOrder(apt: string, o: {
  status: 'paid' | 'collected' | 'pending_payment'; test?: boolean; name: string; phone: string; leaseEnd: string | null; minutesAgo: number;
}) {
  const paid = o.status !== 'pending_payment';
  const order = (await pool.query<{ id: string }>(
    `insert into public.chip_orders
       (full_name, phone_e164, email, address, role, status, total, tracking_token, paid_at, grow_transaction_id, is_test, phone_verified)
     values ($1, $2, 'renter.route@example.test', 'כתובת 1', 'tenant', $3, 50, $4, $5, $6, $7, true)
     returning id`,
    [o.name, o.phone, o.status, randomBytes(32).toString('base64url'), paid ? new Date() : null,
      paid && !o.test ? `route-test-${tag}-${made.orders.length}` : null, o.test === true],
  )).rows[0]!;
  made.orders.push(order.id);
  const item = (await pool.query<{ id: string }>(
    `insert into public.chip_order_items (order_id, contact_id, apartment_number, chips_count, unit_price, threshold, price_above, line_total, match_status)
     values ($1, $2, $3, 1, 50, 2, 50, 50, 'matched') returning id`,
    [order.id, made.contacts[apt], apt],
  )).rows[0]!;
  await pool.query(
    `insert into public.chip_order_holders (order_id, item_id, position, source, role, full_name, phone, chips_count, lease_end_date, created_at)
     values ($1, $2, 0, 'order', 'tenant', $3, $4, 1, $5, now() - make_interval(mins => $6))`,
    [order.id, item.id, o.name, o.phone, o.leaseEnd, o.minutesAgo],
  );
}

d('GET /api/chips/registry-people', () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_URL });
    pool.on('error', () => {});
    for (const apt of [APT, APT_OTHER, APT_BARE]) {
      made.contacts[apt] = (await pool.query<{ id: string }>(`insert into public.contacts (apartment_number) values ($1) returning id`, [apt])).rows[0]!.id;
    }
    await pool.query(
      `update public.contacts
          set owner_name = '  בעלים ראשון ', owner_phone = '0539302001', owner_email = 'First.Owner@Example.Test',
              tenant_name = 'שוכר ראשון', tenant_phone = '0539302002', tenant_email = null,
              operator_name = 'מפעיל הדירה', operator_phone = '0539302009',
              address = 'הנמל 3, חיפה 3300000'
        where id = $1`,
      [made.contacts[APT]],
    );
    // Additional people, out of order on purpose; one of them has no name.
    await pool.query(
      `insert into public.contact_people (contact_id, role, name, phone, email, is_primary_contact, sort_order) values
         ($1, 'tenant', 'שוכר שני', '0539302004', 'second.renter@example.test', false, 0),
         ($1, 'owner', 'בעלים שלישי', null, null, false, 1),
         ($1, 'owner', 'בעלים שני', '0539302003', 'second.owner@example.test', false, 0),
         ($1, 'tenant', '   ', '0539302005', null, false, 1)`,
      [made.contacts[APT]],
    );
    await pool.query(`update public.contacts set tenant_name = 'שוכר ראשון', tenant_phone = '0539302002', address = 'בלי פסיק 7' where id = $1`, [made.contacts[APT_OTHER]]);

    const far = israelDay(200);
    // The first renter: an OLDER paid order (the same phone, written +972…) and a
    // NEWER one — the newer line wins. An unpaid one and a test one, newer
    // still, prove nothing.
    await renterOrder(APT, { status: 'collected', name: 'שוכר ראשון', phone: '+972539302002', leaseEnd: israelDay(30), minutesAgo: 300 });
    await renterOrder(APT, { status: 'paid', name: 'שם אחר בהזמנה', phone: '+972539302002', leaseEnd: far, minutesAgo: 200 });
    await renterOrder(APT, { status: 'pending_payment', name: 'שוכר ראשון', phone: '+972539302002', leaseEnd: israelDay(999), minutesAgo: 20 });
    await renterOrder(APT, { status: 'paid', test: true, name: 'שוכר ראשון', phone: '+972539302002', leaseEnd: israelDay(888), minutesAgo: 10 });
    // A renter the register does not know: his lease is nobody else's.
    await renterOrder(APT, { status: 'paid', name: 'שוכר זר', phone: '+972539302077', leaseEnd: israelDay(777), minutesAgo: 5 });
    // The second renter is found by his NAME (the order gave another phone).
    await renterOrder(APT, { status: 'paid', name: 'שוכר שני', phone: '+972539302088', leaseEnd: israelDay(60), minutesAgo: 100 });
    // Another apartment's renter of the same name and phone: not this apartment's lease.
    await renterOrder(APT_OTHER, { status: 'paid', name: 'שוכר ראשון', phone: '+972539302002', leaseEnd: israelDay(555), minutesAgo: 1 });
  });

  afterAll(async () => {
    if (!pool) return;
    for (const id of made.orders) await pool.query(`delete from public.chip_orders where id = $1`, [id]);
    for (const id of Object.values(made.contacts)) await pool.query(`delete from public.contacts where id = $1`, [id]);
    await pool.end();
  });

  it('needs chips:edit — seeing the chips is not enough, and the guard is refused', async () => {
    as('manager', may(false));
    expect((await call(made.contacts[APT]!)).status).toBe(403);
    as('viewer', may(false));
    expect((await call(made.contacts[APT]!)).status).toBe(403);
    as('guard', may(true));
    expect((await call(made.contacts[APT]!)).status).toBe(403);
    h.actor = null;
    expect((await call(made.contacts[APT]!)).status).toBe(403);
  });

  it('a contact id that is no id → 400; an apartment that does not exist → 404', async () => {
    as('manager', may(true));
    const bad = await call('not-an-id');
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: 'invalid_contact_id' });
    expect((await call('')).status).toBe(400);
    const gone = await call('00000000-0000-4000-8000-000000000000');
    expect(gone.status).toBe(404);
  });

  it('the people in the register\'s order, with what it holds of each; a renter\'s lease from his own paid order only; the address split', async () => {
    as('manager', may(true));
    const res = await call(made.contacts[APT]!);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = (await res.json()) as RegistryPrefill;
    expect(body.contact_id).toBe(made.contacts[APT]);
    expect(body.address).toEqual({ street: 'הנמל 3', city: 'חיפה', zip: '3300000' });
    expect(body.people.map((p) => ({ role: p.role, name: p.name, phone: p.phone, email: p.email, lease_end_date: p.lease_end_date }))).toEqual([
      { role: 'owner', name: 'בעלים ראשון', phone: '0539302001', email: 'first.owner@example.test', lease_end_date: null },
      { role: 'owner', name: 'בעלים שני', phone: '0539302003', email: 'second.owner@example.test', lease_end_date: null },
      { role: 'owner', name: 'בעלים שלישי', phone: null, email: null, lease_end_date: null },
      // The newest PAID line of the same phone (the order writes it +972…, under another name).
      { role: 'tenant', name: 'שוכר ראשון', phone: '0539302002', email: null, lease_end_date: israelDay(200) },
      // By his name.
      { role: 'tenant', name: 'שוכר שני', phone: '0539302004', email: 'second.renter@example.test', lease_end_date: israelDay(60) },
      { role: 'operator', name: 'מפעיל הדירה', phone: '0539302009', email: null, lease_end_date: null },
    ]);
    // The ids: the apartment's own row by role, the additional people by their row.
    expect(body.people[0]!.id).toBe('owner:0');
    expect(body.people[3]!.id).toBe('tenant:0');
    expect(body.people[5]!.id).toBe('operator:0');
    expect(new Set(body.people.map((p) => p.id)).size).toBe(6);
  });

  it('an apartment with one renter and an address of another shape; an apartment with nobody', async () => {
    as('admin', []);
    const other = (await (await call(made.contacts[APT_OTHER]!)).json()) as RegistryPrefill;
    expect(other.address).toEqual({ street: 'בלי פסיק 7', city: '', zip: '' });
    expect(other.people).toEqual([
      { id: 'tenant:0', role: 'tenant', name: 'שוכר ראשון', phone: '0539302002', email: null, lease_end_date: israelDay(555) },
    ]);
    const bare = (await (await call(made.contacts[APT_BARE]!)).json()) as RegistryPrefill;
    expect(bare).toEqual({ contact_id: made.contacts[APT_BARE], address: null, people: [] });
  });
});
