import { test, expect, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { StorageStub } from './visitors-stubs';

// /chip-order — the card fields BEFORE the agreement boxes (28/11/2026, Ronen).
//
// The resident fills the form top to bottom, the card included: the payment
// window (PayPlus hosted fields, the wallet buttons) opens as soon as the
// order's details are complete — for a renter, with the lease, which travels
// with the save that opens the window. Only the final button "תשלום מאובטח"
// (and the wallet buttons, which charge on their own click) waits for the
// boxes, with a line that says what is missing. Consent is recorded on the
// server BEFORE any charge: a press saves it first and charges only after the
// server confirmed; a failed save charges nothing and keeps everything typed.
//
// CI has no PayPlus, and the main e2e server draws no card (cardPayment=false).
// So this file starts a SECOND server of the same build, on its own port, with
// placeholder PayPlus sandbox values: the test link then draws the card step.
// Nothing reaches PayPlus — the browser stands in for it:
//   · the processor's SDK is a fake (window.PayPlusHostedFieldsDom, defined
//     before the page loads, so the real bundle is never fetched): it puts
//     plain inputs where the hosted-field frames go, can offer a wallet, and
//     records every charge it is asked for;
//   · POST /payplus/session answers a fake session for the saved order's
//     total (read from the DB), and records what the DB held at that moment;
//   · POST /payplus/status answers "paid" — it is asked only after a charge.
// The order save (POST /api/public/chip-order) is the real route on the real
// (throwaway) database, with the lease in the stand-in Storage.
//
// The same server serves the reception window (02/12/2026): with the sandbox
// placeholders an admin is offered "אשראי" (test mode), and its two routes
// (…/reception/card, …/card/status) are answered by the browser the same way.
// The admin is a user row with a session row (removed by their exact ids).

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

const PORT = Number(process.env.E2E_CARD_PORT ?? 3102);
const BASE = `http://localhost:${PORT}`;
const tag = String(Date.now()).slice(-6);
const APT_OWN = `993${tag}1`;
const APT_REN = `993${tag}2`;
const APT_NOL = `993${tag}3`;
const APT_FAIL = `993${tag}4`;
const APT_TAB = `993${tag}5`;
const APT_PANEL = `993${tag}6`;
const APT_DECL = `993${tag}7`;
const APT_RCPT = `993${tag}8`;
const PDF = Buffer.from('%PDF-1.4\n% e2e lease\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n');
const AGREE = /הפרטים שמסרתי הינם נכונים/;
const AGREE_RENT = /השוכר מתחייב להחזיר את הכרטיס/;
const VALID_ID = '000000018';
const NOTICE = 'e2e: כרטיסי מקס אינם מתקבלים כרגע — אפשר לשלם בכרטיס אחר או במזומן בקבלה.';
const DECLINED_LINE = 'חברת האשראי לא אישרה את העסקה, והכרטיס לא חויב. אפשר לשלם בכרטיס אחר, או לפנות לחברת האשראי שהנפיקה את הכרטיס.';

const storageUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://localhost:54321');
const storage = new StorageStub();
const made = { contacts: [] as string[], tokens: new Set<string>(), users: [] as string[], sessions: [] as string[] };
let adminId = '';
const contexts: BrowserContext[] = [];
const saved: { testMode: unknown; chipOrders: unknown } = { testMode: undefined, chipOrders: undefined };
let server: ChildProcess | null = null;
let link = '';

/** One session request as the stand-in saw it: what the DB held then. */
interface SessionCall { token: string; terms: boolean; leasesOk: boolean; at: number }
/** One charge the fake SDK was asked for: what the DB held then. */
interface ChargeCall { token: string; terms: boolean; renterOk: boolean; at: number }

async function orderState(token: string) {
  const r = await pool.query<{ total: number; terms: boolean; renter_ok: boolean; leases_ok: boolean }>(
    `select o.total::float8 as total, o.terms_accepted_at is not null as terms,
            (o.renter_terms_accepted_at is not null
              or not exists (select 1 from public.chip_order_holders h where h.order_id = o.id and h.role = 'tenant')) as renter_ok,
            not exists (select 1 from public.chip_order_holders h
                         where h.order_id = o.id and h.source = 'order' and h.role in ('tenant', 'operator')
                           and h.lease_file_key is null) as leases_ok
       from public.chip_orders o where o.tracking_token = $1`,
    [token],
  );
  return r.rows[0] ?? null;
}

async function waitForServer(): Promise<void> {
  const until = Date.now() + 90_000;
  while (Date.now() < until) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`the card e2e server did not come up on ${BASE}`);
}

/**
 * A fresh, cookie-less phone or desktop page on the card server, with the
 * fake SDK and the two stand-in routes. Its own X-Real-IP keeps this file's
 * saves in a rate-limit bucket of their own.
 */
