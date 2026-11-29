import { test, expect, type Locator, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';

// Every value under its own header (29/11/2026, Ronen — the last test before
// the residents: in the chips tab the chip numbers 100 / 200 stood beside
// "כרטיס" instead of under "מספר צ׳יפ", and "חסר תאריך" stood beside the order
// number). The cells were always under their header cells — the tracks are
// the same — but what a cell HELD was pushed to its far edge. So this measures
// the INK, not the boxes: for every column of both tables, the start edge
// (the right one — the page is right to left) of the header's text against the
// start edge of every line of what each row holds under it. It also checks that
// a long value in one row moves no column, that "חסר תאריך" is in the row's own
// font, and that the phone cards start every value at one edge.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

/** A proof screenshot — only when a run names a folder for it (never in CI). */
const PROOF_DIR = process.env.CHIP_PROOF_DIR;
async function proof(page: Page, name: string) {
  if (PROOF_DIR) await page.screenshot({ path: `${PROOF_DIR}/${name}.png` });
}

const tag = String(Date.now()).slice(-6);
const APT = `995${tag}1`;
const APT_ORDER = `995${tag}2`;
const made = { contacts: {} as Record<string, string>, orders: [] as string[] };

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });
const israelDay = (days: number) => DAY.format(new Date(Date.now() + days * 86_400_000));

async function chip(apt: string, v: { number: string; role: string; name: string; lease?: string | null; item?: string | null; status?: 'active' | 'inactive'; issuer?: string; ago: number }) {
  await pool.query(
    `insert into public.chips (chip_number, chip_type, contact_id, apartment_number, status, resident_role, holder_name,
                               lease_end_date, order_item_id, issued_by_name, deactivation_reason, issued_at)
     values ($1, 'physical', $2, $3, $4, $5, $6, $7, $8, $9, $10, now() - make_interval(mins => $11))`,
    [v.number, made.contacts[apt], apt, v.status ?? 'active', v.role, v.name, v.lease ?? null, v.item ?? null,
      v.issuer ?? 'מנפיק בדיקה', v.status === 'inactive' ? 'returned' : null, v.ago],
  );
}

async function order(apt: string, v: { name: string; role: string; status: string; note?: string; guard?: boolean; chips: number }) {
  const o = await pool.query<{ id: string }>(
    `insert into public.chip_orders
       (full_name, phone_e164, email, address, role, status, total, tracking_token, paid_at, due_at,
        grow_process_id, grow_transaction_id, grow_asmachta, address_street, address_city, address_zip, orderer_note,
        guard_note, guard_note_at, guard_note_by_name)
     values ($1, '+972539300081', 'cols.e2e@example.test', 'רחוב בדיקה 1, חיפה 3300000', $2, $3, $4, $5, now(), now() + interval '3 days',
             $6, $7, 'e2e', 'רחוב בדיקה 1', 'חיפה', '3300000', $8, $9, $10, $11)
     returning id`,
    [v.name, v.role, v.status, v.chips * 50, randomBytes(32).toString('base64url'), `e2e-tc-p-${tag}-${made.orders.length}`,
      `e2e-tc-t-${tag}-${made.orders.length}`, v.note ?? null, v.guard ? 'למסור רק לבעל הדירה' : null, v.guard ? new Date() : null, v.guard ? 'מנהל בדיקה' : null],
  );
  made.orders.push(o.rows[0]!.id);
  const item = await pool.query<{ id: string }>(
    `insert into public.chip_order_items (order_id, contact_id, apartment_number, chips_count, unit_price, threshold, price_above, line_total, match_status)
     values ($1, $2, $3, $4, 50, 2, 50, $5, 'unassigned') returning id`,
    [o.rows[0]!.id, made.contacts[apt], apt, v.chips, v.chips * 50],
  );
  return { id: o.rows[0]!.id, item: item.rows[0]!.id };
}

