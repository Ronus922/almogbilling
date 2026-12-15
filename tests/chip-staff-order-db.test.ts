import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { Pool, type PoolClient } from 'pg';
import type { ModulePermission, Role } from '@/lib/permissions/constants';
import { requireSeededAdmin } from './db-fixtures';

// Chip orders placed in the office, and the pickup choice at the end of an
// issuance (15/12/2026, Ronen — sections B, C and P) — on a throwaway database
// (WA_TEST_DATABASE_URL), never prod. Two halves:
//   · the DB layer — the office order (cash / Bllink), its completion in its
//     window (EXACTLY the ordered quantity, "נאסף" / "מוכן לאיסוף"), the paid
//     save of "הנפק צ׳יפ" with the same choice, the guard against issuing onto
//     a waiting office order any other way, "ביטול וזיכוי" of the new states,
//     and the "ready" message of a reception order;
//   · the ROUTES, called for real with a mocked session (the permission check
//     itself is the real hasPermission): a clerk holding ONLY the order-only
//     permission places an order and reads the list — and is refused 403 at
//     every step past it (the order window, chip numbers, "הנפק צ׳יפ",
//     "מוכן לאיסוף", "נאסף", the guard's hand-over).
// Numeric fixture apartments far from the seed; every row removed by its id.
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

// after() runs once the answer went out — here it is only recorded.
const afterQueue: (() => unknown)[] = [];
vi.mock('next/server', async (orig) => ({
  ...(await orig<typeof import('next/server')>()),
  after: (fn: () => unknown) => { afterQueue.push(fn); },
}));
// The "ready" message is checked against the real module below; the routes'
// own call to it is recorded here.
const notifyChipOrder = vi.fn<(orderId: string, kind: string) => Promise<undefined>>(async () => undefined);
vi.mock('@/lib/chipOrders/notify', async (orig) => ({
  ...(await orig<typeof import('@/lib/chipOrders/notify')>()),
  notifyChipOrder: (orderId: string, kind: string) => notifyChipOrder(orderId, kind),
}));
// "צ׳יפ חדש הונפק" to the admins, and the Morning queue's turn — not this file's business.
vi.mock('@/services/notifications', () => ({ createNotification: vi.fn(async () => undefined) }));
vi.mock('@/lib/chipOrders/documents', async (orig) => ({
  ...(await orig<typeof import('@/lib/chipOrders/documents')>()),
  processDueDocuments: vi.fn(async () => ({ claimed: 0, issued: 0, retried: 0, failed: 0, postponed: 0, idle: null })),
}));

const h = vi.hoisted(() => ({
  actor: null as null | { id: string; username: string; full_name: string; role: Role; permissions: ModulePermission[] },
}));
vi.mock('@/lib/auth/actor', async () => {
  const { AuthorizationError } = await import('@/lib/auth/errors');
  const { hasPermission, canHandOverChips } = await import('@/lib/permissions/check');
  const { isElevatedRole } = await import('@/lib/permissions/constants');
  const me = () => ({ ...h.actor!, isAuthenticated: true as const });
  const deny = () => { throw new AuthorizationError('אין הרשאה לבצע את הפעולה'); };
  return {
    requirePermission: vi.fn(async (module: string, action: 'view' | 'edit') =>
      (h.actor && hasPermission(h.actor.role, h.actor.permissions, module, action) ? me() : deny())),
    requireAnyPermission: vi.fn(async (checks: ReadonlyArray<{ module: string; action: 'view' | 'edit' }>) =>
      (h.actor && checks.some((c) => hasPermission(h.actor!.role, h.actor!.permissions, c.module, c.action)) ? me() : deny())),
    requireAdmin: vi.fn(async () => (h.actor && isElevatedRole(h.actor.role) ? me() : deny())),
    requireChipPickup: vi.fn(async () => (h.actor && canHandOverChips(h.actor.role) ? me() : deny())),
  };
});