async function cardPage(
  browser: Browser,
  opts: {
    phone?: boolean; wallet?: boolean; brands?: string[]; decline?: { attemptsPerWindow: number; replies?: Record<number, unknown> };
    /** Signed in as this user (a session row of its own) — the reception window. */
    asUser?: string;
  } = {},
) {
  const cookies: { name: string; value: string; domain: string; path: string; httpOnly: boolean; secure: boolean; sameSite: 'Lax'; expires: number }[] = [];
  if (opts.asUser) {
    const raw = randomBytes(32).toString('base64url');
    const sid = createHash('sha256').update(raw).digest('hex');
    await pool.query(
      `insert into public.sessions (id, user_id, expires_at, remember) values ($1, $2, now() + interval '3 hours', false)`,
      [sid, opts.asUser],
    );
    made.sessions.push(sid); // removed by this exact id at the end
    cookies.push({ name: 'almog_sid', value: raw, domain: 'localhost', path: '/', httpOnly: true, secure: true, sameSite: 'Lax', expires: -1 });
  }
  const ctx = await browser.newContext({
    storageState: { cookies, origins: [] },
    viewport: opts.phone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    extraHTTPHeaders: { 'X-Real-IP': `198.51.100.${10 + Math.floor(Math.random() * 200)}` },
  });
  contexts.push(ctx);
  const page = await ctx.newPage();
  const sessions: SessionCall[] = [];
  const charges: ChargeCall[] = [];
  const saves: { acceptTerms: boolean; status: number }[] = [];
  let lastToken = '';

  await page.exposeFunction('__e2eCharge', async () => {
    const s = lastToken ? await orderState(lastToken) : null;
    charges.push({ token: lastToken, terms: s?.terms ?? false, renterOk: s?.renter_ok ?? false, at: Date.now() });
  });
  await page.addInitScript(({ wallet, brands, decline }) => {
    type Cb = (d: unknown) => void;
    const w = window as unknown as Record<string, unknown>;
    class FakeHostedFields {
      private init: Cb[] = [];
      /** Refused attempts of this window (PayPlus counts them per payment page request). */
      private tries = 0;
      private wallets: [string, string][] = [];
      SetMainFields() { return this; }
      AddField() { return this; }
      SetRecaptcha() { return this; }
      SetGooglePay(sel: string) { if (wallet) this.wallets.push(['hsted-Flds--google-pay-iframe', sel]); return this; }
      SetApplePay() { return this; }
      SetHostedFieldsStyles() {}
      SetConfig() {}
      get InitPaymentPage() { return { then: (cb: Cb) => { this.init.push(cb); } }; }
      async CreatePaymentPage() {
        // The processor's frames → plain inputs, where its frames go.
        for (const [sel, name] of [['#pp-cc', 'cc'], ['#pp-expiry', 'expiry'], ['#pp-cvv', 'cvv']]) {
          const ph = document.querySelector(sel);
          if (!ph) continue;
          const input = document.createElement('input');
          input.setAttribute('data-e2e-pp', name);
          input.setAttribute('aria-label', `e2e ${name}`);
          input.style.cssText = 'width:100%;height:100%;border:0;background:transparent';
          ph.replaceWith(input);
        }
        // The payment page uses one expiry field: the SDK drops the other layout.
        document.querySelector('#pp-expiry-split-wrap')?.remove();
        for (const [id, sel] of this.wallets) {
          const ph = document.querySelector(sel);
          if (!ph) continue;
          const frame = document.createElement('iframe');
          frame.id = id;
          frame.title = 'e2e wallet';
          ph.replaceWith(frame);
        }
        // PayPlus's answer names the terminal's card brands (`supported_cards`) when asked to.
        const data = { page_expiration_time: 30, ...(brands ? { supported_cards: brands.map((n) => ({ credit_card_type_name: n })) } : {}) };
        window.setTimeout(() => { for (const cb of [...this.init].reverse()) cb({ data }); }, 30);
      }
      SubmitPayment() {
        return {
          then: (cb: Cb) => {
            void (w.__e2eCharge as () => Promise<void>)().then(() => {
              if (!decline) return cb({ success: true, data: { status: 'approved' } });
              // The card company refuses. The SDK's own text is nothing the
              // page knows (as on 02/12/2026); at PayPlus's last attempt of the
              // window the SDK fires its event first, as the real one does.
              // The page's nth charge may get a reply of its own (e.g. a field the processor refused).
              const n = ((w.__e2eChargeCount as number | undefined) ?? 0) + 1;
              w.__e2eChargeCount = n;
              this.tries += 1;
              if (this.tries >= decline.attemptsPerWindow) window.dispatchEvent(new CustomEvent('pp_noAttemptedRemaining', { detail: null }));
              cb(decline.replies?.[n] ?? { success: false, message: 'e2e-sdk-reply' });
            });
          },
        };
      }
      GetRemainingAttempts() { return 3; }
    }
    w.PayPlusHostedFieldsDom = FakeHostedFields;
  }, { wallet: opts.wallet ?? false, brands: opts.brands ?? null, decline: opts.decline ?? null });

  await page.route('**/api/public/chip-order/payplus/session', async (route: Route) => {
    const { trackingToken } = JSON.parse(route.request().postData() ?? '{}') as { trackingToken?: string };
    const s = trackingToken ? await orderState(trackingToken) : null;
    if (!trackingToken || !s) return route.fulfill({ status: 409, json: { ok: false, message: 'ההזמנה אינה ממתינה לתשלום.' } });
    lastToken = trackingToken;
    sessions.push({ token: trackingToken, terms: s.terms, leasesOk: s.leases_ok, at: Date.now() });
    return route.fulfill({
      json: {
        ok: true, page_request_uid: `e2e-pr-${sessions.length}`, hosted_fields_uuid: 'e2e-hf',
        origin: 'https://restapidev.payplus.co.il', amount: s.total,
      },
    });
  });
  // Asked only after a charge: paid — or, for a card the card company refuses,
  // what our server answers then (PayPlus reported the attempt refused).
  await page.route('**/api/public/chip-order/payplus/status', (route) => route.fulfill({
    json: opts.decline ? { ok: true, state: 'failed', charged: 'no', looked: true } : { ok: true, state: 'paid' },
  }));
  // The reception window's two routes, the same way: a fake TEST session for
  // the window's chips, and — asked only after a charge — the refusal.
  await page.route('**/api/chips/reception/card', async (route: Route) => {
    const body = JSON.parse(route.request().postData() ?? '{}') as { new_chips?: number };
    sessions.push({ token: 'reception', terms: true, leasesOk: true, at: Date.now() });
    return route.fulfill({
      json: {
        ok: true, token: randomBytes(32).toString('base64url'), order_id: crypto.randomUUID(), order_number: 990000 + sessions.length,
        amount: 50 * (body.new_chips ?? 1), test: true,
        session: { page_request_uid: `e2e-rc-${sessions.length}`, hosted_fields_uuid: 'e2e-hf', origin: 'https://restapidev.payplus.co.il' },
      },
    });
  });
  await page.route('**/api/chips/reception/card/status', (route) => route.fulfill({
    json: opts.decline ? { ok: true, state: 'failed', charged: 'no', looked: true } : { ok: true, state: 'pending', charged: 'unknown', looked: true },
  }));
  page.on('response', async (r) => {
    if (r.request().method() !== 'POST' || new URL(r.url()).pathname !== '/api/public/chip-order') return;
    const body = r.request().postDataBuffer()?.toString('latin1') ?? '';
    saves.push({ acceptTerms: body.includes('"acceptTerms":true'), status: r.status() });
    const data = (await r.json().catch(() => ({}))) as { trackingToken?: unknown };
    if (typeof data.trackingToken === 'string') made.tokens.add(data.trackingToken);
  });
  return { page, sessions, charges, saves };
}

