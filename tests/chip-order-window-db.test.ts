import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { requireSeededAdmin } from './db-fixtures';

// The redesigned order page + issue window (20/11/2026) on the DB, against a
// throwaway database (WA_TEST_DATABASE_URL), never prod: rows = people stored
// as holder lines under the apartment line (price per apartment over all its
// rows), the window's blocks, ONE save that issues chips linked to the order
// line AND the holder line, holder edits reaching the linked chips, staff
// holders (never priced), the legacy block of an old order, the same person's
// earlier chips matched by phone, the note, and the test-order chip list.
// Fixtures are numeric apartments far from the seed, removed by exact ids.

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

const orders = await import('@/lib/db/chipOrders');
const win = await import('@/lib/db/chipOrderWindow');
const { issueChipGroups } = await import('@/lib/db/chips');
const reception = await import('@/lib/db/chipReception');
const { EMPTY_RECEPTION_ORDERER } = await import('@/lib/chipOrders/reception');
const { DEFAULT_CHIP_ORDER_SETTINGS } = await import('@/lib/chipOrders/model');

const tag = String(Date.now()).slice(-6);
const apt = { a: `992${tag}1`, b: `992${tag}2`, c: `992${tag}3`, d: `992${tag}4` };
const made = { contacts: [] as string[], orders: [] as string[] };
const ids: Record<string, string> = {};
let admin: { id: string; name: string };
/** The price per chip the saves are handed (the route reads it from /settings). */
const PRICE = 50;
const num = (n: number) => `W${tag}${n}`;