test.beforeAll(async () => {
  for (const apt of [APT, APT_ORDER]) {
    const c = await pool.query<{ id: string }>(`insert into public.contacts (apartment_number) values ($1) returning id`, [apt]);
    made.contacts[apt] = c.rows[0]!.id;
  }
  await pool.query(`update public.contacts set owner_name = 'בעלים במרשם', owner_phone = '0539300082', tenant_name = 'שוכר במרשם', tenant_phone = '0539300083' where id = $1`, [made.contacts[APT]]);

  // An order the chips of the first rows were issued for (the order column, the notes column).
  const o = await order(APT, { name: 'מזמין העמודות', role: 'tenant', status: 'paid', note: 'נא למסור בערב', guard: true, chips: 2 });
  // The rows of Ronen's screenshot: a renter with no lease date, two chips, short numbers.
  await chip(APT, { number: `1${tag}`, role: 'tenant', name: 'שוכר במרשם', item: o.item, ago: 1 });
  await chip(APT, { number: `2${tag}`, role: 'tenant', name: 'שוכר במרשם', item: o.item, ago: 2 });
  // Every other state of the lease cell, an inactive chip, an owner, a guest.
  await chip(APT, { number: `3${tag}`, role: 'tenant', name: 'שוכרת קרובה', lease: israelDay(11), ago: 3 });
  await chip(APT, { number: `4${tag}`, role: 'tenant', name: 'שוכר שהסתיים', lease: israelDay(-3), ago: 4 });
  await chip(APT, { number: `5${tag}`, role: 'tenant', name: 'שוכר רחוק', lease: israelDay(200), ago: 5 });
  await chip(APT, { number: `6${tag}`, role: 'owner', name: 'בעלים במרשם', status: 'inactive', ago: 6 });
  // One row with a long value in every free-text column: nothing may move.
  await chip(APT, {
    number: `LONGCHIPNUMBER${tag}9876543210`, role: 'other', ago: 7,
    name: 'אורח עם שם ארוך מאוד מאוד שנמשך על פני הרבה מאוד מילים בלי סוף נראה לעין',
    issuer: 'מנפיקה עם שם ארוך במיוחד שלא נגמר לעולם ועד',
  });

  // The orders tab: three orders of different shapes.
  await order(APT_ORDER, { name: 'מזמינה ראשונה', role: 'owner', status: 'paid', chips: 1 });
  await order(APT_ORDER, { name: 'מזמין עם שם ארוך מאוד שנמשך על פני הרבה מילים', role: 'tenant', status: 'paid', note: 'הערה', chips: 3 });
  await order(APT_ORDER, { name: 'מזמין שלישי', role: 'owner', status: 'paid', guard: true, chips: 10 });
});

test.afterAll(async () => {
  const contactIds = Object.values(made.contacts);
  const chips = await pool.query<{ id: string }>(`select id from public.chips where contact_id = any($1::uuid[])`, [contactIds]);
  for (const { id } of chips.rows) {
    await pool.query(`delete from public.chip_events where chip_id = $1`, [id]);
    await pool.query(`delete from public.chips where id = $1`, [id]);
  }
  for (const id of made.orders) await pool.query(`delete from public.chip_orders where id = $1`, [id]);
  for (const id of contactIds) await pool.query(`delete from public.contacts where id = $1`, [id]);
  await pool.end();
});

interface ColumnReport { columns: string[]; rows: number; off: string[] }

/**
 * For every column of a table: where the header's text starts against where
 * every line of each row's cell starts. "Ink" is the text itself (each text
 * node's own boxes) and any pill — an element with a background and padding —
 * never a wrapper box: a wrapper as wide as the column would hide text pushed
 * to its far edge, which is exactly the fault this guards against.
 */