const staff = await import('@/lib/db/chipStaffOrder');
const win = await import('@/lib/db/chipOrderWindow');
const reception = await import('@/lib/db/chipReception');
const orders = await import('@/lib/db/chipOrders');
const cancel = await import('@/lib/db/chipReceptionCancel');
const pickup = await import('@/lib/db/chipPickup');
const realNotify = await vi.importActual<typeof import('@/lib/chipOrders/notify')>('@/lib/chipOrders/notify');
const { EMPTY_RECEPTION_ORDERER } = await import('@/lib/chipOrders/reception');
const ordersRoute = await import('@/app/api/chip-orders/route');
const formRoute = await import('@/app/api/chip-orders/staff-form/route');
const holdersRoute = await import('@/app/api/chip-orders/[id]/holders/route');
const readyRoute = await import('@/app/api/chip-orders/[id]/ready/route');
const collectedRoute = await import('@/app/api/chip-orders/[id]/collected/route');
const itemRoute = await import('@/app/api/chip-orders/items/[itemId]/route');
const chipsRoute = await import('@/app/api/chips/route');
const handoverRoute = await import('@/app/api/chip-pickup/[id]/handover/route');

const tag = String(Date.now()).slice(-6);
const apt = { cash: `997${tag}1`, bllink: `997${tag}2`, route: `997${tag}3`, direct: `997${tag}4`, edge: `997${tag}5` };
const ids: Record<string, string> = {};
const madeContacts: string[] = [];
const num = (n: number) => `S${tag}${n}`;
let admin: { id: string; name: string };
let PRICE = 50;

const one = async <T extends Record<string, unknown>>(sql: string, params: unknown[]) => (await pool.query<T>(sql, params)).rows[0] as T;
const orderRow = (id: string) => one<{
  source: string; staff_order: boolean; status: string; payment_method: string; payment_recorded_by: string; payment_recorded_by_name: string;
  paid_at: Date | null; due_at: Date | null; ready_at: Date | null; collected_at: Date | null; total: number; full_name: string; phone_e164: string | null;
  email: string | null; address: string | null; role: string; is_test: boolean;
}>(`select source, staff_order, status, payment_method, payment_recorded_by, payment_recorded_by_name, paid_at, due_at, ready_at, collected_at,
          total::float8 as total, full_name, phone_e164, email, address, role, is_test
     from public.chip_orders where id = $1`, [id]);
const chipsOfOrder = async (orderId: string) => (await pool.query<{ chip_number: string; status: string }>(
  `select c.chip_number, c.status from public.chips c join public.chip_order_items i on i.id = c.order_item_id
    where i.order_id = $1 order by c.chip_number`, [orderId])).rows;
const documentsOf = async (orderId: string) => (await pool.query(
  `select kind, payment_method, amount::float8 as amount, status from public.chip_order_documents where order_id = $1 order by created_at`, [orderId])).rows;
const trailOf = async (orderId: string) => (await pool.query<{ action: string; actor_user_id: string; metadata: Record<string, unknown> }>(
  `select action, actor_user_id, metadata from public.audit_log where entity_type = 'chip_order' and entity_id = $1 order by created_at, action`,
  [orderId])).rows;
/** The window as it is stored — the one holder block of an office order, and its line. */
async function windowOf(itemId: string) {
  const w = await win.getChipOrderWindow(itemId);
  if (!w) throw new Error('no window');
  return w;
}
const numbers = (from: number, n: number) => Array.from({ length: n }, (_, k) => ({ number: num(from + k), chip_type: 'physical' as const }));
async function complete(itemId: string, newChips: ReturnType<typeof numbers>, pickupChoice: 'collected' | 'ready' | null) {
  const w = await windowOf(itemId);
  const holder = w.holders[0]!;
  return win.saveChipOrderWindow(
    w.order.id,
    {
      holders: [{ id: holder.id, item_id: holder.item_id, role: holder.role, full_name: holder.full_name, phone: holder.phone, email: holder.email, new_chips: newChips }],
      pickup: pickupChoice,
    },
    admin,
    PRICE,
  );
}

