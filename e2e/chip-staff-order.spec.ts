import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { createHash, randomBytes } from 'node:crypto';
import { Pool } from 'pg';

// Chip orders placed in the office, and the pickup choice (15/12/2026, Ronen —
// sections B, C and P), end to end in the browser:
//   1. a CLERK holding only the order-only permission opens /chips — the
//      Orders list with its counter and "הזמנה חדשה", nothing of the chips —
//      and places an order a resident paid in cash: no chip-number field, the
//      marking required with no default; the order waits ("ממתין לשיוך"), and
//      she cannot open it;
//   2. a MANAGER (the admin of the e2e seed) completes it in its window: the
//      save waits for EXACTLY the ordered quantity and for "נאסף" / "מוכן
//      לאיסוף"; "מוכן לאיסוף" → the order is ready, on the guard's pickup
//      screen.
// Fixtures: one numeric apartment far from the seed and one clerk user, removed
// by their ids; the order is removed by the id it got.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

const tag = String(Date.now()).slice(-6);
const APT = `998${tag}1`;
const made = { contact: '', clerk: '', orders: [] as string[] };
const contexts: BrowserContext[] = [];

async function unitPrice(): Promise<number> {
  const r = await pool.query<{ p: string | null }>(`select value->>'unitPrice' as p from public.app_settings where key = 'chip_orders'`);
  return r.rows[0]?.p ? Number(r.rows[0].p) : 50;
}

/** A page signed in as the given user — the session row straight into the DB
 *  (the login budget of the e2e job is not touched). */
async function pageAs(browser: Browser, userId: string): Promise<Page> {
  const raw = randomBytes(32).toString('base64url');
  await pool.query(
    `insert into public.sessions (id, user_id, expires_at, remember) values ($1, $2, now() + interval '3 hours', false)`,
    [createHash('sha256').update(raw).digest('hex'), userId],
  );
  const ctx = await browser.newContext({
    storageState: { cookies: [{ name: 'almog_sid', value: raw, domain: 'localhost', path: '/', httpOnly: true, secure: true, sameSite: 'Lax', expires: -1 }], origins: [] },
  });
  contexts.push(ctx);
  return ctx.newPage();
}

const sheet = (page: Page) => page.locator('.ci-panel');
const orderRows = (page: Page) => page.getByTestId('chip-order-row').filter({ hasText: APT });

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  made.contact = (await pool.query<{ id: string }>(
    `insert into public.contacts (apartment_number, owner_name, owner_phone) values ($1, 'בעלת דירה משרד', '0539355110') returning id`, [APT],
  )).rows[0]!.id;
  // The clerk: a viewer whose ONLY grant is the order-only permission.
  made.clerk = (await pool.query<{ id: string }>(
    `insert into public.users (username, email, password_hash, full_name, role, is_active)
     values ($1, $1, 'x', $2, 'viewer', true) returning id`, [`chip-clerk-${tag}@billing.local`, `פקידה ${tag}`],
  )).rows[0]!.id;
  await pool.query(`insert into public.user_permissions (user_id, module, can_view, can_edit) values ($1, 'chips_orders_create', true, true)`, [made.clerk]);
});

test.afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
  const orders = (await pool.query<{ id: string }>(
    `select distinct order_id as id from public.chip_order_items where contact_id = $1`, [made.contact])).rows.map((r) => r.id);
  const chips = (await pool.query<{ id: string }>(`select id from public.chips where contact_id = $1`, [made.contact])).rows;
  for (const c of chips) {
    await pool.query(`delete from public.chip_events where chip_id = $1`, [c.id]);
    await pool.query(`delete from public.chips where id = $1`, [c.id]);
  }
  for (const id of orders) {
    await pool.query(`delete from public.chip_order_documents where order_id = $1`, [id]);
    await pool.query(`delete from public.audit_log where entity_type = 'chip_order' and entity_id = $1`, [id]);
    await pool.query(`delete from public.chip_orders where id = $1`, [id]);
  }
  if (made.clerk) {
    await pool.query(`delete from public.sessions where user_id = $1`, [made.clerk]);
    await pool.query(`delete from public.user_permissions where user_id = $1`, [made.clerk]);
    await pool.query(`delete from public.users where id = $1`, [made.clerk]);
  }
  if (made.contact) await pool.query(`delete from public.contacts where id = $1`, [made.contact]);
  await pool.end();
});