/** The first row and the contact card, complete — everything but the boxes. */
async function fillOwner(page: Page, apt: string, phone: string) {
  const row = page.getByTestId('chip-order-line').nth(0);
  await row.getByLabel('שם מלא').fill('בודק תשלום');
  await row.getByRole('button', { name: 'דירה, שורה 1' }).click();
  await page.getByLabel('חיפוש לפי מספר דירה').fill(apt);
  await page.getByLabel('חיפוש לפי מספר דירה').press('Enter');
  await expect(row.getByRole('button', { name: 'דירה, שורה 1' })).toHaveText(`דירה ${apt}`);
  await row.getByLabel('טלפון נייד').fill(phone);
  await row.getByLabel('מייל').fill('pay-consent.e2e@example.test');
  return row;
}

async function fillAddress(page: Page) {
  await page.locator('#co-street').fill('רחוב הבדיקה 5');
  await page.locator('#co-city').fill('חיפה');
  await page.locator('#co-zip').fill('3300000');
}

/** The card fields are live, and take what is typed into them. */
async function typeCard(page: Page) {
  await expect(page.getByTestId('chip-order-card-hosted')).toHaveAttribute('data-state', 'active');
  const values: [string, string][] = [['cc', '4580458045804580'], ['expiry', '12/30'], ['cvv', '123']];
  for (const [name, value] of values) {
    const input = page.locator(`[data-e2e-pp="${name}"]`);
    await input.fill(value);
    await expect(input).toHaveValue(value);
  }
  await page.locator('#pp-name').fill('בודק תשלום');
  await page.locator('#pp-id').fill(VALID_ID);
  await expect(page.locator('#pp-name')).toHaveValue('בודק תשלום');
  await expect(page.locator('#pp-id')).toHaveValue(VALID_ID);
}

const phone = () => `0539${String(Date.now()).slice(-6)}`;

