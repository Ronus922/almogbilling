import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import ExcelJS from 'exceljs';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';

// The chips tab, 28/11/2026 (Ronen):
//   · a plain table that never scrolls sideways — 1280px and Ronen's 1570px,
//     with long notes (one line, cut) — and 50 rows a page, the files whole;
//   · the holder is the person named on the chip (an order made as owner under
//     another name), the registry's name quietly under it, and the search
//     finds the chip by either;
//   · a renter's lease end: amber within 30 days, red after the end (the row
//     too), "חסר תאריך" without a date; the "שכירות מסתיימת" filter and its
//     count; "הארכת שכירות"; the bell, once per apartment and holder.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

const tag = String(Date.now()).slice(-6);
const APT_NAME = `994${tag}1`;
const APT_LEASE = `994${tag}2`;
const APT_MANY = `994${tag}3`;
const made = { contacts: {} as Record<string, string>, orders: [] as string[] };

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Israel's date `days` from today, YYYY-MM-DD. */
const israelDay = (days: number) => DAY.format(new Date(Date.now() + days * 86_400_000));
const dotted = (ymd: string) => `${ymd.slice(8, 10)}.${ymd.slice(5, 7)}.${ymd.slice(0, 4)}`;

const LONG_ORDERER = `נא למסור את הצ׳יפים רק לבעלת הדירה עצמה, בשעות הערב, אחרי תיאום טלפוני מראש — ${'פרטים נוספים '.repeat(20)}`;
const LONG_GUARD = `לא לתת לאף אחד אחר, גם לא לבני משפחה, בלי אישור בכתב — ${'הערה ארוכה מאוד '.repeat(15)}`;

async function chip(apt: string, values: { number: string; role: string; name: string; lease?: string | null; item?: string | null; status?: 'active' | 'inactive'; issuedAgo?: number }) {
  await pool.query(
    `insert into public.chips (chip_number, chip_type, contact_id, apartment_number, status, resident_role, holder_name,
                               lease_end_date, order_item_id, issued_by_name, deactivation_reason, issued_at)
     values ($1, 'physical', $2, $3, $4, $5, $6, $7, $8, 'מנפיק בדיקה', $9, now() - make_interval(mins => $10))`,
    [values.number, made.contacts[apt], apt, values.status ?? 'active', values.role, values.name, values.lease ?? null, values.item ?? null,
      values.status === 'inactive' ? 'returned' : null, values.issuedAgo ?? 0],
  );
}

test.beforeAll(async () => {
  for (const apt of [APT_NAME, APT_LEASE, APT_MANY]) {
    const c = await pool.query<{ id: string }>(`insert into public.contacts (apartment_number) values ($1) returning id`, [apt]);
    made.contacts[apt] = c.rows[0]!.id;
  }
  // The registry knows another owner than the one who ordered.
  await pool.query(`update public.contacts set owner_name = 'רשום במרשם', owner_phone = '0539300071' where id = $1`, [made.contacts[APT_NAME]]);
  await pool.query(`update public.contacts set tenant_name = 'שוכר במרשם', tenant_phone = '0539300072' where id = $1`, [made.contacts[APT_LEASE]]);

  // An order made as owner under another name, with two long notes.
  const o = await pool.query<{ id: string }>(
    `insert into public.chip_orders
       (full_name, phone_e164, email, address, role, status, total, tracking_token, paid_at, due_at,
        grow_process_id, grow_transaction_id, grow_asmachta, address_street, address_city, address_zip, orderer_note, guard_note,
        guard_note_at, guard_note_by_name)
     values ('בעלת ההזמנה', '+972539300073', 'owner.e2e@example.test', 'רחוב בדיקה 1, חיפה 3300000', 'owner', 'paid', 100, $1, now(), now() + interval '3 days',
             $2, $3, 'e2e', 'רחוב בדיקה 1', 'חיפה', '3300000', $4, $5, now(), 'מנהל בדיקה')
     returning id`,
    [randomBytes(32).toString('base64url'), `e2e-tl-p-${tag}`, `e2e-tl-t-${tag}`, LONG_ORDERER.slice(0, 480), LONG_GUARD.slice(0, 480)],
  );
  made.orders.push(o.rows[0]!.id);
  const item = await pool.query<{ id: string }>(
    `insert into public.chip_order_items (order_id, contact_id, apartment_number, chips_count, unit_price, threshold, price_above, line_total, match_status)
     values ($1, $2, $3, 2, 50, 2, 50, 100, 'unassigned') returning id`,
    [o.rows[0]!.id, made.contacts[APT_NAME], APT_NAME],
  );
  await chip(APT_NAME, { number: `TN${tag}1`, role: 'owner', name: 'בעלת ההזמנה', item: item.rows[0]!.id });
  await chip(APT_NAME, { number: `TN${tag}2`, role: 'owner', name: 'בעלת ההזמנה', item: item.rows[0]!.id });

  // Renters: two chips of one renter ending in 10 days, one renter whose lease
  // ended 2 days ago, one with no date, one far ahead.
  await chip(APT_LEASE, { number: `TL${tag}1`, role: 'tenant', name: 'שוכרת קרובה', lease: israelDay(10) });
  await chip(APT_LEASE, { number: `TL${tag}2`, role: 'tenant', name: 'שוכרת קרובה', lease: israelDay(10) });
  await chip(APT_LEASE, { number: `TL${tag}3`, role: 'tenant', name: 'שוכר שהסתיים', lease: israelDay(-2) });
  await chip(APT_LEASE, { number: `TL${tag}4`, role: 'tenant', name: 'שוכר בלי תאריך', lease: null });
  await chip(APT_LEASE, { number: `TL${tag}5`, role: 'tenant', name: 'שוכר רחוק', lease: israelDay(90) });

  // 55 chips of one apartment — more than one page.
  for (let i = 0; i < 55; i++) await chip(APT_MANY, { number: `TM${tag}${String(i).padStart(2, '0')}`, role: 'other', name: `אורח ${i}`, issuedAgo: i });
});