function columnsUnderHeaders(table: Locator, sel: { head: string; row: string }): Promise<ColumnReport> {
  return table.evaluate((root, s) => {
    type Box = { left: number; right: number; top: number; bottom: number };
    const inkOf = (el: Element): Box[] => {
      const boxes: Box[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
        if (n.nodeType === Node.TEXT_NODE) {
          if (!n.textContent || !n.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) boxes.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
        } else if (n !== el) {
          const cs = getComputedStyle(n as Element);
          const filled = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
          if (filled && parseFloat(cs.paddingRight) > 0) {
            const r = (n as Element).getBoundingClientRect();
            if (r.width > 0 && r.height > 0) boxes.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
          }
        }
      }
      return boxes;
    };
    /** The lines of a cell: boxes that overlap vertically are one line. */
    const linesOf = (boxes: Box[]): Box[] => {
      const lines: Box[] = [];
      for (const b of [...boxes].sort((x, y) => x.top - y.top)) {
        const line = lines.find((l) => Math.min(l.bottom, b.bottom) - Math.max(l.top, b.top) > 0.5 * Math.min(l.bottom - l.top, b.bottom - b.top));
        if (line) {
          line.left = Math.min(line.left, b.left); line.right = Math.max(line.right, b.right);
          line.top = Math.min(line.top, b.top); line.bottom = Math.max(line.bottom, b.bottom);
        } else lines.push({ ...b });
      }
      return lines;
    };
    const round = (n: number) => Math.round(n * 10) / 10;
    const off: string[] = [];
    const heads = [...root.querySelectorAll<HTMLElement>(`${s.head} [data-col]`)].filter((h) => h.getBoundingClientRect().width > 0);
    const rows = [...root.querySelectorAll<HTMLElement>(s.row)];
    for (const head of heads) {
      const col = head.dataset.col!;
      const label = linesOf(inkOf(head))[0];
      if (!label) { off.push(`${col}: the header has no text`); continue; }
      const headBox = head.getBoundingClientRect();
      const headAlign = getComputedStyle(head).textAlign;
      if (headAlign !== 'start' && headAlign !== 'right') off.push(`${col}: the header is aligned ${headAlign}`);
      // The header's own text starts at the header cell's start edge (its padding aside).
      const headStart = headBox.right - parseFloat(getComputedStyle(head).paddingRight);
      if (Math.abs(label.right - headStart) > 1) off.push(`${col}: the header's text is ${round(label.right - headStart)}px away from the start of its cell`);
      rows.forEach((row, n) => {
        const cell = row.querySelector<HTMLElement>(`[data-col="${col}"]`);
        if (!cell) { off.push(`${col}, row ${n + 1}: no cell`); return; }
        const box = cell.getBoundingClientRect();
        if (Math.abs(box.left - headBox.left) > 0.5 || Math.abs(box.right - headBox.right) > 0.5) {
          off.push(`${col}, row ${n + 1}: the cell (${round(box.left)}–${round(box.right)}) is not under the header cell (${round(headBox.left)}–${round(headBox.right)})`);
        }
        const align = getComputedStyle(cell).textAlign;
        if (align !== headAlign) off.push(`${col}, row ${n + 1}: aligned ${align}, the header ${headAlign}`);
        linesOf(inkOf(cell)).forEach((line, k) => {
          const away = line.right - label.right;
          if (Math.abs(away) > 1) off.push(`${col}, row ${n + 1}, line ${k + 1}: starts ${round(away)}px away from its header's text`);
        });
      });
    }
    return { columns: heads.map((h) => h.dataset.col!), rows: rows.length, off };
  }, sel);
}

const CHIP_COLUMNS = ['apartment', 'holder', 'role', 'number', 'type', 'count', 'status', 'issued', 'lease', 'order', 'issuer', 'notes'];