test.describe.serial('/chip-order: the card before the agreement boxes', () => {
  test.beforeAll(async () => {
    for (const apt of [APT_OWN, APT_REN, APT_NOL, APT_FAIL, APT_TAB, APT_PANEL, APT_DECL]) {
      const c = await pool.query<{ id: string }>(`insert into public.contacts (apartment_number) values ($1) returning id`, [apt]);
      made.contacts.push(c.rows[0]!.id);
    }
    // The reception window: an apartment with a registered owner, and an admin.
    const rc = await pool.query<{ id: string }>(
      `insert into public.contacts (apartment_number, owner_name, owner_phone) values ($1, 'בעלים רשום', '0539300098') returning id`, [APT_RCPT]);
    made.contacts.push(rc.rows[0]!.id);
    const u = await pool.query<{ id: string }>(
      `insert into public.users (username, email, password_hash, full_name, role, is_active) values ($1, $2, 'x', 'קבלה בדיקה', 'admin', true) returning id`,
      [`pc-admin-${tag}`, `pc-admin-${tag}@billing.local`],
    );
    adminId = u.rows[0]!.id;
    made.users.push(adminId);
    // The chip-order settings row: the help-line test changes it, and it comes back at the end.
    const settingsRow = await pool.query<{ value: unknown }>(`select value from public.app_settings where key = 'chip_orders'`);
    saved.chipOrders = settingsRow.rows[0]?.value ?? null;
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
    await storage.start(Number(storageUrl.port || 54321));
    server = spawn(process.execPath, ['.next/standalone/server.js'], {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(PORT),
        HOSTNAME: 'localhost',
        APP_URL: BASE,
        INTERNAL_BASE_URL: BASE,
        // Placeholders: they make the test link draw the card step. The two
        // routes that would use them are answered by the browser above.
        PAYPLUS_DEV_API_KEY: 'e2e-placeholder',
        PAYPLUS_DEV_SECRET_KEY: 'e2e-placeholder',
        PAYPLUS_DEV_PAGE_UID: 'e2e-placeholder',
      },
      stdio: 'ignore',
    });
    await waitForServer();
  });

  test.afterAll(async () => {
    for (const c of contexts) await c.close().catch(() => undefined);
    if (server?.pid) server.kill('SIGTERM');
    for (const token of made.tokens) await pool.query(`delete from public.chip_orders where tracking_token = $1 and is_test`, [token]);
    const leaseKeys = [...new Set([...storage.keys('chip-order-leases'), ...storage.removed.filter((k) => k.startsWith('chip-order-leases/'))])]
      .map((k) => k.slice('chip-order-leases/'.length));
    for (const key of leaseKeys) await pool.query(`delete from public.chip_lease_uploads where object_key = $1`, [key]);
    for (const id of made.contacts) await pool.query(`delete from public.contacts where id = $1`, [id]);
    for (const sid of made.sessions) await pool.query(`delete from public.sessions where id = $1`, [sid]);
    for (const id of made.users) await pool.query(`delete from public.users where id = $1`, [id]);
    if (saved.chipOrders === null) await pool.query(`delete from public.app_settings where key = 'chip_orders'`);
    else if (saved.chipOrders !== undefined) await pool.query(`update public.app_settings set value = $1::jsonb where key = 'chip_orders'`, [JSON.stringify(saved.chipOrders)]);
    if (saved.testMode === null) await pool.query(`delete from public.app_settings where key = 'chip_orders_test_mode'`);
    else await pool.query(`update public.app_settings set value = $1::jsonb where key = 'chip_orders_test_mode'`, [JSON.stringify(saved.testMode)]);
    await storage.stop();
    await pool.end();
  });

  test('an owner fills top to bottom: the card is typeable before the boxes, the pay button waits for them (un-ticking disables it again), no wallet tab though the payment page lists Google Pay, the charge comes only after the server recorded the consent', async ({ browser }) => {
    const { page, sessions, charges, saves } = await cardPage(browser, { wallet: true });
    await page.goto(`${BASE}${link}`);
    await fillOwner(page, APT_OWN, phone());
    await fillAddress(page);

    // The payment window opened for the saved order with the boxes still empty.
    await typeCard(page);
    await expect(page.getByRole('checkbox', { name: AGREE })).not.toBeChecked();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.terms).toBe(false);

    // The pay button waits for the box, and says so next to it.
    const pay = page.getByTestId('chip-order-pay');
    await expect(pay).toBeDisabled();
    await expect(page.getByTestId('chip-order-consent-missing')).toHaveText('כדי לשלם יש לסמן את תיבת האישור.');
    // The payment page lists Google Pay (this mock draws its frame when asked),
    // yet no wallet is offered (28/11/2026, OFFER_WALLETS): the SDK is not
    // asked for the wallet frame, no wallet tab, the card is the only way.
    await expect(page.getByTestId('chip-order-method-card')).toBeVisible();
    await expect(page.getByTestId('chip-order-method-wallet')).toHaveCount(0);
    await expect(page.locator('#hsted-Flds--google-pay-iframe')).toHaveCount(0);
    await expect(page.getByTestId('chip-order-wallet-panel')).toBeHidden();
    await expect(page.getByTestId('chip-order-card-panel')).toBeVisible();
    // PayPlus's answer here names no card brand: no mark.
    await expect(page.getByTestId('chip-order-card-brands')).toHaveCount(0);

    // Ticked: the button is live once the server recorded it.
    await page.getByRole('checkbox', { name: AGREE }).check();
    await expect.poll(async () => (await orderState(sessions[0]!.token))?.terms).toBe(true);
    await expect(pay).toBeEnabled();
    await expect(page.getByTestId('chip-order-consent-missing')).toHaveCount(0);
    // Ticking saved the order again — the same session, the card as typed.
    expect(sessions).toHaveLength(1);
    await expect(page.locator('[data-e2e-pp="cc"]')).toHaveValue('4580458045804580');

    // Un-ticked: it waits again (and the server forgets the consent).
    await page.getByRole('checkbox', { name: AGREE }).uncheck();
    await expect(pay).toBeDisabled();
    await expect(page.getByTestId('chip-order-consent-missing')).toBeVisible();
    await expect.poll(async () => (await orderState(sessions[0]!.token))?.terms).toBe(false);

    // Ticked and paid at once: the press records the consent first, then charges.
    await page.getByRole('checkbox', { name: AGREE }).check();
    await pay.click();
    await expect(page.getByTestId('chip-order-confirmation')).toBeVisible();
    expect(charges).toHaveLength(1);
    expect(charges[0]!.terms).toBe(true);
    expect(saves.some((s) => s.acceptTerms && s.status === 200)).toBe(true);
    expect(sessions).toHaveLength(1);
  });

  test('a renter on a phone: the lease goes with the save that opens the window, the card is typeable before the two boxes, both boxes are needed before the charge', async ({ browser }) => {
    const { page, sessions, charges, saves } = await cardPage(browser, { phone: true });
    await page.goto(`${BASE}${link}`);
    const row = await fillOwner(page, APT_REN, phone());
    await row.getByRole('radio', { name: 'שוכר' }).click();
    await row.getByLabel('חוזה, שורה 1').setInputFiles({ name: 'lease.pdf', mimeType: 'application/pdf', buffer: PDF });
    await row.getByLabel('תאריך סיום החוזה').fill('2030-01-31');
    await fillAddress(page);

    await typeCard(page);
    expect(sessions).toHaveLength(1);
    // The lease was on the order when the window opened; the consent was not.
    expect(sessions[0]!.leasesOk).toBe(true);
    expect(sessions[0]!.terms).toBe(false);
    expect(saves[0]!.acceptTerms).toBe(false);
    expect(storage.keys('chip-order-leases').length).toBeGreaterThan(0);

    const pay = page.getByTestId('chip-order-pay');
    await expect(pay).toBeDisabled();
    await expect(page.getByTestId('chip-order-consent-missing')).toHaveText('כדי לשלם יש לסמן את שתי תיבות האישור.');
    await page.getByRole('checkbox', { name: AGREE }).check();
    await expect(pay).toBeDisabled();
    await expect(page.getByTestId('chip-order-consent-missing')).toHaveText('כדי לשלם יש לסמן גם את התחייבות השוכר.');
    await page.getByRole('checkbox', { name: AGREE_RENT }).check();
    await expect(pay).toBeEnabled();
    await pay.click();
    await expect(page.getByTestId('chip-order-confirmation')).toBeVisible();
    expect(charges).toHaveLength(1);
    expect(charges[0]!.terms).toBe(true);
    expect(charges[0]!.renterOk).toBe(true);
  });

  test('a renter without a lease gets no payment window', async ({ browser }) => {
    const { page, sessions, charges, saves } = await cardPage(browser, { phone: true });
    await page.goto(`${BASE}${link}`);
    const row = await fillOwner(page, APT_NOL, phone());
    await row.getByRole('radio', { name: 'שוכר' }).click();
    await row.getByLabel('תאריך סיום החוזה').fill('2030-01-31');
    await fillAddress(page);
    await page.getByRole('checkbox', { name: AGREE }).check();
    await page.getByRole('checkbox', { name: AGREE_RENT }).check();
    // Past the automatic save's wait: nothing saved, no window, the boxes drawn but not typeable.
    await page.waitForTimeout(2_500);
    expect(saves).toHaveLength(0);
    expect(sessions).toHaveLength(0);
    await expect(page.getByTestId('chip-order-card-hosted')).toHaveAttribute('data-state', 'idle');
    await expect(page.locator('[data-e2e-pp]')).toHaveCount(0);
    // The press shows the missing lease and opens nothing.
    await page.getByTestId('chip-order-pay').click();
    await expect(row.locator('.cr-err')).toContainText('אנא צרף חוזה שכירות');
    await page.waitForTimeout(1_000);
    expect(sessions).toHaveLength(0);
    expect(charges).toHaveLength(0);
  });

  test('when recording the consent fails, nothing is charged, a Hebrew line says so, and everything typed stays', async ({ browser }) => {
    const { page, sessions, charges } = await cardPage(browser);
    await page.goto(`${BASE}${link}`);
    const row = await fillOwner(page, APT_FAIL, phone());
    await fillAddress(page);
    await typeCard(page);
    expect(sessions).toHaveLength(1);

    // Every save that records the consent fails.
    const failing = async (route: Route) => {
      if ((route.request().postDataBuffer()?.toString('latin1') ?? '').includes('"acceptTerms":true')) {
        return route.fulfill({ status: 500, json: { ok: false, message: 'שמירת ההזמנה נכשלה. נסו שוב.' } });
      }
      return route.continue();
    };
    await page.route('**/api/public/chip-order', failing);
    await page.getByRole('checkbox', { name: AGREE }).check();
    await page.getByTestId('chip-order-pay').click();
    await expect(page.getByRole('alert').filter({ hasText: 'שמירת ההזמנה נכשלה. נסו שוב.' }).first()).toBeVisible();
    await page.waitForTimeout(1_000);
    expect(charges).toHaveLength(0);
    await expect(page.getByTestId('chip-order-confirmation')).toHaveCount(0);
    expect((await orderState(sessions[0]!.token))?.terms).toBe(false);
    // Everything typed is still there — the details and the card.
    await expect(row.getByLabel('שם מלא')).toHaveValue('בודק תשלום');
    await expect(page.locator('#co-street')).toHaveValue('רחוב הבדיקה 5');
    await expect(page.locator('[data-e2e-pp="cc"]')).toHaveValue('4580458045804580');
    await expect(page.locator('#pp-id')).toHaveValue(VALID_ID);
    await expect(page.getByRole('checkbox', { name: AGREE })).toBeChecked();

    // The save works again: the same press records it and charges.
    await page.unroute('**/api/public/chip-order', failing);
    await page.getByTestId('chip-order-pay').click();
    await expect(page.getByTestId('chip-order-confirmation')).toBeVisible();
    expect(charges).toHaveLength(1);
    expect(charges[0]!.terms).toBe(true);
  });

  // 02/12/2026 (live, residents): cards the card company refused got the
  // general "check the card details" line — our server KNEW PayPlus had
  // reported a refusal and the page ignored it — and after PayPlus's last
  // attempt of the window, "מספר ניסיונות התשלום הסתיים" and a button to open
  // a new one.
  test('a card the card company refuses: the line says so (not charged, another card), and when PayPlus counts the window\'s last attempt a new window opens by itself — no attempts message, nothing typed is lost', async ({ browser }) => {
    const DECLINED = 'חברת האשראי לא אישרה את העסקה, והכרטיס לא חויב. אפשר לשלם בכרטיס אחר, או לפנות לחברת האשראי שהנפיקה את הכרטיס.';
    const cvvRefused = { success: false, errors: [{ field: 'cvv', fldType: 'hosted_field', message: 'cvv-is-invalid' }] };
    const { page, sessions, charges } = await cardPage(browser, { phone: true, decline: { attemptsPerWindow: 2, replies: { 3: cvvRefused } } });
    await page.goto(`${BASE}${link}`);
    const row = await fillOwner(page, APT_DECL, phone());
    await fillAddress(page);
    await typeCard(page);
    await page.getByRole('checkbox', { name: AGREE }).check();
    await expect.poll(async () => (await orderState(sessions[0]!.token))?.terms).toBe(true);
    const pay = page.getByTestId('chip-order-pay');
    const error = page.getByTestId('chip-order-pay-error');

    // The first refusal: the card company's line; the same window, the card as typed.
    await pay.click();
    await expect(error).toHaveText(DECLINED);
    expect(charges).toHaveLength(1);
    expect(sessions).toHaveLength(1);
    await expect(pay).toBeEnabled();
    await expect(page.locator('[data-e2e-pp="cc"]')).toHaveValue('4580458045804580');

    // The window's last attempt: PayPlus is out of attempts for it — a new
    // window opens by itself, the refusal is still said, no attempts message.
    await pay.click();
    await expect.poll(() => sessions.length).toBe(2);
    expect(charges).toHaveLength(2);
    await expect(error).toHaveText(DECLINED);
    await expect(page.getByTestId('chip-order-card-hosted')).toHaveAttribute('data-state', 'active');
    await expect(page.getByTestId('chip-order-card-hint')).toHaveText('שדות הכרטיס נפתחו מחדש — יש להזין שוב את פרטי הכרטיס.');
    await expect(page.getByText('מספר ניסיונות התשלום הסתיים')).toHaveCount(0);
    await expect(pay).toBeEnabled();
    await expect(pay).not.toContainText('פתיחת חלון תשלום חדש');
    // Nothing typed outside the processor's frames is lost; its frames start empty.
    await expect(row.getByLabel('שם מלא')).toHaveValue('בודק תשלום');
    await expect(page.locator('#co-street')).toHaveValue('רחוב הבדיקה 5');
    await expect(page.locator('#pp-name')).toHaveValue('בודק תשלום');
    await expect(page.locator('#pp-id')).toHaveValue(VALID_ID);
    await expect(page.getByRole('checkbox', { name: AGREE })).toBeChecked();
    await expect(page.locator('[data-e2e-pp="cc"]')).toHaveValue('');

    // Another card in the new window, its CVV refused by the processor: THIS
    // attempt's own line — not the card company's refusal of the earlier one.
    await typeCard(page);
    await pay.click();
    await expect.poll(() => charges.length).toBe(3);
    await expect(error).toHaveText('שלוש הספרות בגב הכרטיס (CVV) שגויות.');
    expect(sessions).toHaveLength(2);
    await expect(page.getByTestId('chip-order-confirmation')).toHaveCount(0);
  });

  // ── Stage B: the payment section (28/11/2026, ref/chip-order/payment-section-ref.png) ──

  test('the payment section on a phone: the card tab, chosen; the payment page lists Google Pay, yet no wallet tab and no wallet frame (28/11/2026) — the card panel and the pay button, with the order total, stay; nothing scrolls sideways', async ({ browser }) => {
    const { page } = await cardPage(browser, { phone: true, wallet: true, brands: ['visa', 'mastercard', 'isracard', 'amex', 'diners', 'max'] });
    await page.goto(`${BASE}${link}`);
    const cardTab = page.getByTestId('chip-order-method-card');
    const walletTab = page.getByTestId('chip-order-method-wallet');
    const cardRadio = page.getByRole('radio', { name: /כרטיס אשראי/ });
    // Before the payment window: the card tab alone, chosen.
    await expect(cardTab).toContainText('כרטיס אשראי');
    await expect(cardTab).toContainText('מזינים כאן, בלי לצאת מהאתר');
    await expect(cardRadio).toBeChecked();
    await expect(walletTab).toHaveCount(0);
    await fillOwner(page, APT_TAB, phone());
    await fillAddress(page);
    await expect(page.getByTestId('chip-order-card-hosted')).toHaveAttribute('data-state', 'active');

    // The window is open (the card frames are in): still the card alone. A
    // wallet PayPlus lists is not offered — the SDK was not asked for its frame.
    await expect(page.locator('[data-e2e-pp="cc"]')).toHaveCount(1);
    await expect(walletTab).toHaveCount(0);
    await expect(page.locator('#hsted-Flds--google-pay-iframe')).toHaveCount(0);
    await expect(cardRadio).toBeChecked();
    await expect(page.getByTestId('chip-order-card-panel')).toBeVisible();
    await expect(page.getByTestId('chip-order-wallet-panel')).toBeHidden();
    await expect(page.getByTestId('chip-order-wallet-mode')).toHaveCount(0);
    // The five marks fit the panel, wrapping under the green line when it is narrow.
    await expect(page.getByTestId('chip-order-card-brands').locator('li')).toHaveCount(5);
    await page.setViewportSize({ width: 340, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const inPanel = await page.evaluate(() => {
      const p = document.querySelector('[data-testid="chip-order-card-panel"]')!.getBoundingClientRect();
      return [...document.querySelectorAll('[data-testid="chip-order-card-brands"] li')].every((li) => { const r = li.getBoundingClientRect(); return r.left >= p.left && r.right <= p.right; });
    });
    expect(inPanel).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });

    // The pay button carries the order's total.
    const total = Number(((await page.getByTestId('chip-order-total').textContent()) ?? '').replace(/[^\d.]/g, ''));
    expect(total).toBeGreaterThan(0);
    await expect(page.getByTestId('chip-order-pay')).toHaveText(`תשלום מאובטח · ${total} ₪`);
    await expect(page.getByText('הסליקה מבוצעת באמצעות חברת הסליקה PayPlus.')).toBeVisible();
  });

  test('the card panel: no wallet on the payment page → no wallet tab; the card-brand marks PayPlus names, in the reference\'s order, beside the green line; the reference\'s rows and lines; every editable field white with a clear border', async ({ browser }) => {
    // PayPlus's live answer of 28/11 (+ a brand with no mark of ours).
    const { page } = await cardPage(browser, { brands: ['visa', 'mastercard', 'isracard', 'amex', 'diners', 'max'] });
    await page.goto(`${BASE}${link}`);
    // Before the window opens, the boxes really cannot be typed into — they alone look muted.
    const name = page.locator('#pp-name');
    await expect(name).toBeDisabled();
    // No mark before PayPlus has answered.
    await expect(page.getByTestId('chip-order-card-brands')).toHaveCount(0);
    await fillOwner(page, APT_PANEL, phone());
    await fillAddress(page);
    await expect(page.getByTestId('chip-order-card-hosted')).toHaveAttribute('data-state', 'active');
    await expect(page.getByTestId('chip-order-method-card')).toBeVisible();
    await expect(page.getByTestId('chip-order-method-wallet')).toHaveCount(0);
    await expect(page.getByTestId('chip-order-wallet-panel')).toBeHidden();

    const panel = page.getByTestId('chip-order-card-panel');
    await expect(panel.locator('.cr-safe')).toHaveText('טופס מאובטח ומוצפן');
    // The marks: only the brands named, in the reference's order (the first beside the green line), each a white bordered box.
    const marks = page.getByTestId('chip-order-card-brands');
    await expect(marks).toBeVisible();
    await expect(marks).toHaveAttribute('aria-label', 'כרטיסים שמתקבלים');
    expect(await marks.locator('li').evaluateAll((els) => els.map((e) => e.getAttribute('data-brand')))).toEqual(['visa', 'mastercard', 'amex', 'isracard', 'diners']);
    expect(await marks.getByRole('img').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).toEqual(['Visa', 'Mastercard', 'American Express', 'ישראכרט', 'Diners Club']);
    const safeBox = (await panel.locator('.cr-safe').boundingBox())!;
    const markBoxes = await marks.locator('li').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: r.x, y: r.y, w: r.width, h: r.height, bg: cs.backgroundColor, b: cs.borderTopWidth }; }));
    for (const m of markBoxes) {
      expect(m).toMatchObject({ w: 44, h: 30, bg: 'rgb(255, 255, 255)', b: '1px' });
      expect(Math.abs(m.y + m.h / 2 - (safeBox.y + safeBox.height / 2))).toBeLessThan(4);
      expect(m.x + m.w).toBeLessThan(safeBox.x);
    }
    // RTL: visa at the start (right), diners at the end (left).
    expect(markBoxes[0]!.x).toBeGreaterThan(markBoxes[4]!.x);
    await expect(panel.locator('.cr-secure')).toHaveText('פרטי הכרטיס נשלחים מוצפנים ישירות לחברת הסליקה ואינם עוברים או נשמרים בשרתים שלנו.');
    await expect(page.locator('#pp-id-hint')).toHaveText('נדרש על ידי חברות האשראי בישראל לאימות העסקה.');
    await expect(page.getByLabel('תעודת זהות של בעל הכרטיס')).toBeEnabled();
    // The rows: the number alone; expiry + CVV; name + ID.
    const box = async (sel: string) => (await page.locator(sel).boundingBox())!;
    const [cc, exp, cvv, nm, id] = [await box('#pp-cc-wrap'), await box('#pp-expiry-wrap'), await box('#pp-cvv-wrap'), await box('#pp-name-wrap'), await box('#pp-id-wrap')];
    expect(Math.abs(exp.y - cvv.y)).toBeLessThan(2);
    expect(Math.abs(nm.y - id.y)).toBeLessThan(2);
    expect(exp.y).toBeGreaterThan(cc.y + cc.height - 1);
    expect(nm.y).toBeGreaterThan(exp.y + exp.height - 1);
    expect(cc.width).toBeGreaterThan(exp.width + cvv.width);

    // White, a 1px border that shows — the order's own fields and the card's.
    const fields: [string, ReturnType<Page['locator']>][] = [
      ['holder name', page.locator('#pp-name')],
      ['street', page.locator('#co-street')],
      ['row name', page.getByTestId('chip-order-line').nth(0).getByLabel('שם מלא')],
    ];
    for (const [sel, field] of fields) {
      const st = await field.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { bg: cs.backgroundColor, w: cs.borderTopWidth, c: cs.borderTopColor };
      });
      expect(st.bg, sel).toBe('rgb(255, 255, 255)');
      expect(st.w, sel).toBe('1px');
      expect(st.c, sel).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    }
    const hf = await page.locator('#pp-cc-wrap .cr-hf').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, w: cs.borderTopWidth };
    });
    expect(hf).toEqual({ bg: 'rgb(255, 255, 255)', w: '1px' });
    // Each agreement box in a bordered row of its own.
    const agreeRow = page.locator('.cr-agrees > .cr-agree').first();
    expect(await agreeRow.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('1px');
  });

  test('"נתקעת בתשלום?" opens WhatsApp to the number of the settings in a new tab (0526628944 by default), and is gone when the setting is empty', async ({ browser }) => {
    // The default: a settings row without the key.
    await pool.query(`update public.app_settings set value = value - 'helpWhatsapp' where key = 'chip_orders'`);
    const { page } = await cardPage(browser);
    await page.goto(`${BASE}${link}`);
    const help = page.getByTestId('chip-order-help');
    await expect(help).toHaveText('נתקעת בתשלום? כתבו לנו בוואטסאפ ונעזור');
    await expect(help).toHaveAttribute('href', 'https://wa.me/972526628944');
    await expect(help).toHaveAttribute('target', '_blank');
    await expect(help).toHaveAttribute('rel', /noopener/);
    // Another number in the settings → that one.
    await pool.query(
      `insert into public.app_settings (key, value) values ('chip_orders', '{"helpWhatsapp":"0541234567"}'::jsonb)
       on conflict (key) do update set value = public.app_settings.value || excluded.value`,
    );
    await page.reload();
    await expect(help).toHaveAttribute('href', 'https://wa.me/972541234567');
    // Emptied in the settings → no line.
    await pool.query(`update public.app_settings set value = value || '{"helpWhatsapp":""}'::jsonb where key = 'chip_orders'`);
    await page.reload();
    await expect(page.getByTestId('chip-order-pay')).toBeVisible();
    await expect(help).toHaveCount(0);
  });

  // ── 02/12/2026: the office's temporary notice, and the reception window ──

  test('the office\'s temporary notice: switched on, it is the first line of the payment section; switched off in /settings (no deploy), it is gone', async ({ browser }) => {
    await pool.query(
      `insert into public.app_settings (key, value) values ('chip_orders', $1::jsonb)
       on conflict (key) do update set value = public.app_settings.value || excluded.value`,
      [JSON.stringify({ payNotice: NOTICE, payNoticeOn: true })],
    );
    const { page } = await cardPage(browser, { phone: true });
    await page.goto(`${BASE}${link}`);
    const notice = page.getByTestId('chip-order-card-fields').getByTestId('chip-order-pay-notice');
    await expect(notice).toHaveText(NOTICE);
    await expect(notice).toHaveAttribute('role', 'note');
    // The first thing in the section's body — above the card fields.
    expect(await notice.evaluate((el) => el.parentElement?.firstElementChild === el)).toBe(true);
    const box = await notice.boundingBox();
    const fields = await page.getByTestId('chip-order-card-hosted').boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(fields!.y);
    // Nothing scrolls sideways on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

    // /settings: the switch is on with the text; switched off and saved.
    const admin = (await cardPage(browser, { asUser: adminId })).page;
    await admin.goto(`${BASE}/settings`);
    const setting = admin.getByTestId('chip-order-pay-notice-setting');
    const toggle = setting.getByTestId('chip-order-pay-notice-switch');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(setting.getByTestId('chip-order-pay-notice-text')).toHaveValue(NOTICE);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await admin.getByTestId('chip-order-settings').getByRole('button', { name: 'שמור' }).click();
    await expect(admin.getByText('הגדרות הזמנת הצ׳יפים נשמרו')).toBeVisible();
    const stored = await pool.query<{ on: boolean; text: string }>(
      `select (value->>'payNoticeOn')::boolean as on, value->>'payNotice' as text from public.app_settings where key = 'chip_orders'`);
    expect(stored.rows[0]).toEqual({ on: false, text: NOTICE });
    await page.reload();
    await expect(page.getByTestId('chip-order-pay')).toBeVisible();
    await expect(page.getByTestId('chip-order-pay-notice')).toHaveCount(0);
  });

  test('the reception window ("אשראי", test mode): the notice heads the card payment while it is on, and a card the card company refuses gets the public page\'s line — not "check the card details"', async ({ browser }) => {
    await pool.query(
      `insert into public.app_settings (key, value) values ('chip_orders', $1::jsonb)
       on conflict (key) do update set value = public.app_settings.value || excluded.value`,
      [JSON.stringify({ payNotice: NOTICE, payNoticeOn: true })],
    );
    const { page, charges } = await cardPage(browser, { asUser: adminId, decline: { attemptsPerWindow: 5 } });
    await page.goto(`${BASE}/chips`);
    await page.getByRole('button', { name: 'הנפק צ׳יפ' }).click();
    const issue = page.getByRole('dialog').filter({ hasText: 'הנפקת צ׳יפ' });
    await issue.getByText('בחר דירה או יחידה…').click();
    await page.getByPlaceholder('מספר דירה או שם דייר…').fill(APT_RCPT);
    await page.locator('[data-slot="popover-content"]').getByRole('button').filter({ hasText: APT_RCPT }).first().click();
    const block = issue.getByTestId('chip-holder-block').first();
    const input = block.getByLabel(/^מספר צ׳יפ/);
    await input.click();
    await input.fill(`PC${tag}1`);
    await input.press('Enter');
    await expect(block.getByText(`PC${tag}1`, { exact: true })).toBeVisible();
    // A card payment needs the orderer's name.
    await issue.locator('#ord-name').fill('בודק קבלה');
    await issue.getByTestId('chip-pay-card').click();

    const card = issue.getByTestId('chip-reception-card');
    await expect(card.getByTestId('chip-reception-pay-notice')).toHaveText(NOTICE);
    await typeCard(page);
    await card.getByTestId('chip-reception-card-charge').click();
    await expect(card.getByTestId('chip-reception-card-error')).toHaveText(DECLINED_LINE);
    expect(charges).toHaveLength(1);
    // The fields stay for another card; nothing was saved.
    await expect(card.getByTestId('chip-reception-card-charge')).toBeEnabled();

    // Switched off: the next window has no notice.
    await pool.query(`update public.app_settings set value = value || '{"payNoticeOn":false}'::jsonb where key = 'chip_orders'`);
    await page.reload();
    await page.getByRole('button', { name: 'הנפק צ׳יפ' }).click();
    await issue.getByText('בחר דירה או יחידה…').click();
    await page.getByPlaceholder('מספר דירה או שם דייר…').fill(APT_RCPT);
    await page.locator('[data-slot="popover-content"]').getByRole('button').filter({ hasText: APT_RCPT }).first().click();
    await block.getByLabel(/^מספר צ׳יפ/).fill(`PC${tag}2`);
    await block.getByLabel(/^מספר צ׳יפ/).press('Enter');
    await issue.getByTestId('chip-pay-card').click();
    await expect(issue.getByTestId('chip-reception-card')).toBeVisible();
    await expect(issue.getByTestId('chip-reception-pay-notice')).toHaveCount(0);
  });
});