test.afterAll(async () => {
  const contactIds = Object.values(made.contacts);
  const chips = await pool.query<{ id: string }>(`select id from public.chips where contact_id = any($1::uuid[])`, [contactIds]);
  for (const { id } of chips.rows) {
    await pool.query(`delete from public.chip_events where chip_id = $1`, [id]);
    await pool.query(`delete from public.chips where id = $1`, [id]);
  }
  for (const id of made.orders) await pool.query(`delete from public.chip_orders where id = $1`, [id]);
  await pool.query(`delete from public.notifications where type = 'chip_lease_ending' and source_entity_id = any($1::uuid[])`, [contactIds]);
  for (const id of contactIds) await pool.query(`delete from public.contacts where id = $1`, [id]);
  await pool.end();
});

async function search(page: Page, q: string) {
  await page.getByPlaceholder('חפש לפי מספר צ׳יפ, מספר דירה או שם דייר').fill(q);
}

/** Nothing scrolls sideways — the page, the table — and there is NO scroll
 *  box between the table and the page (<main>, the page's own scroller): the
 *  scrollbar Ronen saw (28/11/2026) was such a box, 1px taller inside than
 *  outside, which a headless browser does not draw. */
async function noSideScroll(page: Page) {
  const m = await page.getByTestId('chips-table').evaluate((table: HTMLElement) => {
    const boxes: { tag: string; over: number }[] = [];
    for (let el: HTMLElement | null = table; el && el.tagName !== 'MAIN' && el !== document.body; el = el.parentElement) {
      const cs = getComputedStyle(el);
      const scroller = /auto|scroll/.test(cs.overflowX) || /auto|scroll/.test(cs.overflowY);
      if (el.scrollWidth - el.clientWidth > 0 || scroller) {
        boxes.push({ tag: `${el.tagName}.${String(el.className).slice(0, 40)}`, over: Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight) });
      }
    }
    const rows = [...table.querySelectorAll<HTMLElement>('[data-testid="chips-row"]')].filter((r) => r.scrollWidth > r.clientWidth).length;
    return { doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, boxes, rows };
  });
  expect(m.doc, 'the page scrolls sideways').toBeLessThanOrEqual(0);
  expect(m.boxes, 'a box around the table scrolls sideways').toEqual([]);
  expect(m.rows, 'a row is wider than the table').toBe(0);
}