test('the chips tab: in every column the value starts where its header starts — at 1570px, 1440px and 1280px; a long value moves nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1570, height: 900 });
  await page.goto('/chips');
  await page.getByPlaceholder('חפש לפי מספר צ׳יפ, מספר דירה או שם דייר').fill(APT);
  const table = page.getByTestId('chips-table');
  await expect(table.getByTestId('chips-row')).toHaveCount(7);

  for (const width of [1570, 1440, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(table, `the table (not the cards) at ${width}px`).toBeVisible();
    const report = await columnsUnderHeaders(table, { head: '[data-testid="chips-head"]', row: '[data-testid="chips-row"]' });
    expect(report.columns, `the columns at ${width}px`).toEqual(CHIP_COLUMNS);
    expect(report.rows).toBe(7);
    expect(report.off, `values that are not under their header at ${width}px`).toEqual([]);
    await proof(page, `sandbox-chips-table-${width}`);
  }

  // The numbers of Ronen's screenshot, by name: the chip number under "מספר
  // צ׳יפ" (not beside the chip type), and the order number under "הזמנה" —
  // at his own width, where a column has room to show where its value stands.
  await page.setViewportSize({ width: 1570, height: 900 });
  const row = table.getByTestId('chips-row').filter({ hasText: `1${tag}` });
  const startOf = (l: Locator) => l.evaluate((el) => {
    const r = document.createRange(); r.selectNodeContents(el);
    return Math.max(...[...r.getClientRects()].map((x) => x.right));
  });
  const head = (col: string) => table.locator(`[data-testid="chips-head"] [data-col="${col}"]`);
  expect(Math.abs(await startOf(row.locator('[data-col="number"] .chip-num')) - await startOf(head('number')))).toBeLessThanOrEqual(1);
  expect(Math.abs(await startOf(row.locator('[data-col="order"] .chip-num')) - await startOf(head('order')))).toBeLessThanOrEqual(1);
  expect(Math.abs(await startOf(row.getByTestId('chips-row-lease-text')) - await startOf(head('lease')))).toBeLessThanOrEqual(1);
  // …and the chip number is nowhere near the next column's value.
  const numberEnd = await row.locator('[data-col="number"] .chip-num').evaluate((el) => el.getBoundingClientRect().left);
  const typeStart = await startOf(row.locator('[data-col="type"]'));
  expect(numberEnd - typeStart, 'the chip number keeps its distance from the chip type').toBeGreaterThan(20);
});