test('a clerk with the order-only permission places an order a resident paid in cash — and can go no further', async ({ browser }) => {
  const price = await unitPrice();
  const page = await pageAs(browser, made.clerk);
  await page.goto('/chips');
  // Her page: the Orders list (its one tab, with the counter) and "הזמנה חדשה" — nothing of the chips.
  await expect(page.getByRole('tab', { name: /הזמנות/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /צ׳יפים/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'הנפק צ׳יפ' })).toHaveCount(0);
  await expect(page.getByTestId('chips-filter-all')).toHaveCount(0);

  await page.getByTestId('staff-order-open').click();
  const form = sheet(page);
  await expect(form.getByRole('heading', { name: 'הזמנת צ׳יפים' })).toBeVisible();
  // B4: no chip-number field anywhere in the form.
  await expect(form.locator('.ci-addrow')).toHaveCount(0);
  await expect(form.getByLabel(/^מספר צ׳יפ/)).toHaveCount(0);
  const save = form.getByTestId('chip-issue-save');
  await expect(save).toHaveText(/צור הזמנה/);
  await expect(save).toBeDisabled();

  await form.locator('#staff-order-contact').click();
  await page.getByLabel('חיפוש דירה לפי מספר').fill(APT);
  await page.getByRole('button', { name: APT }).click();
  await form.getByRole('radio', { name: 'בעלים' }).click();
  await expect(form.getByLabel('שם מלא')).toHaveValue('בעלת דירה משרד');
  await expect(form.getByLabel('טלפון נייד')).toHaveValue('0539355110');
  await form.getByLabel('כמות צ׳יפים').fill('2');
  await expect(form.getByTestId('chip-reception-total')).toHaveText(`${2 * price}₪`);
  // B2: the marking — exactly two options, nothing chosen, and the save waits for it.
  const marks = form.getByRole('radiogroup', { name: 'איך שולם' }).getByRole('radio');
  await expect(marks).toHaveText([/^שולם במזומן/, /^שולם בבלינק/]);
  for (const m of await marks.all()) await expect(m).toHaveAttribute('aria-checked', 'false');
  await expect(form.getByTestId('staff-order-reason')).toHaveText('יש לסמן איך שולם: „שולם במזומן” או „שולם בבלינק”');
  await expect(save).toBeDisabled();
  await form.getByTestId('staff-order-pay-cash').click();
  await expect(form.getByTestId('staff-order-pay-cash')).toContainText(`אישור: שולמו ${2 * price}₪`);
  await save.click();
  await expect(form).toHaveCount(0);

  const order = (await pool.query<{ id: string; staff_order: boolean; status: string; payment_method: string; payment_recorded_by: string }>(
    `select o.id, o.staff_order, o.status, o.payment_method, o.payment_recorded_by
       from public.chip_orders o join public.chip_order_items i on i.order_id = o.id where i.contact_id = $1`, [made.contact])).rows;
  expect(order).toHaveLength(1);
  expect(order[0]).toMatchObject({ staff_order: true, status: 'paid', payment_method: 'cash', payment_recorded_by: made.clerk });
  made.orders.push(order[0]!.id);

  // B6: it waits in the one list, counted on its tab — and the clerk cannot open it.
  const row = orderRows(page);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('ממתין לשיוך');
  await expect(row.getByTestId('chip-order-row-payment')).toHaveText('מזומן');
  await expect(page.getByRole('tab', { name: /הזמנות/ }).locator('.chip-num')).toBeVisible();
  await expect(row.getByRole('button')).toHaveCount(0);
});

test('a manager completes it — exactly the quantity, then "מוכן לאיסוף" — and it is on the guard\'s pickup screen', async ({ page }) => {
  await page.goto('/chips?view=orders');
  const row = orderRows(page);
  await expect(row).toHaveCount(1);
  await row.click();
  const win = sheet(page);
  const done = win.getByTestId('chip-order-pickup-choice');
  await expect(done).toBeVisible();
  await expect(win.getByTestId('chip-staff-order-note')).toContainText('שולם במזומן');
  const save = win.getByTestId('chip-issue-save');
  const block = win.getByTestId('chip-holder-block');
  const add = async (n: string) => {
    const input = block.getByLabel(/^מספר צ׳יפ/);
    await input.fill(n);
    await input.press('Enter');
    await expect(block.getByText(n, { exact: true })).toBeVisible();
  };
  // One number of two: the save waits, and says why.
  await add(`SO${tag}1`);
  await expect(win.getByTestId('chip-staff-order-count')).toHaveText('הוזמנו 2 צ׳יפים — חסר מספר צ׳יפ אחד');
  await expect(save).toBeDisabled();
  await add(`SO${tag}2`);
  await expect(win.getByTestId('chip-staff-order-count')).toHaveCount(0);
  // C1: no default — the save waits for the choice.
  for (const r of await done.getByRole('radio').all()) await expect(r).toHaveAttribute('aria-checked', 'false');
  await expect(save).toBeDisabled();
  await done.getByTestId('chip-pickup-ready').click();
  await expect(save).toBeEnabled();
  await save.click();
  await expect(win).toHaveCount(0);
  await expect(orderRows(page)).toContainText('מוכן לאיסוף');
  const stored = (await pool.query<{ status: string }>(`select status from public.chip_orders where id = $1`, [made.orders[0]])).rows[0];
  expect(stored?.status).toBe('ready');

  // C3: the guard's pickup screen — the same procedure as a web order ready for pickup.
  await page.goto('/chip-pickup');
  const card = page.getByTestId('chip-pickup-order').filter({ hasText: APT });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(`SO${tag}1`);
});