const as = (role: Role, permissions: ModulePermission[]) => {
  h.actor = { id: admin.id, username: 'staff-order-test', full_name: `בדיקת הזמנת משרד ${tag}`, role, permissions };
};
const CLERK: ModulePermission[] = [{ module: 'chips_orders_create', canView: true, canEdit: true }];
const MANAGER: ModulePermission[] = [
  { module: 'chips', canView: true, canEdit: true }, { module: 'chips_orders_manage', canView: true, canEdit: true },
];
const json = (url: string, body: unknown) => new NextRequest(`http://local${url}`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const params = <K extends string>(k: K, v: string) => ({ params: Promise.resolve({ [k]: v } as Record<K, string>) });

d('chip orders placed in the office, and the pickup choice — on the DB', () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_URL });
    pool.on('error', () => {});
    admin = { id: await requireSeededAdmin(pool), name: 'e2e-admin' };
    const { getChipOrderSettings } = await import('@/lib/db/appSettings');
    PRICE = (await getChipOrderSettings()).unitPrice;
    for (const [k, n] of Object.entries(apt)) {
      const r = await pool.query<{ id: string }>(
        `insert into public.contacts (apartment_number, owner_name, owner_phone, tenant_name, tenant_phone)
         values ($1, 'בעלים משרד', '0539344110', 'שוכר משרד', '0539344111') returning id`, [n]);
      madeContacts.push(r.rows[0]!.id);
      ids[k] = r.rows[0]!.id;
    }
  });

  afterAll(async () => {
    if (!pool) return;
    const chipRows = (await pool.query<{ id: string }>(`select id from public.chips where contact_id = any($1::uuid[])`, [madeContacts])).rows;
    for (const c of chipRows) {
      await pool.query(`delete from public.chip_events where chip_id = $1`, [c.id]);
      await pool.query(`delete from public.chips where id = $1`, [c.id]);
    }
    const mine = (await pool.query<{ id: string }>(
      `select distinct o.id from public.chip_orders o join public.chip_order_items i on i.order_id = o.id where i.contact_id = any($1::uuid[])`,
      [madeContacts])).rows.map((r) => r.id);
    for (const id of mine) {
      await pool.query(`delete from public.chip_order_documents where order_id = $1 and credit_of is not null`, [id]);
      await pool.query(`delete from public.chip_order_documents where order_id = $1`, [id]);
      await pool.query(`delete from public.audit_log where entity_type = 'chip_order' and entity_id = $1`, [id]);
      await pool.query(`delete from public.chip_orders where id = $1`, [id]);
    }
    for (const id of madeContacts) await pool.query(`delete from public.chip_reception_records where contact_id = $1`, [id]);
    for (const id of madeContacts) await pool.query(`delete from public.contacts where id = $1`, [id]);
    await pool.end();
  });

  // ── B: the order ────────────────────────────────────────────────────────

  let cashOrder: Awaited<ReturnType<typeof staff.createStaffChipOrder>>;

  it('cash: a reception order marked staff_order, PAID and waiting for its chips — the payment recorded under the staff member, with its trail and its Morning invoice; nobody messaged', async () => {
    cashOrder = await staff.createStaffChipOrder(
      { contactId: ids.cash!, role: 'owner', fullName: 'בעלים משרד', phone: '0539344110', quantity: 3, method: 'cash', amount: 3 * PRICE },
      PRICE, admin,
    );
    const o = await orderRow(cashOrder.id);
    expect(o).toMatchObject({
      source: 'reception', staff_order: true, status: 'paid', payment_method: 'cash', payment_recorded_by: admin.id,
      payment_recorded_by_name: 'e2e-admin', total: 3 * PRICE, full_name: 'בעלים משרד', phone_e164: '+972539344110', email: null,
      address: null, role: 'owner', is_test: false,
    });
    // The state a paid web order waits in — with its due date.
    expect(o.paid_at).not.toBeNull();
    expect(o.due_at).not.toBeNull();
    expect(o.ready_at).toBeNull();
    // One apartment line of exactly the quantity, one person — and no chip.
    const w = await windowOf(cashOrder.item_id);
    expect(w.items.map((i) => ({ chips_count: i.chips_count, chips_linked: i.chips_linked }))).toEqual([{ chips_count: 3, chips_linked: 0 }]);
    expect(w.holders.map((x) => ({ source: x.source, full_name: x.full_name, chips_count: x.chips_count }))).toEqual([
      { source: 'reception', full_name: 'בעלים משרד', chips_count: 3 },
    ]);
    expect(w.order.staff_order).toBe(true);
    expect(await chipsOfOrder(cashOrder.id)).toEqual([]);
    // The payment's trail, in the same transaction — and its invoice queued.
    expect((await trailOf(cashOrder.id)).map((t) => [t.action, t.actor_user_id, t.metadata.method ?? null])).toEqual([
      ['created', admin.id, null], ['payment_recorded', admin.id, 'cash'],
    ]);
    expect(await documentsOf(cashOrder.id)).toEqual([{ kind: 'invoice', payment_method: 'cash', amount: 3 * PRICE, status: 'pending' }]);
    // No message of any kind for a new order (B6).
    expect((await pool.query(`select 1 from public.chip_order_notifications where order_id = $1`, [cashOrder.id])).rowCount).toBe(0);
  });

  it('Bllink: a marking only — recorded as `bllink`, with its trail and NO Morning document (nothing is sent anywhere)', async () => {
    const o = await staff.createStaffChipOrder(
      { contactId: ids.bllink!, role: 'tenant', fullName: 'שוכר משרד', phone: null, quantity: 2, method: 'bllink', amount: 2 * PRICE },
      PRICE, admin,
    );
    expect(await orderRow(o.id)).toMatchObject({ staff_order: true, status: 'paid', payment_method: 'bllink', phone_e164: null, role: 'tenant' });
    expect((await trailOf(o.id)).map((t) => [t.action, t.metadata.method ?? null])).toEqual([['created', null], ['payment_recorded', 'bllink']]);
    expect(await documentsOf(o.id)).toEqual([]);
  });

  it('refused before anything is written: a sum the price does not make, no apartment, a quantity out of range, a one-letter name', async () => {
    const base = { contactId: ids.edge!, role: 'owner' as const, fullName: 'בעלים משרד', phone: null, quantity: 1, method: 'cash' as const, amount: PRICE };
    await expect(staff.createStaffChipOrder({ ...base, amount: PRICE + 1 }, PRICE, admin)).rejects.toMatchObject({ code: 'amount_mismatch', expectedAmount: PRICE });
    await expect(staff.createStaffChipOrder({ ...base, contactId: '00000000-0000-4000-8000-000000000999' }, PRICE, admin)).rejects.toMatchObject({ code: 'contact_not_found' });
    await expect(staff.createStaffChipOrder({ ...base, quantity: 0 }, PRICE, admin)).rejects.toMatchObject({ code: 'bad_quantity' });
    await expect(staff.createStaffChipOrder({ ...base, quantity: 51, amount: 51 * PRICE }, PRICE, admin)).rejects.toMatchObject({ code: 'bad_quantity' });
    await expect(staff.createStaffChipOrder({ ...base, fullName: 'א' }, PRICE, admin)).rejects.toMatchObject({ code: 'name_too_short' });
    expect((await pool.query(`select 1 from public.chip_order_items where contact_id = $1`, [ids.edge])).rowCount).toBe(0);
  });

  it('the database itself refuses `bllink` on anything that is not an office order', async () => {
    const recep = (await pool.query<{ id: string }>(
      `insert into public.chip_orders (source, status, full_name, role, total, tracking_token, paid_at, payment_method, payment_recorded_by_name, payment_recorded_at)
       values ('reception', 'paid', 'בדיקת CHECK', 'other', 50, $1, now(), 'cash', 'בדיקה', now()) returning id`,
      [`check-${tag}-${'x'.repeat(40)}`],
    )).rows[0]!;
    try {
      await expect(pool.query(`update public.chip_orders set payment_method = 'bllink' where id = $1`, [recep.id]))
        .rejects.toThrow(/chip_orders_bllink_check/);
      await expect(pool.query(`update public.chip_orders set staff_order = true, payment_method = 'bank_transfer' where id = $1`, [recep.id]))
        .rejects.toThrow(/chip_orders_staff_order_check/);
    } finally {
      await pool.query(`delete from public.chip_orders where id = $1`, [recep.id]);
    }
  });

  it('it is in the Orders tab with the open orders, and counted (B6)', async () => {
    const rows = await orders.listOpenChipOrderRows();
    const mine = rows.filter((r) => r.order_id === cashOrder.id);
    expect(mine.map((r) => ({ status: r.status, staff_order: r.staff_order, source: r.source, chips_count: r.chips_count, chips_linked: r.chips_linked, payment_method: r.payment_method })))
      .toEqual([{ status: 'paid', staff_order: true, source: 'reception', chips_count: 3, chips_linked: 0, payment_method: 'cash' }]);
  });

  // ── B7 / C: the completion ──────────────────────────────────────────────

  it('its completion is refused unless the numbers are EXACTLY the quantity, and unless it names how it ends — nothing saved', async () => {
    await expect(complete(cashOrder.item_id, numbers(1, 2), 'ready')).rejects.toMatchObject({ code: 'count_mismatch', expected: 3, entered: 2 });
    await expect(complete(cashOrder.item_id, numbers(1, 4), 'ready')).rejects.toMatchObject({ code: 'count_mismatch', expected: 3, entered: 4 });
    await expect(complete(cashOrder.item_id, [], 'ready')).rejects.toMatchObject({ code: 'count_mismatch', expected: 3, entered: 0 });
    await expect(complete(cashOrder.item_id, numbers(1, 3), null)).rejects.toMatchObject({ code: 'pickup_required' });
    expect(await chipsOfOrder(cashOrder.id)).toEqual([]);
    expect((await orderRow(cashOrder.id)).status).toBe('paid');
  });

  it('…and no other door issues onto it: "הנפק צ׳יפ" naming its line is refused while it waits', async () => {
    await expect(reception.saveReceptionWindow(
      { contact_id: ids.cash!, groups: [{ resident_role: 'owner', chip_type: 'physical', numbers: [num(9)], order_item_id: cashOrder.item_id }], notes: null },
      { orderer: EMPTY_RECEPTION_ORDERER, payment: null },
      PRICE, admin,
    )).rejects.toThrow('order_awaiting_staff_issue');
    expect(await chipsOfOrder(cashOrder.id)).toEqual([]);
  });

  it('"מוכן לאיסוף": the chips are issued and the order is READY — the pickup list shows it, and "נאסף" (the guard\'s own action) closes it', async () => {
    const res = await complete(cashOrder.item_id, numbers(1, 3), 'ready');
    expect(res).toMatchObject({ issued: 3, completed: 'ready', extra: null });
    const o = await orderRow(cashOrder.id);
    expect(o.status).toBe('ready');
    expect(o.ready_at).not.toBeNull();
    expect(o.collected_at).toBeNull();
    expect(await chipsOfOrder(cashOrder.id)).toEqual([1, 2, 3].map((n) => ({ chip_number: num(n), status: 'active' })));
    expect((await trailOf(cashOrder.id)).find((t) => t.action === 'ready')?.metadata).toMatchObject({ via: 'staff_order_issue', pickup: 'ready', chips: 3 });
    // The payment recorded at the order stays exactly as it was.
    expect(await orderRow(cashOrder.id)).toMatchObject({ payment_method: 'cash', payment_recorded_by: admin.id, total: 3 * PRICE });
    // The guard's pickup screen lists it, with its person and chips.
    const ready = (await pickup.listReadyPickupOrders()).find((r) => r.id === cashOrder.id);
    expect(ready?.people.map((p) => ({ name: p.name, chips: p.chips.map((c) => c.number) }))).toEqual([
      { name: 'בעלים משרד', chips: [num(1), num(2), num(3)] },
    ]);
    // A second completion is refused: it is not waiting any more.
    await expect(complete(cashOrder.item_id, numbers(4, 3), 'ready')).rejects.toMatchObject({ code: 'not_awaiting_issue' });
    // "נאסף" — the existing hand-over, unchanged.
    const holderId = ready!.people[0]!.key;
    expect(await orders.markChipOrderCollected(cashOrder.id, admin, { via: 'pickup', collector: holderId })).toMatchObject({ collector_name: 'בעלים משרד' });
    expect((await orderRow(cashOrder.id)).status).toBe('collected');
  });

  it('"נאסף" at the completion: issued and collected in one save, as a paid save of "הנפק צ׳יפ" always was (C2)', async () => {
    const o = await staff.createStaffChipOrder(
      { contactId: ids.edge!, role: 'owner', fullName: 'בעלים משרד', phone: null, quantity: 2, method: 'bllink', amount: 2 * PRICE },
      PRICE, admin,
    );
    const res = await complete(o.item_id, numbers(11, 2), 'collected');
    expect(res).toMatchObject({ issued: 2, completed: 'collected' });
    const row = await orderRow(o.id);
    expect(row.status).toBe('collected');
    expect(row.ready_at).not.toBeNull();
    expect(row.collected_at).not.toBeNull();
    expect((await trailOf(o.id)).find((t) => t.action === 'collected')?.metadata).toMatchObject({ via: 'staff_order_issue', pickup: 'collected' });
  });

  // ── C: the direct issuance ("הנפק צ׳יפ") ───────────────────────────────

  it('"הנפק צ׳יפ" with a payment: refused without the choice; "מוכן לאיסוף" leaves the order READY, with the payment recorded exactly as on "נאסף" (C1, C3, C4)', async () => {
    const group = { resident_role: 'owner' as const, chip_type: 'physical' as const, numbers: [num(21)], block: 0 };
    await expect(reception.saveReceptionWindow(
      { contact_id: ids.direct!, groups: [group], notes: null },
      { orderer: EMPTY_RECEPTION_ORDERER, payment: { method: 'cash', amount: PRICE } },
      PRICE, admin,
    )).rejects.toMatchObject({ code: 'pickup_required' });
    expect((await pool.query(`select 1 from public.chips where contact_id = $1`, [ids.direct])).rowCount).toBe(0);

    const res = await reception.saveReceptionWindow(
      { contact_id: ids.direct!, groups: [group], notes: null },
      { orderer: EMPTY_RECEPTION_ORDERER, payment: { method: 'cash', amount: PRICE }, pickup: 'ready' },
      PRICE, admin,
    );
    expect(res.order).toMatchObject({ method: 'cash', status: 'ready', total: PRICE });
    const o = await orderRow(res.order!.id);
    expect(o).toMatchObject({ source: 'reception', staff_order: false, status: 'ready', payment_method: 'cash', payment_recorded_by: admin.id });
    expect(o.collected_at).toBeNull();
    expect(await documentsOf(res.order!.id)).toEqual([{ kind: 'invoice', payment_method: 'cash', amount: PRICE, status: 'pending' }]);
    expect((await trailOf(res.order!.id)).map((t) => [t.action, t.metadata.method ?? null, t.metadata.pickup ?? null])).toEqual([
      ['created', null, 'ready'], ['payment_recorded', 'cash', 'ready'],
    ]);
    // The same lists and the same hand-over as a web order waiting for pickup.
    expect((await orders.listOpenChipOrderRows()).find((r) => r.order_id === res.order!.id)?.status).toBe('ready');
    expect((await pickup.listReadyPickupOrders()).some((r) => r.id === res.order!.id)).toBe(true);
    // "ביטול וזיכוי" still reaches it while it waits (it did when it was collected).
    expect(cancel.cancelRefusal({ ...o, card_status: null, cancel_completed_at: null, refund_status: null, cancel_requested_at: null })).toBeNull();
    const cancelled = await orders.cancelReceptionOrder(res.order!.id, 'בדיקת ביטול', admin);
    expect(cancelled).toMatchObject({ chips_disabled: 1, payment_method: 'cash' });
    expect((await orderRow(res.order!.id)).status).toBe('rejected');
  });

  it('"ללא חיוב" makes no order — nothing to collect or wait for, so no choice is asked', async () => {
    const res = await reception.saveReceptionWindow(
      { contact_id: ids.direct!, groups: [{ resident_role: 'other', holder_name: 'אורח משרד', chip_type: 'physical', numbers: [num(31)], block: 0 }], notes: null },
      { orderer: EMPTY_RECEPTION_ORDERER, payment: { method: 'none', amount: 0 } },
      PRICE, admin,
    );
    expect(res.order).toBeNull();
    expect(res.record).not.toBeNull();
  });

  it('"ביטול וזיכוי" of an office order still waiting for its chips: allowed, nothing to disable', async () => {
    const o = await staff.createStaffChipOrder(
      { contactId: ids.bllink!, role: 'tenant', fullName: 'שוכר משרד', phone: null, quantity: 1, method: 'bllink', amount: PRICE },
      PRICE, admin,
    );
    expect(cancel.cancelRefusal({
      source: 'reception', status: 'paid', payment_method: 'bllink', card_status: null, cancel_completed_at: null,
      refund_status: null, cancel_requested_at: null, staff_order: true,
    })).toBeNull();
    expect(await orders.cancelReceptionOrder(o.id, 'נרשם בטעות', admin)).toMatchObject({ chips_disabled: 0, payment_method: 'bllink' });
    expect((await orderRow(o.id)).status).toBe('rejected');
  });

  it('the "ready" message of a reception order goes on the channels it has — none here: both recorded as skipped, nothing sent; other kinds stay silent', async () => {
    const o = await staff.createStaffChipOrder(
      { contactId: ids.bllink!, role: 'tenant', fullName: 'שוכר משרד', phone: null, quantity: 1, method: 'bllink', amount: PRICE },
      PRICE, admin,
    );
    await realNotify.notifyChipOrder(o.id, 'paid');
    expect((await pool.query(`select 1 from public.chip_order_notifications where order_id = $1`, [o.id])).rowCount).toBe(0);
    await realNotify.notifyChipOrder(o.id, 'ready');
    expect((await pool.query(
      `select kind, channel, status, error from public.chip_order_notifications where order_id = $1 order by channel`, [o.id])).rows).toEqual([
      { kind: 'ready', channel: 'email', status: 'skipped', error: 'אין כתובת מייל בהזמנה' },
      { kind: 'ready', channel: 'whatsapp', status: 'skipped', error: 'אין מספר נייד בהזמנה' },
    ]);
  });

  // ── P: the routes, with a session ──────────────────────────────────────

  it('a clerk with ONLY the order-only permission places an order and reads the list — through the routes', async () => {
    as('viewer', CLERK);
    const form = await formRoute.GET(new NextRequest('http://local/api/chip-orders/staff-form'));
    expect(form.status).toBe(200);
    const formBody = (await form.json()) as { apartments: { contact_id: string; apartment_number: string }[]; unit_price: number };
    expect(formBody.unit_price).toBe(PRICE);
    expect(formBody.apartments.some((a) => a.contact_id === ids.route)).toBe(true);
    const people = await formRoute.GET(new NextRequest(`http://local/api/chip-orders/staff-form?contact_id=${ids.route}`));
    expect((await people.json()).people).toEqual(expect.arrayContaining([{ role: 'owner', name: 'בעלים משרד', phone: '0539344110' }]));

    // Missing payment marking → 400, nothing written.
    const noMark = await ordersRoute.POST(json('/api/chip-orders', { contact_id: ids.route, role: 'owner', full_name: 'בעלים משרד', quantity: 2, amount: 2 * PRICE }));
    expect(noMark.status).toBe(400);
    expect((await noMark.json()).error).toBe('יש לסמן איך שולם: „שולם במזומן” או „שולם בבלינק”');
    expect((await pool.query(`select 1 from public.chip_order_items where contact_id = $1`, [ids.route])).rowCount).toBe(0);

    const made = await ordersRoute.POST(json('/api/chip-orders', {
      contact_id: ids.route, role: 'owner', full_name: 'בעלים משרד', phone: '0539344110', quantity: 2, payment_method: 'bllink', amount: 2 * PRICE,
    }));
    expect(made.status).toBe(201);
    const created = (await made.json()).order as { id: string; order_number: number; item_id: string };
    ids.routeOrder = created.id;
    ids.routeItem = created.item_id;
    expect(await orderRow(created.id)).toMatchObject({ staff_order: true, status: 'paid', payment_method: 'bllink' });
    expect((await trailOf(created.id)).map((t) => t.action)).toEqual(['created', 'payment_recorded']);

    const list = await ordersRoute.GET(new Request('http://local/api/chip-orders'));
    expect(list.status).toBe(200);
    expect(((await list.json()).items as { order_id: string }[]).some((r) => r.order_id === created.id)).toBe(true);
  });

  it('…and is refused 403 at every step past it: opening the order, chip numbers, "הנפק צ׳יפ", "מוכן לאיסוף", "נאסף", the guard\'s hand-over', async () => {
    as('viewer', CLERK);
    const orderId = ids.routeOrder!;
    const w = await windowOf(ids.routeItem!);
    const holder = w.holders[0]!;
    const saveBody = {
      holders: [{ id: holder.id, item_id: holder.item_id, role: holder.role, full_name: holder.full_name, phone: holder.phone, email: null, new_chips: numbers(41, 2) }],
      pickup: 'collected',
    };
    const refused = [
      await itemRoute.GET(new Request(`http://local/api/chip-orders/items/${ids.routeItem}`), params('itemId', ids.routeItem!)),
      await holdersRoute.POST(json(`/api/chip-orders/${orderId}/holders`, saveBody), params('id', orderId)),
      await chipsRoute.POST(json('/api/chips', { contact_id: ids.route, groups: [{ resident_role: 'owner', chip_type: 'physical', numbers: [num(49)] }] })),
      await readyRoute.POST(new Request(`http://local/api/chip-orders/${orderId}/ready`, { method: 'POST' }), params('id', orderId)),
      await collectedRoute.POST(json(`/api/chip-orders/${orderId}/collected`, {}), params('id', orderId)),
      await handoverRoute.POST(json(`/api/chip-pickup/${orderId}/handover`, { person: holder.id }), params('id', orderId)),
    ];
    expect(refused.map((r) => r.status)).toEqual([403, 403, 403, 403, 403, 403]);
    // Nothing moved.
    expect(await chipsOfOrder(orderId)).toEqual([]);
    expect((await orderRow(orderId)).status).toBe('paid');
    expect((await pool.query(`select 1 from public.chips where contact_id = $1`, [ids.route])).rowCount).toBe(0);
  });

  it('a manager (the existing permission) completes it through the route: refused on a wrong count and without the choice; "מוכן לאיסוף" sends the "ready" message once it committed', async () => {
    as('manager', MANAGER);
    const orderId = ids.routeOrder!;
    const w = await windowOf(ids.routeItem!);
    const holder = w.holders[0]!;
    const body = (newChips: ReturnType<typeof numbers>, choice?: string) => ({
      holders: [{ id: holder.id, item_id: holder.item_id, role: holder.role, full_name: holder.full_name, phone: holder.phone, email: null, new_chips: newChips }],
      ...(choice ? { pickup: choice } : {}),
    });
    const fewer = await holdersRoute.POST(json(`/api/chip-orders/${orderId}/holders`, body(numbers(51, 1), 'ready')), params('id', orderId));
    expect(fewer.status).toBe(400);
    expect(await fewer.json()).toMatchObject({ code: 'count_mismatch', expected: 2, entered: 1, error: 'הוזמנו 2 צ׳יפים — חסר מספר צ׳יפ אחד' });
    const none = await holdersRoute.POST(json(`/api/chip-orders/${orderId}/holders`, body(numbers(51, 2))), params('id', orderId));
    expect(none.status).toBe(400);
    expect(await none.json()).toMatchObject({ code: 'pickup_required', error: 'יש לבחור „נאסף” או „מוכן לאיסוף” כדי לסיים את ההנפקה' });
    expect(await chipsOfOrder(orderId)).toEqual([]);

    afterQueue.length = 0;
    notifyChipOrder.mockClear();
    const ok = await holdersRoute.POST(json(`/api/chip-orders/${orderId}/holders`, body(numbers(51, 2), 'ready')), params('id', orderId));
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ issued: 2, completed: 'ready' });
    expect((await orderRow(orderId)).status).toBe('ready');
    // The message goes after the answer — run what the route left for then.
    expect(notifyChipOrder).not.toHaveBeenCalled();
    for (const fn of afterQueue.splice(0)) await fn();
    expect(notifyChipOrder.mock.calls).toEqual([[orderId, 'ready']]);

    // "נאסף" — the existing action, by the management.
    const collected = await collectedRoute.POST(json(`/api/chip-orders/${orderId}/collected`, {}), params('id', orderId));
    expect(collected.status).toBe(200);
    expect((await orderRow(orderId)).status).toBe('collected');
  });

  it('"הנפק צ׳יפ" through its route: a paid save with no choice → 400; with "מוכן לאיסוף" → the order is ready and the "ready" message follows', async () => {
    as('manager', MANAGER);
    const save = (choice?: string) => chipsRoute.POST(json('/api/chips', {
      contact_id: ids.direct,
      groups: [{ resident_role: 'owner', chip_type: 'physical', numbers: [num(61)], block: 0 }],
      orderer: null,
      payment: { method: 'cash', amount: PRICE },
      ...(choice ? { pickup: choice } : {}),
    }));
    const refused = await save();
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ code: 'pickup_required' });
    afterQueue.length = 0;
    notifyChipOrder.mockClear();
    const ok = await save('ready');
    expect(ok.status).toBe(201);
    const order = (await ok.json()).order as { id: string; status: string };
    expect(order.status).toBe('ready');
    for (const fn of afterQueue.splice(0)) await fn();
    expect(notifyChipOrder.mock.calls).toEqual([[order.id, 'ready']]);
  });
});