test('the holder named in the order, the registry under it; long notes on one line; nothing scrolls sideways at 1280px and 1570px', async ({ page }) => {
  await page.setViewportSize({ width: 1570, height: 900 });
  await page.goto('/chips');
  await search(page, APT_NAME);
  const table = page.getByTestId('chips-table');
  await expect(table.getByTestId('chips-row')).toHaveCount(2);
  const row = table.getByTestId('chips-row').first();
  await expect(row.getByTestId('chips-row-holder')).toHaveText('בעלת ההזמנה');
  await expect(row.getByTestId('chips-row-registry')).toHaveText('במרשם: רשום במרשם');
  await expect(row.getByTestId('chips-row-count')).toHaveText('2');
  await expect(row.getByTestId('chips-status-tag')).toHaveText('פעיל');
  // The notes: one line, cut with an ellipsis; a click opens them in full.
  const notes = row.getByTestId('chips-row-notes');
  await expect(notes).toContainText('מזמין:');
  await expect(notes).toContainText('לשומר:');
  const line = await notes.locator('span').first().evaluate((el) => ({ h: el.clientHeight, lh: parseFloat(getComputedStyle(el).lineHeight), cut: el.scrollWidth > el.clientWidth }));
  expect(line.h, 'the notes take one line').toBeLessThanOrEqual(Math.ceil(line.lh) + 1);
  expect(line.cut, 'the long notes are cut').toBe(true);
  await notes.click();
  await expect(page.getByTestId('chips-row-notes-popup')).toContainText(LONG_ORDERER.slice(0, 40));
  await page.keyboard.press('Escape');

  for (const width of [1570, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(table, `the table (not the cards) at ${width}px`).toBeVisible();
    await noSideScroll(page);
  }

  // The issue window: the holder's name, the registry's beside it — quietly.
  await row.getByTestId('chips-row-number').click();
  const issue = page.getByRole('dialog').filter({ hasText: 'הנפקת צ׳יפ' });
  await expect(issue.locator('input[id^="holder-name-"]').first()).toHaveValue('בעלת ההזמנה');
  await expect(issue.getByTestId('holder-registry-name').first()).toHaveText('במרשם: רשום במרשם');
  await page.keyboard.press('Escape');
  await expect(issue).toHaveCount(0);

  // The search finds the chip by either name.
  await search(page, 'רשום במרשם');
  await expect(table.getByTestId('chips-row').filter({ hasText: `TN${tag}1` })).toHaveCount(1);
  await search(page, 'בעלת ההזמנה');
  await expect(table.getByTestId('chips-row').filter({ hasText: `TN${tag}1` })).toHaveCount(1);

  // A phone: each chip is a card, the same facts — and nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  const card = page.getByTestId('chips-card').filter({ hasText: `TN${tag}1` });
  await expect(card).toContainText('בעלת ההזמנה');
  await expect(card).toContainText('במרשם: רשום במרשם');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('a renter\'s lease end: amber within 30 days, red after it (the row too), "חסר תאריך"; the filter and its count; "הארכת שכירות" clears it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/chips');
  await search(page, APT_LEASE);
  const table = page.getByTestId('chips-table');
  await expect(table.getByTestId('chips-row')).toHaveCount(5);
  const rowOf = (n: number) => table.getByTestId('chips-row').filter({ hasText: `TL${tag}${n}` });
  await expect(rowOf(1).getByTestId('chips-row-lease')).toHaveAttribute('data-lease', 'soon');
  await expect(rowOf(1).getByTestId('chips-row-lease')).toContainText('עוד 10 ימים');
  await expect(rowOf(1).getByTestId('chips-row-lease')).toContainText(dotted(israelDay(10)));
  await expect(rowOf(3).getByTestId('chips-row-lease')).toHaveAttribute('data-lease', 'ended');
  await expect(rowOf(3).getByTestId('chips-row-lease')).toContainText('הסתיים');
  await expect(rowOf(3)).toHaveAttribute('data-lease', 'ended');
  const bg = await rowOf(3).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg, 'the row of an ended lease is light red').not.toBe('rgba(0, 0, 0, 0)');
  await expect(rowOf(4).getByTestId('chips-row-lease')).toHaveText('חסר תאריך');
  await expect(rowOf(5).getByTestId('chips-row-lease')).toHaveAttribute('data-lease', 'plain');
  await expect(rowOf(5).getByTestId('chips-row-lease')).toHaveText(dotted(israelDay(90)));
  // amber / red are the text's colour, not a tag.
  const colour = await rowOf(1).getByTestId('chips-row-lease').locator('span').first().evaluate((el) => getComputedStyle(el).color);
  expect(colour).not.toBe(await rowOf(5).getByTestId('chips-row-lease').locator('span').first().evaluate((el) => getComputedStyle(el).color));

  // The filter: the count on the button is every amber or red chip.
  await search(page, '');
  const expected = (await pool.query<{ n: number }>(
    `select count(*)::int as n from public.chips where status = 'active' and resident_role = 'tenant'
       and (lease_end_date is null or lease_end_date <= (now() at time zone 'Asia/Jerusalem')::date + 30)`,
  )).rows[0]!.n;
  await expect(page.getByTestId('chips-filter-lease-count')).toHaveText(`(${expected})`);
  await page.getByTestId('chips-filter-lease').click();
  for (const n of [1, 2, 3, 4]) await expect(rowOf(n)).toHaveCount(1);
  await expect(rowOf(5)).toHaveCount(0);

  // "הארכת שכירות" on the renter whose lease ended: a new date — the colour goes.
  await rowOf(3).getByTestId('chips-row-number').click();
  const issue = page.getByRole('dialog').filter({ hasText: 'הנפקת צ׳יפ' });
  await expect(issue.getByTestId('chip-holder-block').first()).toBeVisible();
  const extend = issue.getByTestId('chip-lease-extend').first();
  await extend.click();
  const newEnd = israelDay(200);
  await issue.getByTestId('chip-lease-extend-date').fill(newEnd);
  await issue.getByTestId('chip-lease-extend-save').click();
  await expect(page.getByText(`השכירות הוארכה עד ${dotted(newEnd)}`)).toBeVisible();
  await page.keyboard.press('Escape');
  const ids = (await pool.query<{ id: string }>(`select id from public.chips where contact_id = $1 and resident_role = 'tenant'`, [made.contacts[APT_LEASE]])).rows.map((r) => r.id);
  const left = (await pool.query<{ n: number }>(`select count(*)::int as n from public.chips where id = any($1::uuid[]) and lease_end_date <> $2::date`, [ids, newEnd])).rows[0]!.n;
  expect(left, 'every chip of the renters\' block carries the new date').toBe(0);
  expect((await pool.query(`select count(*)::int as n from public.audit_log where action = 'lease_extended' and entity_id = $1`, [made.contacts[APT_LEASE]])).rows[0].n).toBe(1);
  expect((await pool.query(`select count(*)::int as n from public.chip_events where chip_id = any($1::uuid[]) and event_type = 'note'`, [ids])).rows[0].n).toBeGreaterThanOrEqual(4);
  await search(page, APT_LEASE);
  await page.getByTestId('chips-filter-all').click();
  await expect(rowOf(3).getByTestId('chips-row-lease')).toHaveAttribute('data-lease', 'plain');
  await expect(rowOf(3)).not.toHaveAttribute('data-lease', 'ended');
});

