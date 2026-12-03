import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';

// /chips → "הזמנות" (02/12/2026, Ronen, after residents' cards were refused
// live): a web order that still waits for payment after a failed card attempt
// is listed above the table — the phone to call, the apartment, why each
// attempt failed — so the office can call the resident. A paid order, a test
// order and an order with no failed attempt are not on it. Nothing here
// changes an order.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

const tag = String(Date.now()).slice(-6);
const APT = `996${tag}1`;
const made = { contacts: [] as string[], orders: [] as string[] };

async function order(v: { name: string; status: string; isTest?: boolean; cardStatus: 'started' | 'failed' | 'paid'; reason?: string }) {
  const n = made.orders.length;
  const o = await pool.query<{ id: string; order_number: number }>(
    `insert into public.chip_orders
       (full_name, phone_e164, email, address, role, status, total, tracking_token, is_test, source,
        card_provider, card_env, card_status, card_page_request_uid, card_session_at, card_failure_reason, card_failed_at,
        card_transaction_uid, card_paid_at, card_paid_amount, paid_at)
     values ($1, '+972539300091', 'fail.e2e@example.test', 'רחוב בדיקה 1, חיפה 3300000', 'owner', $2, 100, $3, $4, 'web',
             'payplus', $5, $6, $7, now(), $8, case when $8::text is not null then now() end,
             case when $6 = 'paid' then $9 end, case when $6 = 'paid' then now() end, case when $6 = 'paid' then 100 end,
             case when $2 = 'paid' then now() end)
     returning id, order_number`,
    [v.name, v.status, randomBytes(32).toString('base64url'), v.isTest ?? false, v.isTest ? 'sandbox' : 'production', v.cardStatus,
      `e2e-pf-pr-${tag}-${n}`, v.reason ?? null, `e2e-pf-tx-${tag}-${n}`],
  );
  made.orders.push(o.rows[0]!.id);
  await pool.query(
    `insert into public.chip_order_items (order_id, contact_id, apartment_number, chips_count, unit_price, threshold, price_above, line_total, match_status)
     values ($1, $2, $3, 2, 50, 2, 50, 100, 'unassigned')`,
    [o.rows[0]!.id, made.contacts[0], APT],
  );
  return o.rows[0]!;
}

async function attempt(orderId: string, reason: string, minutesAgo: number, source: 'payplus' | 'server' = 'payplus') {
  await pool.query(
    `insert into public.chip_order_card_attempts (order_id, source, kind, reason, env, attempted_at)
     values ($1, $2, $3, $4, 'production', now() - make_interval(mins => $5))`,
    [orderId, source, source === 'server' ? 'technical' : 'declined', reason, minutesAgo],
  );
}

let refused: { id: string; order_number: number };
let earlier: { id: string; order_number: number };

test.beforeAll(async () => {
  const c = await pool.query<{ id: string }>(`insert into public.contacts (apartment_number) values ($1) returning id`, [APT]);
  made.contacts.push(c.rows[0]!.id);
  refused = await order({ name: 'דיירת שנדחתה', status: 'pending_payment', cardStatus: 'failed', reason: 'העסקה נדחתה (קוד 004)' });
  await attempt(refused.id, 'נדחה על ידי חברת האשראי (קוד 004 — סירוב) · כרטיס של MAX', 9);
  await attempt(refused.id, 'חלון התשלום לא נפתח: PayPlus לא ענה (תקלה טכנית, הכרטיס לא חויב)', 5, 'server');
  await attempt(refused.id, 'נדחה על ידי חברת האשראי (קוד 003 — התקשר לחברת האשראי) · כרטיס של MAX', 3);
  // Refused before the attempts were kept: only the order's own last refusal.
  earlier = await order({ name: 'דייר מלפני', status: 'pending_payment', cardStatus: 'failed', reason: 'העסקה נדחתה (קוד 003)' });
  const paid = await order({ name: 'דייר ששילם', status: 'paid', cardStatus: 'paid' });
  await attempt(paid.id, 'נדחה על ידי חברת האשראי (קוד 004 — סירוב)', 20);
  await order({ name: 'דייר בלי ניסיון', status: 'pending_payment', cardStatus: 'started' });
  const test = await order({ name: 'הזמנת בדיקה שנדחתה', status: 'pending_payment', isTest: true, cardStatus: 'failed', reason: 'x' });
  await attempt(test.id, 'נדחה', 2);
});

test.afterAll(async () => {
  for (const id of made.orders) await pool.query(`delete from public.chip_orders where id = $1`, [id]);
  for (const id of made.contacts) await pool.query(`delete from public.contacts where id = $1`, [id]);
  await pool.end();
});

test('the Orders tab lists the orders waiting for payment after a failed card attempt: phone to call, apartment, the last reason, every attempt — not a paid, quiet or test order', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/chips?view=orders');
  const list = page.getByTestId('chip-pay-failures');
  await expect(list).toBeVisible();
  await expect(list.getByRole('heading')).toContainText('ממתינות לתשלום — התשלום נכשל');

  const rows = list.getByTestId('chip-pay-failure-row');
  const mine = rows.filter({ hasText: `#${refused.order_number}` });
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText('דיירת שנדחתה');
  await expect(mine).toContainText(`דירה ${APT}`);
  // The phone is a link to call (a 44px target), in the local form.
  const phone = mine.getByTestId('chip-pay-failure-phone');
  await expect(phone).toHaveAttribute('href', 'tel:+972539300091');
  await expect(phone).toContainText('053-930-0091');
  expect((await phone.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // The last attempt's reason, and every attempt behind "כל הניסיונות".
  await expect(mine.getByTestId('chip-pay-failure-reason')).toHaveText('נדחה על ידי חברת האשראי (קוד 003 — התקשר לחברת האשראי) · כרטיס של MAX');
  await mine.getByTestId('chip-pay-failure-attempts').click();
  await expect(mine.getByRole('listitem')).toHaveCount(3);
  await expect(mine.getByRole('listitem').nth(1)).toContainText('תקלה אצלנו');
  await expect(mine).toContainText('תימחק אוטומטית');

  // Refused before the attempts were kept: listed with its own last refusal.
  const before = rows.filter({ hasText: `#${earlier.order_number}` });
  await expect(before.getByTestId('chip-pay-failure-reason')).toHaveText('העסקה נדחתה (קוד 003)');
  await expect(before.getByTestId('chip-pay-failure-attempts')).toHaveCount(0);

  // Not listed: paid since, no failed attempt, a test order.
  for (const name of ['דייר ששילם', 'דייר בלי ניסיון', 'הזמנת בדיקה שנדחתה']) await expect(list).not.toContainText(name);
  // Nothing scrolls sideways on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