test('"חסר תאריך" is written in the row\'s own font, size and weight — only the colour differs; so are the other lease words', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/chips');
  await page.getByPlaceholder('חפש לפי מספר צ׳יפ, מספר דירה או שם דייר').fill(APT);
  const table = page.getByTestId('chips-table');
  await expect(table.getByTestId('chips-row')).toHaveCount(7);
  const cases: [string, string, string][] = [[`1${tag}`, 'missing', 'חסר תאריך'], [`3${tag}`, 'soon', 'עוד 11 ימים'], [`4${tag}`, 'ended', 'הסתיים']];
  for (const [number, kind, words] of cases) {
    const row = table.getByTestId('chips-row').filter({ hasText: number });
    await expect(row.getByTestId('chips-row-lease')).toHaveAttribute('data-lease', kind);
    await expect(row.getByTestId('chips-row-lease-text')).toHaveText(words);
    // Both fonts are read in ONE pass over the row, so a re-render of the list
    // between two reads cannot hand back a detached cell.
    await expect.poll(() => row.evaluate((r) => {
      const of = (el: Element | null) => {
        if (!el || !el.isConnected) return null;
        const cs = getComputedStyle(el);
        return { family: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight, colour: cs.color };
      };
      const lease = of(r.querySelector('[data-testid="chips-row-lease-text"]'));
      const plain = of(r.querySelector('[data-col="role"]'));
      if (!lease || !plain || !plain.size) return 'not drawn yet';
      const same = lease.family === plain.family && lease.size === plain.size && lease.weight === plain.weight;
      return `${same ? 'the row\'s font' : `another font: ${lease.family} ${lease.size} ${lease.weight} against ${plain.family} ${plain.size} ${plain.weight}`}; ${lease.colour === plain.colour ? 'the same colour' : 'its own colour'}`;
    }), `"${words}" against the row's text`).toBe('the row\'s font; its own colour');
  }
  // Still only the status is a tag: nothing in the lease cell has a background.
  const filled = await table.locator('[data-col="lease"]').evaluateAll((cells) => cells.flatMap((c) => [c, ...c.querySelectorAll('*')])
    .filter((el) => { const bg = getComputedStyle(el).backgroundColor; return bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent'; }).length);
  expect(filled).toBe(0);
});

test('the orders tab: in every column the value starts where its header starts — at 1570px, 1440px and 1280px', async ({ page }) => {
  await page.setViewportSize({ width: 1570, height: 900 });
  await page.goto('/chips?view=orders');
  const table = page.getByTestId('chip-orders-table');
  await expect(table.getByTestId('chip-order-row').filter({ hasText: APT_ORDER })).toHaveCount(3);
  for (const width of [1570, 1440, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(table, `the table (not the cards) at ${width}px`).toBeVisible();
    const report = await columnsUnderHeaders(table, { head: '[data-testid="chip-orders-head"]', row: '[data-testid="chip-order-row"]' });
    expect(report.columns.slice(0, 9), `the columns at ${width}px`).toEqual(expect.arrayContaining(['number', 'orderer', 'apartment', 'quantity', 'payment', 'invoice', 'status']));
    expect(report.rows).toBeGreaterThanOrEqual(3);
    expect(report.off, `values that are not under their header at ${width}px`).toEqual([]);
    await proof(page, `sandbox-orders-table-${width}`);
  }
});

test('a phone: each chip is a card whose labels start at one edge and whose values start at one edge', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/chips');
  await page.getByPlaceholder('חפש לפי מספר צ׳יפ, מספר דירה או שם דייר').fill(APT);
  const cards = page.getByTestId('chips-card');
  await expect(cards).toHaveCount(7);
  const off = await cards.evaluateAll((els) => {
    const out: string[] = [];
    const textStart = (el: Element): number | null => {
      const rights: number[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
        if (n.nodeType === Node.TEXT_NODE) {
          if (!n.textContent || !n.textContent.trim()) continue;
          const range = document.createRange(); range.selectNodeContents(n);
          for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) rights.push(r.right);
        } else if (n !== el) {
          const cs = getComputedStyle(n as Element);
          if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent' && parseFloat(cs.paddingRight) > 0) rights.push((n as Element).getBoundingClientRect().right);
        }
      }
      return rights.length ? Math.max(...rights) : null;
    };
    els.forEach((card, n) => {
      const labels = [...card.querySelectorAll('dt')];
      const values = [...card.querySelectorAll('dd')];
      if (labels.length !== 12 || values.length !== 12) out.push(`card ${n + 1}: ${labels.length} labels, ${values.length} values`);
      const labelEdge = labels[0]!.getBoundingClientRect().right;
      const valueEdge = values[0]!.getBoundingClientRect().right;
      labels.forEach((dt, k) => { const s = textStart(dt); if (s === null || Math.abs(s - labelEdge) > 1) out.push(`card ${n + 1}, label ${k + 1}: starts ${s === null ? 'nowhere' : Math.round((s - labelEdge) * 10) / 10}px off`); });
      values.forEach((dd, k) => { const s = textStart(dd); if (s !== null && Math.abs(s - valueEdge) > 1) out.push(`card ${n + 1}, value ${k + 1}: starts ${Math.round((s - valueEdge) * 10) / 10}px off`); });
      if (card.scrollWidth > card.clientWidth) out.push(`card ${n + 1}: wider than itself`);
    });
    return out;
  });
  expect(off).toEqual([]);
  await proof(page, 'sandbox-chips-cards-phone-390');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