d('chip order window on the DB', () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_URL });
    pool.on('error', () => {});
    admin = { id: await requireSeededAdmin(pool), name: 'e2e-admin' };
    for (const [k, n] of Object.entries(apt)) {
      const r = await pool.query<{ id: string }>(
        `insert into public.contacts (apartment_number, owner_name, owner_phone) values ($1, 'בעלים רשום', '0539311111') returning id`, [n]);
      made.contacts.push(r.rows[0]!.id);
      ids[k] = r.rows[0]!.id;
    }
  });

  afterAll(async () => {
    if (!pool) return;
    const chips = (await pool.query<{ id: string }>(`select id from public.chips where contact_id = any($1::uuid[])`, [made.contacts])).rows;
    for (const c of chips) {
      await pool.query(`delete from public.chip_events where chip_id = $1`, [c.id]);
      await pool.query(`delete from public.chips where id = $1`, [c.id]);
    }
    for (const id of made.orders) await pool.query(`delete from public.chip_orders where id = $1`, [id]);
    // The no-charge save of the lease test leaves a reception record on its apartment.
    for (const id of made.contacts) await pool.query(`delete from public.chip_reception_records where contact_id = $1`, [id]);
    for (const id of made.contacts) await pool.query(`delete from public.contacts where id = $1`, [id]);
    await pool.end();
  });

  const itemOf = async (orderId: string, aptNo: string) =>
    (await pool.query<{ id: string }>(`select id from public.chip_order_items where order_id = $1 and apartment_number = $2`, [orderId, aptNo])).rows[0]!.id;

  it('rows of one apartment become ONE priced line and one holder line each', async () => {
    const o = await orders.createChipOrder(
      {
        fullName: 'דנה כהן', phoneE164: '+972539300001', email: 'dana@example.test', address: 'הרצל 1, חיפה 3300000', role: 'owner',
        ip: null, isTest: true, phoneVerified: false, renterTermsAccepted: true,
        addressParts: { street: 'הרצל 1', city: 'חיפה', zip: '3300000' },
        note: '  אני מבקש למסור את הכרטיסים לשכן  ',
        rows: [
          { role: 'owner', fullName: 'דנה כהן', apartmentNumber: apt.a, chipsCount: 2, phoneE164: '+972539300001', email: 'dana@example.test', lease: null, leaseEndDate: null },
          { role: 'tenant', fullName: 'שרה לוי', apartmentNumber: apt.a, chipsCount: 2, phoneE164: '+972539300002', email: null, lease: null, leaseEndDate: '2030-01-01' },
          { role: 'owner', fullName: 'דנה כהן', apartmentNumber: apt.b, chipsCount: 1, phoneE164: '+972539300001', email: null, lease: null, leaseEndDate: null },
        ],
      },
      DEFAULT_CHIP_ORDER_SETTINGS,
    );
    made.orders.push(o.id);
    ids.order = o.id;
    ids.token = (await pool.query<{ t: string }>(`select tracking_token as t from public.chip_orders where id = $1`, [o.id])).rows[0]!.t;
    // One flat price (21/11/2026): apartment A 4 chips + apartment B 1 = 5 × the price.
    const s = DEFAULT_CHIP_ORDER_SETTINGS;
    expect(o.total).toBe(5 * s.unitPrice);
    const items = (await pool.query(`select apartment_number, chips_count, line_total::float8 as lt, unit_price::float8 as up, price_above::float8 as pa from public.chip_order_items where order_id = $1 order by apartment_number`, [o.id])).rows;
    expect(items.map((i) => [i.apartment_number, i.chips_count])).toEqual([[apt.a, 4], [apt.b, 1]]);
    expect(items.map((i) => [i.lt, i.up, i.pa])).toEqual([[4 * s.unitPrice, s.unitPrice, s.unitPrice], [s.unitPrice, s.unitPrice, s.unitPrice]]);
    const holders = (await pool.query(`select role, full_name, phone, chips_count, source, lease_end_date is not null as has_end from public.chip_order_holders where order_id = $1 order by position`, [o.id])).rows;
    expect(holders).toEqual([
      { role: 'owner', full_name: 'דנה כהן', phone: '+972539300001', chips_count: 2, source: 'order', has_end: false },
      { role: 'tenant', full_name: 'שרה לוי', phone: '+972539300002', chips_count: 2, source: 'order', has_end: true },
      { role: 'owner', full_name: 'דנה כהן', phone: '+972539300001', chips_count: 1, source: 'order', has_end: false },
    ]);
    const row = (await pool.query(`select address_street, address_city, address_zip, renter_terms_accepted_at is not null as rt, internal_note, orderer_note from public.chip_orders where id = $1`, [o.id])).rows[0];
    // The orderer's "הערות" is "הערת המזמין" (27/11/2026), trimmed — its own
    // column; the staff's internal note stays empty.
    expect(row).toEqual({ address_street: 'הרצל 1', address_city: 'חיפה', address_zip: '3300000', rt: true, internal_note: null, orderer_note: 'אני מבקש למסור את הכרטיסים לשכן' });
  });

  it('the window: never for an unpaid order; one block per person once paid', async () => {
    ids.itemA = await itemOf(ids.order, apt.a);
    ids.itemB = await itemOf(ids.order, apt.b);
    expect(await win.getChipOrderWindow(ids.itemA)).toBeNull();
    expect(await orders.markTestChipOrderPaid(ids.token)).toBe(ids.order);
    const w = (await win.getChipOrderWindow(ids.itemB))!;
    expect(w.holders.map((h) => [h.full_name, h.source, h.chips_count])).toEqual([['דנה כהן', 'order', 2], ['שרה לוי', 'order', 2], ['דנה כהן', 'order', 1]]);
    expect(w.clicked_item_id).toBe(ids.itemB);
    expect(w.order_all_linked).toBe(false);
    // The orderer's note, read only in the window; the internal note is empty.
    expect(w.order.orderer_note).toBe('אני מבקש למסור את הכרטיסים לשכן');
    expect(w.order.internal_note).toBeNull();
    expect(w.order).toMatchObject({ guard_note: null, delivery_note: null });
    ids.h0 = w.holders[0].id!;
    ids.h1 = w.holders[1].id!;
    ids.h2 = w.holders[2].id!;
    // The Orders tab (24/11/2026): each apartment row carries ITS people, in the
    // order of the blocks, and its own amount — what the tab searches, exports
    // and prints.
    const rows = (await orders.listOpenChipOrderRows()).filter((r) => r.order_id === ids.order);
    const s = DEFAULT_CHIP_ORDER_SETTINGS;
    expect(Object.fromEntries(rows.map((r) => [r.apartment_number, [r.people, r.line_total]]))).toEqual({
      [apt.a]: [['דנה כהן', 'שרה לוי'], 4 * s.unitPrice],
      [apt.b]: [['דנה כהן'], s.unitPrice],
    });
  });

  it('ONE save issues for both apartments, each chip linked to its line AND its person', async () => {
    const res = await win.saveChipOrderWindow(ids.order, {
      holders: [
        { id: ids.h0, item_id: ids.itemA, role: 'owner', full_name: 'דנה כהן', phone: '0539300001', email: 'dana@example.test',
          new_chips: [{ number: num(1), chip_type: 'physical' }, { number: num(2), chip_type: 'app' }] },
        { id: ids.h2, item_id: ids.itemB, role: 'owner', full_name: 'דנה כהן', phone: '0539300001', email: null,
          new_chips: [{ number: num(3), chip_type: 'physical' }] },
      ],
      note: 'הערה פנימית',
      // "הערה לשומר" (27/11/2026) — saved with the window, kept apart from the internal note.
      guardNote: '  להתקשר לפני המסירה  ',
    }, admin, PRICE);
    expect(res).toEqual({ issued: 3, updated: 0, extra: null, completed: null });
    const chips = (await pool.query(
      `select chip_number, chip_type, order_item_id, order_holder_id, holder_name, holder_email, resident_role from public.chips where chip_number = any($1::text[]) order by chip_number`,
      [[num(1), num(2), num(3)]])).rows;
    expect(chips.map((c) => [c.chip_number, c.chip_type, c.order_item_id, c.order_holder_id])).toEqual([
      [num(1), 'physical', ids.itemA, ids.h0], [num(2), 'app', ids.itemA, ids.h0], [num(3), 'physical', ids.itemB, ids.h2],
    ]);
    // The holder's email reaches the chips issued to them (28/11/2026); a holder with none gets none.
    expect(chips.map((c) => [c.chip_number, c.holder_email])).toEqual([[num(1), 'dana@example.test'], [num(2), 'dana@example.test'], [num(3), null]]);
    const w = (await win.getChipOrderWindow(ids.itemA))!;
    expect(w.order.internal_note).toBe('הערה פנימית');
    expect(w.order).toMatchObject({ guard_note: 'להתקשר לפני המסירה', guard_note_by_name: admin.name, orderer_note: 'אני מבקש למסור את הכרטיסים לשכן' });
    expect(w.order.guard_note_at).not.toBeNull();
    // Every write of the note is audited, with the text before and after; the same text again writes nothing.
    const audited = async () => (await pool.query(
      `select actor_user_id, metadata from public.audit_log where entity_type = 'chip_order' and entity_id = $1 and action = 'guard_note_set' order by created_at`, [ids.order])).rows;
    expect(await audited()).toEqual([{ actor_user_id: admin.id, metadata: { order_number: expect.any(Number), before: null, after: 'להתקשר לפני המסירה' } }]);
    await win.saveChipOrderWindow(ids.order, { holders: [], guardNote: 'להתקשר לפני המסירה' }, admin, PRICE);
    expect(await audited()).toHaveLength(1);
    expect(w.holders[0].chips.map((c) => c.chip_number)).toEqual([num(1), num(2)]);
    expect(w.items.find((i) => i.id === ids.itemB)!.chips_linked).toBe(1);
  });

  it('a holder edit reaches the holder line and its chips (with a chip event)', async () => {
    await win.saveChipOrderWindow(ids.order, {
      holders: [{ id: ids.h0, item_id: ids.itemA, role: 'owner', full_name: 'דנה כהן-לוי', phone: '0539300009', email: '', new_chips: [] }],
    }, admin, PRICE);
    const h = (await pool.query(`select full_name, phone, email from public.chip_order_holders where id = $1`, [ids.h0])).rows[0];
    expect(h).toEqual({ full_name: 'דנה כהן-לוי', phone: '+972539300009', email: null });
    const chips = (await pool.query(`select holder_name, holder_email from public.chips where order_holder_id = $1`, [ids.h0])).rows;
    expect(chips.every((c) => c.holder_name === 'דנה כהן-לוי')).toBe(true);
    // The window cleared the email → its chips' email is cleared too.
    expect(chips.map((c) => c.holder_email)).toEqual([null, null]);
  });

  it('the email reaches chips already issued: an edit replaces it, a chip with none is filled, and one typed on the chip is kept when the save did not touch the email (28/11/2026)', async () => {
    const emails = async (holderId: string) =>
      (await pool.query<{ e: string | null }>(`select holder_email as e from public.chips where order_holder_id = $1 order by chip_number`, [holderId])).rows.map((r) => r.e);
    // An edit of the email in the window → every chip of the person.
    await win.saveChipOrderWindow(ids.order, {
      holders: [{ id: ids.h0, item_id: ids.itemA, role: 'owner', full_name: 'דנה כהן-לוי', phone: '0539300009', email: 'Dana.New@Example.test', new_chips: [] }],
    }, admin, PRICE);
    expect(await emails(ids.h0)).toEqual(['dana.new@example.test', 'dana.new@example.test']);
    // A chip that lost its email (an older issue) is filled by any save of the person.
    await pool.query(`update public.chips set holder_email = null where chip_number = $1`, [num(1)]);
    await win.saveChipOrderWindow(ids.order, {
      holders: [{ id: ids.h0, item_id: ids.itemA, role: 'owner', full_name: 'דנה כהן-לוי', phone: '0539300009', email: 'dana.new@example.test', new_chips: [] }],
    }, admin, PRICE);
    expect(await emails(ids.h0)).toEqual(['dana.new@example.test', 'dana.new@example.test']);
    // An email typed on the chip itself (the window without an order) stays when the person's line has none and the save did not change it.
    await pool.query(`update public.chips set holder_email = 'typed.on.chip@example.test' where chip_number = $1`, [num(3)]);
    await win.saveChipOrderWindow(ids.order, {
      holders: [{ id: ids.h2, item_id: ids.itemB, role: 'owner', full_name: 'דנה כהן', phone: '0539300001', email: null, new_chips: [] }],
    }, admin, PRICE);
    expect(await emails(ids.h2)).toEqual(['typed.on.chip@example.test']);
  });

  it('a staff holder is never priced; it can be removed only while it has no chip', async () => {
    const before = (await pool.query(`select total::float8 as t from public.chip_orders where id = $1`, [ids.order])).rows[0].t;
    await win.saveChipOrderWindow(ids.order, {
      holders: [
        { id: null, item_id: ids.itemA, role: 'other', full_name: 'מטפלת סיעודית', phone: null, email: null, new_chips: [{ number: num(4), chip_type: 'physical' }] },
        { id: null, item_id: ids.itemA, role: 'tenant', full_name: 'בן משפחה', phone: null, email: null, new_chips: [] },
      ],
    }, admin, PRICE);
    const staff = (await pool.query(`select id, full_name, source, chips_count from public.chip_order_holders where order_id = $1 and source = 'staff' order by position`, [ids.order])).rows;
    expect(staff.map((s) => [s.full_name, s.chips_count])).toEqual([['מטפלת סיעודית', 0], ['בן משפחה', 0]]);
    // Whoever the staff added in the window is one of the row's people too
    // (after the order's own), under the name the block holds now.
    const rowA = (await orders.listOpenChipOrderRows()).find((r) => r.item_id === ids.itemA)!;
    expect(rowA.people).toEqual(['דנה כהן-לוי', 'שרה לוי', 'מטפלת סיעודית', 'בן משפחה']);
    expect((await pool.query(`select total::float8 as t from public.chip_orders where id = $1`, [ids.order])).rows[0].t).toBe(before);
    await expect(win.saveChipOrderWindow(ids.order, { holders: [], removedHolderIds: [staff[0].id] }, admin, PRICE)).rejects.toThrow(win.WindowInputError);
    await win.saveChipOrderWindow(ids.order, { holders: [], removedHolderIds: [staff[1].id] }, admin, PRICE);
    expect((await pool.query(`select count(*)::int as n from public.chip_order_holders where id = $1`, [staff[1].id])).rows[0].n).toBe(0);
    await expect(win.saveChipOrderWindow(ids.order, { holders: [], removedHolderIds: [ids.h1] }, admin, PRICE)).rejects.toThrow(win.WindowInputError);
  });

  it('a number another active chip holds → nothing is saved, the block is named', async () => {
    const err = await win.saveChipOrderWindow(ids.order, {
      holders: [
        { id: ids.h1, item_id: ids.itemA, role: 'tenant', full_name: 'שרה לוי', phone: '0539300002', email: null, new_chips: [{ number: num(9), chip_type: 'physical' }] },
        { id: ids.h2, item_id: ids.itemB, role: 'owner', full_name: 'דנה כהן', phone: '0539300001', email: null, new_chips: [{ number: num(1), chip_type: 'physical' }] },
      ],
      // Apartment B already holds the one chip it paid for, so this number is
      // an EXTRA chip (25/11/2026) and the save must say how it is settled —
      // the taken number is then what refuses it.
      extraPayment: { method: 'none', amount: 0 },
    }, admin, PRICE).catch((e) => e);
    expect(err).toBeInstanceOf(win.WindowChipConflictError);
    expect((err as InstanceType<typeof win.WindowChipConflictError>).holderIndex).toBe(1);
    expect((await pool.query(`select count(*)::int as n from public.chips where chip_number = $1`, [num(9)])).rows[0].n).toBe(0);
  });

  it('an order from before 20/11 has one block per apartment, stored as a holder line on its first save; earlier chips match by phone', async () => {
    // An earlier chip of the same person in apartment C, outside any order.
    await issueChipGroups({ contact_id: ids.c, groups: [{ resident_role: 'other', holder_name: 'יוסי לגסי', holder_phone: '0539300077', chip_type: 'physical', numbers: [num(7)] }] }, admin);
    const o = await orders.createChipOrder(
      { fullName: 'יוסי לגסי', phoneE164: '+972539300077', email: 'y@example.test', address: 'x 1', role: 'owner', ip: null, isTest: true, phoneVerified: false,
        lines: [{ apartmentNumber: apt.c, chipsCount: 1, lease: null, leaseEndDate: null }] },
      DEFAULT_CHIP_ORDER_SETTINGS,
    );
    made.orders.push(o.id);
    const t = (await pool.query<{ t: string }>(`select tracking_token as t from public.chip_orders where id = $1`, [o.id])).rows[0]!.t;
    await orders.markTestChipOrderPaid(t);
    const itemC = await itemOf(o.id, apt.c);
    const w = (await win.getChipOrderWindow(itemC))!;
    expect(w.holders).toHaveLength(1);
    expect(w.holders[0]).toMatchObject({ id: null, source: 'legacy', full_name: 'יוסי לגסי', chips_count: 1 });
    expect(w.holders[0].existing.map((c) => c.chip_number)).toEqual([num(7)]);
    // The Orders tab names whoever ordered on such a line — it has no holder
    // line of its own to take the name from.
    const peopleOf = async () => (await orders.listOpenChipOrderRows()).find((r) => r.item_id === itemC)!.people;
    expect(await peopleOf()).toEqual(['יוסי לגסי']);
    // …and keeps naming them first when the staff adds somebody to the line
    // before the old block was ever saved (the person who paid must not drop
    // out of the Excel file).
    await win.saveChipOrderWindow(o.id, {
      holders: [{ id: null, item_id: itemC, role: 'other', full_name: 'אורח של יוסי', phone: null, email: null, new_chips: [] }],
    }, admin, PRICE);
    expect(await peopleOf()).toEqual(['יוסי לגסי', 'אורח של יוסי']);
    const added = (await pool.query<{ id: string }>(`select id from public.chip_order_holders where order_id = $1 and source = 'staff'`, [o.id])).rows;
    expect(added).toHaveLength(1);
    await win.saveChipOrderWindow(o.id, { holders: [], removedHolderIds: [added[0]!.id] }, admin, PRICE);
    expect(await peopleOf()).toEqual(['יוסי לגסי']);
    await win.saveChipOrderWindow(o.id, {
      holders: [{ id: null, legacy: true, item_id: itemC, role: 'owner', full_name: 'יוסי לגסי', phone: '0539300077', email: null, new_chips: [{ number: num(8), chip_type: 'physical' }] }],
    }, admin, PRICE);
    // Stored as the line's own holder now: named once, from the holder line.
    expect(await peopleOf()).toEqual(['יוסי לגסי']);
    const w2 = (await win.getChipOrderWindow(itemC))!;
    expect(w2.holders).toHaveLength(1);
    expect(w2.holders[0]).toMatchObject({ source: 'order', chips_count: 1 });
    expect(w2.holders[0].chips.map((c) => c.chip_number)).toEqual([num(8)]);
    expect(w2.order_all_linked).toBe(true);
    expect(await win.listActiveChipIdsOfTestOrder(o.id)).toHaveLength(1);
  });

  // 29/11/2026, Ronen — order 1042 (apartment 646): a renter ordered on the
  // public page with a lease and its end date; both sat on the order's holder
  // line and never reached the chips, so the chips tab said "חסר תאריך".
  it('the lease of a renter\'s order — the file and the end date — reaches the chips issued for it; an owner of the same order gets none', async () => {
    const key = `${randomUUID()}.pdf`;
    const o = await orders.createChipOrder(
      {
        fullName: 'רן שוכר', phoneE164: '+972539300041', email: 'ran@example.test', address: 'הרצל 4, חיפה 3300000', role: 'tenant',
        ip: null, isTest: true, phoneVerified: false, renterTermsAccepted: true,
        rows: [
          { role: 'tenant', fullName: 'רן שוכר', apartmentNumber: apt.d, chipsCount: 2, phoneE164: '+972539300041', email: 'ran@example.test',
            lease: { objectKey: key, fileName: 'חוזה שכירות.pdf', mime: 'application/pdf', size: 4321 }, leaseEndDate: '2031-05-31' },
          { role: 'owner', fullName: 'בעלים רשום', apartmentNumber: apt.d, chipsCount: 1, phoneE164: '+972539300042', email: null, lease: null, leaseEndDate: null },
        ],
      },
      DEFAULT_CHIP_ORDER_SETTINGS,
    );
    made.orders.push(o.id);
    const t = (await pool.query<{ t: string }>(`select tracking_token as t from public.chip_orders where id = $1`, [o.id])).rows[0]!.t;
    await orders.markTestChipOrderPaid(t);
    const item = await itemOf(o.id, apt.d);
    const w = (await win.getChipOrderWindow(item))!;
    const renter = w.holders.find((h) => h.role === 'tenant')!;
    const owner = w.holders.find((h) => h.role === 'owner')!;
    // The order window shows the lease of the renter's line.
    expect(renter).toMatchObject({ lease_file_key: key, lease_file_name: 'חוזה שכירות.pdf', lease_end_date: '2031-05-31' });

    // The save sends no lease at all — exactly as the order window does.
    await win.saveChipOrderWindow(o.id, {
      holders: [
        { id: renter.id, item_id: item, role: 'tenant', full_name: 'רן שוכר', phone: '0539300041', email: 'ran@example.test',
          new_chips: [{ number: num(41), chip_type: 'physical' }, { number: num(42), chip_type: 'app' }] },
        { id: owner.id, item_id: item, role: 'owner', full_name: 'בעלים רשום', phone: '0539300042', email: null,
          new_chips: [{ number: num(43), chip_type: 'physical' }] },
      ],
    }, admin, PRICE);
    const leaseOf = async (numbers: string[]) => (await pool.query(
      `select chip_number, resident_role, lease_file_key, lease_file_name, lease_file_mime, lease_file_size,
              to_char(lease_end_date, 'YYYY-MM-DD') as lease_end_date
         from public.chips where chip_number = any($1::text[]) order by chip_number`, [numbers])).rows;
    const lease = { lease_file_key: key, lease_file_name: 'חוזה שכירות.pdf', lease_file_mime: 'application/pdf', lease_file_size: 4321, lease_end_date: '2031-05-31' };
    const none = { lease_file_key: null, lease_file_name: null, lease_file_mime: null, lease_file_size: null, lease_end_date: null };
    expect(await leaseOf([num(41), num(42), num(43)])).toEqual([
      { chip_number: num(41), resident_role: 'tenant', ...lease },
      { chip_number: num(42), resident_role: 'tenant', ...lease },
      { chip_number: num(43), resident_role: 'owner', ...none },
    ]);

    // The chips tab reads the date from the chip — the renter's is there now.
    const { listChips } = await import('@/lib/db/chips');
    const listed = await listChips({ contact_id: ids.d! });
    expect(Object.fromEntries(listed.map((c) => [c.chip_number, c.lease_end_date]))).toEqual({ [num(41)]: '2031-05-31', [num(42)]: '2031-05-31', [num(43)]: null });

    // One more chip for the same renter from the issue window of the apartment
    // ("הנפקת צ׳יפ"): the block carries the lease its chips hold — the order's
    // file — and the save accepts it, because a chip of this apartment already
    // carries that key.
    const more = await reception.saveReceptionWindow(
      { contact_id: ids.d!, groups: [{ resident_role: 'tenant', holder_name: 'רן שוכר', holder_phone: '0539300041', chip_type: 'physical', numbers: [num(44)],
          lease: { key, name: 'חוזה שכירות.pdf', mime: 'application/pdf', size: 4321 }, lease_end_date: '2031-05-31' }] },
      { orderer: EMPTY_RECEPTION_ORDERER, payment: { method: 'none', amount: 0 } },
      PRICE,
      admin,
    );
    expect(more.items).toHaveLength(1);
    expect(await leaseOf([num(44)])).toEqual([{ chip_number: num(44), resident_role: 'tenant', ...lease }]);
    // …and the same key is still refused for another apartment.
    await expect(reception.saveReceptionWindow(
      { contact_id: ids.c!, groups: [{ resident_role: 'other', holder_name: 'לוקח חוזה', chip_type: 'physical', numbers: [num(45)],
          lease: { key, name: 'שלי.pdf', mime: 'application/pdf', size: 4321 } }] },
      { orderer: EMPTY_RECEPTION_ORDERER, payment: { method: 'none', amount: 0 } },
      PRICE,
      admin,
    )).rejects.toMatchObject({ code: 'lease_in_use' });

    // A test order is deleted with its lease file: the chips keep the end date
    // (a fact about the renter) and stop pointing at a file that is gone.
    const removed: string[] = [];
    expect(await orders.deleteChipOrderWithLeases(o.id, 'test', async (keys) => { removed.push(...keys); return true; })).toBe('deleted');
    made.orders.splice(made.orders.indexOf(o.id), 1);
    expect(removed).toEqual([key]);
    expect((await leaseOf([num(41), num(42), num(44)])).map((c) => [c.lease_file_key, c.lease_file_name, c.lease_end_date]))
      .toEqual([[null, null, '2031-05-31'], [null, null, '2031-05-31'], [null, null, '2031-05-31']]);
  });
});
