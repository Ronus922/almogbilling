import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { createHash, randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { MAILPIT_URL, mailpitMessages, saveSmtpSettings } from './helpers';

// The SHORT tracking link of a chip order (29/11/2026, Ronen: the link in the
// WhatsApp message filled the screen).
//
//   · every order has a short code — 10 characters, no look-alikes — and
//     https://<site>/t/<code> opens the same public tracking page;
//   · the confirmation screen, the WhatsApp message and the email carry the
//     short link, and nowhere the long one;
//   · the long link (/chip-order/track/<token>) that was sent before still
//     opens the same page;
//   · a code typed in capitals is the same code;
//   · a wrong code and a malformed code get the SAME answer an unknown long
//     token gets (404, nothing about any order);
//   · guessing is counted per visitor address: after 10 failed attempts in 10
//     minutes that address gets the neutral answer for a REAL code too, while
//     another address — and a resident who opens their own link again and
//     again — is not touched.
//
// The order is made the way a resident makes one: the public form, opened
// with this file's own test link (CI has no PayPlus: the button saves the
// order and ends it on the server — no charge), so the messages are the real
// ones: WhatsApp to the Green API stand-in, email to Mailpit. The previous
// test-mode settings row comes back at the end. Every visitor here has an
// X-Real-IP of its own (the address the app trusts), so the failed attempts of
// this file never land in the bucket the other files share; its own rows of
// the limiter are removed by their exact bucket names, before and after.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

const STUB = `http://127.0.0.1:${process.env.E2E_GREENAPI_PORT ?? 3110}`;
const tag = String(Date.now()).slice(-6);
const APT = `986${tag}1`;
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
const CODE_RE = new RegExp(`^[${ALPHABET}]{10}$`);
const EMAIL = `short-link.${tag}@example.test`;
const phoneDigits = `05397${String(Date.now()).slice(-5)}`;
const phoneE164 = `+972${phoneDigits.slice(1)}`;

/** The visitors of this file (TEST-NET-3 — never a real address). */
const IP = {
  order: `203.0.113.${1 + (Number(tag) % 50)}`, // the resident who orders and opens the links
  wrong: `203.0.113.${60 + (Number(tag) % 50)}`, // a few wrong codes — under the limit
  guesser: `203.0.113.${120 + (Number(tag) % 50)}`, // past the limit
  neighbour: `203.0.113.${180 + (Number(tag) % 50)}`, // someone else, meanwhile
};
/** The limiter's bucket of one address (src/app/t/[code]/page.tsx). */
const bucketOf = (ip: string) => `chip-order:short-link:failed:ip:${ip}`;
const FAILED_MAX = 10;

const state = { orderId: '', orderNumber: 0, code: '', token: '', href: '' };
const saved: { testMode: unknown } = { testMode: undefined };
const made = { contacts: [] as string[] };
const contexts: BrowserContext[] = [];
let link = '';

async function clearBuckets() {
  await pool.query(`delete from public.auth_rate_limits where bucket = any($1::text[])`, [Object.values(IP).map(bucketOf)]);
}
async function failedHits(ip: string): Promise<number> {
  return (await pool.query<{ n: number }>(`select count(*)::int as n from public.auth_rate_limits where bucket = $1`, [bucketOf(ip)])).rows[0]!.n;
}

/** A cookie-less visitor with the given address. */
async function visitor(browser: Browser, ip: string, phone = false): Promise<Page> {
  const ctx = await browser.newContext({
    storageState: { cookies: [], origins: [] },
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    extraHTTPHeaders: { 'X-Real-IP': ip },
  });
  contexts.push(ctx);
  return ctx.newPage();
}

/** A well-formed code that no order holds. */
async function unusedCode(): Promise<string> {
  for (;;) {
    const code = Array.from(randomBytes(10), (b) => ALPHABET[b % ALPHABET.length]).join('');
    if ((await pool.query(`select 1 from public.chip_orders where short_code = $1`, [code])).rowCount === 0) return code;
  }
}

/** What a visitor sees of a page that is "not there": the status and the text. */
async function neutral(page: Page, path: string): Promise<{ status: number | undefined; text: string }> {
  const res = await page.goto(path);
  return { status: res?.status(), text: (await page.locator('body').innerText()).replace(/\s+/g, ' ').trim() };
}

test.describe.serial('the short tracking link of a chip order', () => {
  test.beforeAll(async () => {
    await clearBuckets();
    const c = await pool.query<{ id: string }>(`insert into public.contacts (apartment_number) values ($1) returning id`, [APT]);
    made.contacts.push(c.rows[0]!.id);
    // The test link: this file's own token (the previous row comes back at the end).
    const before = await pool.query<{ value: unknown }>(`select value from public.app_settings where key = 'chip_orders_test_mode'`);
    saved.testMode = before.rows[0]?.value ?? null;
    const token = randomBytes(32).toString('base64url');
    const value = { enabled: true, tokenHash: createHash('sha256').update(token, 'utf8').digest('hex'), linkCreatedAt: new Date().toISOString() };
    await pool.query(
      `insert into public.app_settings (key, value) values ('chip_orders_test_mode', $1::jsonb)
       on conflict (key) do update set value = excluded.value`,
      [JSON.stringify(value)],
    );
    link = `/chip-order?test=${token}`;
  });

  test.afterAll(async () => {
    for (const c of contexts) await c.close().catch(() => undefined);
    await clearBuckets();
    if (state.orderId) await pool.query(`delete from public.chip_orders where id = $1 and is_test`, [state.orderId]);
    for (const id of made.contacts) await pool.query(`delete from public.contacts where id = $1`, [id]);
    if (saved.testMode === null) await pool.query(`delete from public.app_settings where key = 'chip_orders_test_mode'`);
    else if (saved.testMode !== undefined) await pool.query(`update public.app_settings set value = $1::jsonb where key = 'chip_orders_test_mode'`, [JSON.stringify(saved.testMode)]);
    await pool.end();
  });

  test('an order of the public form: the confirmation screen, the WhatsApp message and the email carry /t/<code> — and nowhere the long link', async ({ browser, request }) => {
    // The email of the order goes through the SMTP account of the settings (→ Mailpit).
    await saveSmtpSettings(request);
    const page = await visitor(browser, IP.order, true);
    await page.goto(link);
    await expect(page.getByTestId('chip-order-test-banner')).toHaveText('מצב בדיקה, אין חיוב');

    const row = page.getByTestId('chip-order-line').nth(0);
    await row.getByLabel('שם מלא').fill('בודק קישור');
    await row.getByRole('button', { name: 'דירה, שורה 1' }).click();
    await page.getByLabel('חיפוש לפי מספר דירה').fill(APT);
    await page.getByLabel('חיפוש לפי מספר דירה').press('Enter');
    await expect(row.getByRole('button', { name: 'דירה, שורה 1' })).toHaveText(`דירה ${APT}`);
    await row.getByLabel('טלפון נייד').fill(phoneDigits);
    await row.getByLabel('מייל').fill(EMAIL);
    await page.locator('#co-street').fill('רחוב הבדיקה 7');
    await page.locator('#co-city').fill('חיפה');
    await page.locator('#co-zip').fill('3300000');
    await page.getByRole('checkbox', { name: /הפרטים שמסרתי הינם נכונים/ }).check();
    const pay = page.getByTestId('chip-order-pay');
    await expect(pay).toBeEnabled();
    await pay.click();

    const done = page.getByTestId('chip-order-confirmation');
    await expect(done).toBeVisible();

    // The order, as the table holds it: a code of its own, in the right shape.
    const o = (await pool.query<{ id: string; order_number: number; short_code: string; tracking_token: string; is_test: boolean; status: string }>(
      `select id, order_number, short_code, tracking_token, is_test, status
         from public.chip_orders where phone_e164 = $1 order by created_at desc limit 1`, [phoneE164],
    )).rows[0]!;
    state.orderId = o.id;
    state.orderNumber = o.order_number;
    state.code = o.short_code;
    state.token = o.tracking_token;
    expect(o).toMatchObject({ is_test: true, status: 'paid' });
    expect(o.short_code).toMatch(CODE_RE);
    expect(o.tracking_token.toLowerCase()).not.toContain(o.short_code);

    // The confirmation screen: one line with the short link — the site's
    // address, /t/ and the code; shown without the scheme, a 44px target.
    const line = done.getByTestId('chip-order-confirmation-track');
    await expect(line).toContainText('מעקב אחרי ההזמנה:');
    const anchor = done.getByTestId('chip-order-confirmation-track-link');
    const href = (await anchor.getAttribute('href')) ?? '';
    const parts = /^(https?:\/\/[^/]+)\/t\/([^/?#]+)$/.exec(href);
    expect(parts, href).not.toBeNull();
    expect(parts![2]).toBe(o.short_code);
    state.href = href;
    await expect(anchor).toHaveText(href.replace(/^https?:\/\//, ''));
    expect((await anchor.boundingBox())!.height, 'a 44px touch target on a phone').toBeGreaterThanOrEqual(44);
    await expect(done).not.toContainText('chip-order/track');
    await expect(done).not.toContainText(o.tracking_token);
    // …and the screen still fits the narrowest phone.
    await page.setViewportSize({ width: 320, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 390, height: 844 });

    // The "received & paid" message, on both channels.
    await expect.poll(async () => (await pool.query<{ channel: string; status: string }>(
      `select channel, status from public.chip_order_notifications where order_id = $1 and kind = 'paid' order by channel`, [o.id],
    )).rows, { timeout: 30_000 }).toEqual([{ channel: 'email', status: 'sent' }, { channel: 'whatsapp', status: 'sent' }]);

    const chatId = `${phoneE164.slice(1)}@c.us`;
    const sent = (await (await fetch(`${STUB}/__messages?chatId=${encodeURIComponent(chatId)}`)).json()) as { messages: { message: string }[] };
    const wa = sent.messages.at(-1)?.message ?? '';
    expect(wa).toContain(`מעקב אחרי ההזמנה: ${href}`);
    expect(wa).not.toContain('chip-order/track');
    expect(wa).not.toContain(o.tracking_token);
    // The link is the last thing of its line: the code, and nothing glued to it.
    expect(wa.split('\n').some((l) => l.trim() === `מעקב אחרי ההזמנה: ${href}`)).toBe(true);

    const mails = (await mailpitMessages(request)).filter((m) => m.To.some((t) => t.Address === EMAIL));
    expect(mails).toHaveLength(1);
    const mail = (await (await request.get(`${MAILPIT_URL}/api/v1/message/${mails[0]!.ID}`)).json()) as { Text: string; HTML: string };
    expect(mail.Text).toContain(`מעקב אחרי ההזמנה: ${href}`);
    expect(mail.HTML).toContain(`<a href="${href}"`);
    for (const body of [mail.Text, mail.HTML]) {
      expect(body).not.toContain('chip-order/track');
      expect(body).not.toContain(o.tracking_token);
    }
  });

  test('the short link opens the tracking page — in capitals too — and the long link still opens the same page', async ({ browser }) => {
    const page = await visitor(browser, IP.order);

    const short = await page.goto(`/t/${state.code}`);
    expect(short?.status()).toBe(200);
    // The code in the address is a secret, like the long token: the page sends
    // no Referer with anything it loads, and is never cached (next.config.ts).
    expect(short?.headers()['referrer-policy']).toBe('no-referrer');
    expect(short?.headers()['cache-control']).toContain('no-store');
    const track = page.getByTestId('chip-order-track');
    await expect(track).toBeVisible();
    await expect(track.getByRole('heading', { level: 2 })).toHaveText(`הזמנה ${state.orderNumber}`);
    await expect(track.getByRole('list', { name: 'שלבי ההזמנה' })).toBeVisible();
    // The public page: no index, and nothing of the order's long token in it.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    expect(await page.content()).not.toContain(state.token);
    const shortText = (await track.innerText()).replace(/\s+/g, ' ').trim();

    // A code retyped in capitals is the same code.
    const upper = await page.goto(`/t/${state.code.toUpperCase()}`);
    expect(upper?.status()).toBe(200);
    await expect(page.getByTestId('chip-order-track').getByRole('heading', { level: 2 })).toHaveText(`הזמנה ${state.orderNumber}`);

    // The long link that was sent before: the same page, word for word.
    const long = await page.goto(`/chip-order/track/${state.token}`);
    expect(long?.status()).toBe(200);
    const longTrack = page.getByTestId('chip-order-track');
    await expect(longTrack.getByRole('heading', { level: 2 })).toHaveText(`הזמנה ${state.orderNumber}`);
    expect((await longTrack.innerText()).replace(/\s+/g, ' ').trim()).toBe(shortText);

    // A resident who opens their own link again and again is never counted.
    for (let i = 0; i < FAILED_MAX + 3; i++) expect((await page.request.get(`/t/${state.code}`)).status()).toBe(200);
    expect(await failedHits(IP.order)).toBe(0);
  });

  test('a wrong code and a malformed code get the same answer as an unknown long token: 404, nothing about any order', async ({ browser }) => {
    const page = await visitor(browser, IP.wrong);
    const unknownToken = await neutral(page, `/chip-order/track/${randomBytes(32).toString('base64url')}`);
    expect(unknownToken.status).toBe(404);

    const wrong = await neutral(page, `/t/${await unusedCode()}`);
    expect(wrong).toEqual(unknownToken);
    await expect(page.getByTestId('chip-order-track')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('הזמנה');

    for (const bad of ['abc', `${state.code}x`, state.code.slice(0, 9), `${state.code.slice(0, 9)}0`, `${state.code.slice(0, 9)}l`, 'קוד-מעקב-1']) {
      expect(await neutral(page, `/t/${encodeURIComponent(bad)}`), bad).toEqual(unknownToken);
    }
    // The long token is not a code, and the code is not a token.
    expect(await neutral(page, `/t/${state.token}`)).toEqual(unknownToken);
    expect(await neutral(page, `/chip-order/track/${state.code}`)).toEqual(unknownToken);
    // No payment route takes a short code.
    for (const path of ['session', 'status']) {
      const r = await page.request.post(`/api/public/chip-order/payplus/${path}`, { data: { trackingToken: state.code } });
      expect(r.status(), path).toBeGreaterThanOrEqual(400);
    }

    // Each of the eight wrong /t/ requests above was counted — under the limit,
    // so the real code still opens for this address.
    expect(await failedHits(IP.wrong)).toBe(8);
    expect((await page.goto(`/t/${state.code}`))?.status()).toBe(200);
    await expect(page.getByTestId('chip-order-track')).toBeVisible();
    expect(await failedHits(IP.wrong)).toBe(8);
  });

  test('guessing is limited per address: after 10 failed attempts a real code gets the neutral answer too — for that address only', async ({ browser }) => {
    const guesser = await visitor(browser, IP.guesser);
    const unknownToken = await neutral(guesser, `/chip-order/track/${randomBytes(32).toString('base64url')}`);

    // Before the limit the real code opens for this address.
    expect((await guesser.request.get(`/t/${state.code}`)).status()).toBe(200);
    for (let i = 0; i < FAILED_MAX; i++) {
      expect((await guesser.request.get(`/t/${await unusedCode()}`)).status(), `guess ${i + 1}`).toBe(404);
    }
    expect(await failedHits(IP.guesser)).toBe(FAILED_MAX);

    // At the limit: the real code is "not there" — the very answer of a wrong
    // one — and further guesses are not even recorded.
    expect(await neutral(guesser, `/t/${state.code}`)).toEqual(unknownToken);
    await expect(guesser.getByTestId('chip-order-track')).toHaveCount(0);
    expect((await guesser.request.get(`/t/${await unusedCode()}`)).status()).toBe(404);
    expect(await failedHits(IP.guesser)).toBe(FAILED_MAX);
    // The long link is not behind this limiter.
    expect((await guesser.request.get(`/chip-order/track/${state.token}`)).status()).toBe(200);

    // Another address, at the same moment: untouched.
    const neighbour = await visitor(browser, IP.neighbour);
    expect((await neighbour.goto(`/t/${state.code}`))?.status()).toBe(200);
    await expect(neighbour.getByTestId('chip-order-track')).toBeVisible();
    expect(await failedHits(IP.neighbour)).toBe(0);

    // Once the window has passed (the hits aged out), the address is served again.
    await pool.query(`update public.auth_rate_limits set hit_at = hit_at - interval '11 minutes' where bucket = $1`, [bucketOf(IP.guesser)]);
    expect((await guesser.goto(`/t/${state.code}`))?.status()).toBe(200);
    await expect(guesser.getByTestId('chip-order-track')).toBeVisible();
  });
});