test('the bell of a lease: once 30 days before and once at the end, per apartment and holder; its link narrows the tab to the apartment', async ({ page, request }) => {
  // Back to the dates of the fixture (the previous test extended them).
  await pool.query(`update public.chips set lease_end_date = $2 where contact_id = $1 and holder_name = 'שוכרת קרובה'`, [made.contacts[APT_LEASE], israelDay(10)]);
  await pool.query(`update public.chips set lease_end_date = $2 where contact_id = $1 and holder_name = 'שוכר שהסתיים'`, [made.contacts[APT_LEASE], israelDay(-2)]);
  const secret = process.env.BILLING_CRON_SECRET ?? '';
  for (let run = 0; run < 2; run++) {
    await request.post('/api/cron/chip-orders-purge', { headers: { 'x-cron-secret': secret } });
  }
  const admin = (await pool.query<{ id: string }>(`select id from public.users where username = 'e2e-admin'`)).rows[0]!.id;
  const bells = (await pool.query<{ title: string; action_url: string }>(
    `select title, action_url from public.notifications where user_id = $1 and type = 'chip_lease_ending' and source_entity_id = $2 order by title`,
    [admin, made.contacts[APT_LEASE]],
  )).rows;
  // Two renters due — the one ending in 10 days (two chips, ONE notice) and the
  // one that ended; the one without a date and the one far ahead are not.
  expect(bells.map((b) => b.title).sort()).toEqual([
    `השכירות הסתיימה — דירה ${APT_LEASE}`,
    `שכירות מסתיימת בעוד 10 ימים — דירה ${APT_LEASE}`,
  ].sort());
  expect(new Set(bells.map((b) => b.action_url))).toEqual(new Set([`/chips?apartment=${APT_LEASE}`]));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/chips?apartment=${APT_LEASE}`);
  await expect(page.getByTestId('chips-apartment-filter')).toContainText(`דירה ${APT_LEASE}`);
  await expect(page.getByTestId('chips-table').getByTestId('chips-row')).toHaveCount(5);
});

test('50 rows a page: the pager under the table; the Excel file holds the whole result', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/chips');
  await search(page, APT_MANY);
  const table = page.getByTestId('chips-table');
  await expect(table.getByTestId('chips-row')).toHaveCount(50);
  const pager = page.locator('[data-pagination]');
  await expect(pager).toBeVisible();
  await expect(pager.locator('[data-pagination-caption]')).toHaveText('מציג 1–50 מתוך 55');
  await pager.locator('[data-page="2"]').click();
  await expect(table.getByTestId('chips-row')).toHaveCount(5);
  await expect(pager.locator('[data-pagination-caption]')).toHaveText('מציג 51–55 מתוך 55');
  // A header click sorts the whole result and goes back to page 1.
  await page.getByTestId('chips-sort-holder').click();
  await expect(pager.locator('[data-pagination-caption]')).toHaveText('מציג 1–50 מתוך 55');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('chips-export').click()]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync((await download.path())!) as unknown as ArrayBuffer);
  expect(wb.worksheets[0]!.rowCount, 'the header and all 55 rows').toBe(56);
});
