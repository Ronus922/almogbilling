import { test, expect, type Browser, type Page } from '@playwright/test';
import { createHash, randomBytes } from 'node:crypto';
import { Pool } from 'pg';

// /chip-order says what is missing (28/11/2026, Ronen: "when the full name is
// not filled, the order cannot continue and the page does not say why").
//   · a field the resident LEFT empty or invalid turns pink-red, with one
//     sentence directly under it, tied to it (aria-invalid, aria-describedby);
//     a valid value clears both at once — no second blur needed;
//   · nothing shows on a field not reached yet, or while it is typed into for
//     the first time;
//   · a press of the pay button shows every problem at once, the cursor in the
//     first;
//   · next to the pay button, one line names every missing field ("חסרים
//     פרטים: …"); a press on it shows them and puts the cursor in the first;
//   · a problem the SERVER returns for a field shows under that field;
//   · the processor's card fields: when its SDK marks one invalid (a class on
//     its frame — it fires no event), the sentence shows under that frame.
// The rules and the sentences themselves: tests/chip-order-form-errors.test.ts.
// Nothing here saves an order (the one save is answered in the browser).

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

const tag = String(Date.now()).slice(-6);
const APT = `995${tag}1`;
const PINK = 'rgb(248, 113, 113)'; // #f87171 — the page's error border
const made = { contacts: [] as string[] };
/** The visible messages (the card block holds hidden, empty ones of its own). */
const SHOWN = '.cr-err:visible';
const saved: { testMode: unknown } = { testMode: undefined };
let link = '';

async function formPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(link);
  await expect(page.getByTestId('chip-order-line')).toHaveCount(1);
  return page;
}

async function pickApartment(page: Page) {
  const row = page.getByTestId('chip-order-line').nth(0);
  await row.getByRole('button', { name: 'דירה, שורה 1' }).click();
  await page.getByLabel('חיפוש לפי מספר דירה').fill(APT);
  await page.getByLabel('חיפוש לפי מספר דירה').press('Enter');
  await expect(row.getByRole('button', { name: 'דירה, שורה 1' })).toHaveText(`דירה ${APT}`);
}

/** The field carries the error: pink-red border, aria-invalid, described by its message. */
async function expectFieldError(page: Page, id: string, message: string) {
  const field = page.locator(`#${id}`);
  const err = page.locator(`#${id}-err`);
  await expect(err).toBeVisible();
  await expect(err).toHaveText(message);
  await expect(field).toHaveClass(/cr-bad/);
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAttribute('aria-describedby', new RegExp(`(^| )${id}-err( |$)`));
}

async function expectFieldClean(page: Page, id: string) {
  const field = page.locator(`#${id}`);
  await expect(page.locator(`#${id}-err`)).toHaveCount(0);
  await expect(field).not.toHaveClass(/cr-bad/);
  await expect(field).not.toHaveAttribute('aria-invalid', /.*/);
}

test.describe.serial('/chip-order: every field says what is missing', () => {
  test.beforeAll(async () => {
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
    for (const id of made.contacts) await pool.query(`delete from public.contacts where id = $1`, [id]);
    if (saved.testMode === null) await pool.query(`delete from public.app_settings where key = 'chip_orders_test_mode'`);
    else await pool.query(`update public.app_settings set value = $1::jsonb where key = 'chip_orders_test_mode'`, [JSON.stringify(saved.testMode)]);
    await pool.end();
  });

  test('an empty name, left: pink-red border and the sentence under it; nothing on fields not reached; a full name clears both at once', async ({ browser }) => {
    const page = await formPage(browser);
    // Nothing is said before the resident did anything.
    await expect(page.locator(SHOWN)).toHaveCount(0);

    const name = page.locator('#co-name-0');
    await name.click();
    await name.press('Tab');
    await expectFieldError(page, 'co-name-0', 'אנא הזן שם מלא (שם פרטי ושם משפחה)');
    // Focus moved on: the border is the error's, not the focus ring's.
    // (The border colour has a transition: read it until it has arrived — a
    // single read caught it part of the way, rgb(245, 121, 122), 29/11/2026.)
    await expect.poll(() => name.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(PINK);
    // The message is the field's own: directly under it, inside its block.
    await expect(page.locator('.cr-fld').filter({ has: name }).locator('#co-name-0-err')).toBeVisible();
    // Fields the resident has not reached say nothing.
    for (const id of ['co-phone-0', 'co-email-0', 'co-street', 'co-city', 'co-zip']) await expectFieldClean(page, id);
    await expect(page.locator(SHOWN)).toHaveCount(1);

    // One word is still not a full name (the server's rule): the sentence stays while it is wrong …
    await name.fill('דנה');
    await expectFieldError(page, 'co-name-0', 'אנא הזן שם מלא (שם פרטי ושם משפחה)');
    // … and goes the moment it is right — no second blur.
    await name.fill('דנה כהן');
    await expect(name).toBeFocused();
    await expectFieldClean(page, 'co-name-0');
    expect(await name.evaluate((el) => getComputedStyle(el).borderTopColor)).not.toBe(PINK);

    // Typing into a field for the first time says nothing until it is left.
    const street = page.locator('#co-street');
    await street.fill('x');
    await expectFieldClean(page, 'co-street');
    await page.locator('#co-city').click();
    await expectFieldError(page, 'co-street', 'אנא הזן כתובת');
    await page.context().close();
  });

  test('the pay press shows every problem at once and puts the cursor in the first; the line next to the button names them all', async ({ browser }) => {
    const page = await formPage(browser);
    const missing = page.getByTestId('chip-order-missing');
    await expect(missing).toHaveText('חסרים פרטים: שם מלא, דירה, טלפון נייד, מייל, כתובת, עיר, מיקוד, אישור הפרטים');
    await expect(page.getByTestId('chip-order-pay')).toHaveAttribute('aria-describedby', 'co-missing-line');

    // The box ticked (the button waits for it), then the press.
    const agree = page.getByRole('checkbox', { name: /הפרטים שמסרתי הינם נכונים/ });
    await agree.check();
    await expect(missing).toHaveText('חסרים פרטים: שם מלא, דירה, טלפון נייד, מייל, כתובת, עיר, מיקוד');
    await page.getByTestId('chip-order-pay').click();

    await expectFieldError(page, 'co-name-0', 'אנא הזן שם מלא (שם פרטי ושם משפחה)');
    await expect(page.locator('#co-apt-0-err')).toHaveText('אנא בחר דירה');
    await expect(page.locator('#co-apt-0')).toHaveAttribute('aria-describedby', 'co-apt-0-err');
    await expectFieldError(page, 'co-phone-0', 'אנא הזן מספר טלפון תקין');
    await expectFieldError(page, 'co-email-0', 'אנא הזן כתובת מייל — אליה תישלח הקבלה');
    await expectFieldError(page, 'co-street', 'אנא הזן כתובת');
    await expectFieldError(page, 'co-city', 'אנא הזן עיר');
    await expectFieldError(page, 'co-zip', 'אנא הזן מיקוד בן 7 ספרות');
    await expect(page.locator(SHOWN)).toHaveCount(7);
    await expect(page.locator('#co-name-0')).toBeFocused();
    // No general message instead of the fields.
    await expect(page.locator('.cr-alert')).toHaveCount(0);

    // Each one fixed clears its own, at once.
    await page.locator('#co-name-0').fill('דנה כהן');
    await expectFieldClean(page, 'co-name-0');
    await pickApartment(page);
    await expect(page.locator('#co-apt-0-err')).toHaveCount(0);
    await expect(missing).toHaveText('חסרים פרטים: טלפון נייד, מייל, כתובת, עיר, מיקוד');
    await page.context().close();
  });

  test('"חסרים פרטים": a press scrolls to the first missing field and puts the cursor in it; the unticked box gets its own sentence', async ({ browser }) => {
    const page = await formPage(browser);
    const row = page.getByTestId('chip-order-line').nth(0);
    await row.getByLabel('שם מלא').fill('דנה כהן');
    await pickApartment(page);
    await row.getByLabel('טלפון נייד').fill(`0539${tag}`);
    await row.getByLabel('מייל').fill('form-errors.e2e@example.test');
    const missing = page.getByTestId('chip-order-missing');
    await expect(missing).toHaveText('חסרים פרטים: כתובת, עיר, מיקוד, אישור הפרטים');

    await page.evaluate(() => window.scrollTo(0, 0));
    await missing.click();
    const street = page.locator('#co-street');
    await expect(street).toBeFocused();
    await expect(street).toBeInViewport();
    await expectFieldError(page, 'co-street', 'אנא הזן כתובת');
    // The box: its sentence under its row, the row framed pink-red, the box tied to the sentence.
    await expect(page.locator('#co-agree-err')).toHaveText('יש לאשר כדי להמשיך');
    await expect(page.locator('label.cr-agree').filter({ has: page.locator('#co-agree') })).toHaveClass(/cr-bad/);
    await expect(page.locator('#co-agree')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#co-agree')).toHaveAttribute('aria-describedby', 'co-agree-err');

    // Filled in: the line narrows to what is left, then — only the box
    // missing — becomes the box's own line; ticked, no line at all.
    await street.fill('דוד אלעזר 10');
    await page.locator('#co-city').fill('חיפה');
    await page.locator('#co-zip').fill('3300000');
    await expect(missing).toHaveCount(0);
    await expect(page.getByTestId('chip-order-consent-missing')).toHaveText('כדי לשלם יש לסמן את תיבת האישור.');
    await page.getByTestId('chip-order-consent-missing').click();
    await expect(page.locator('#co-agree')).toBeFocused();
    await page.locator('#co-agree').check();
    await expect(page.locator('#co-agree-err')).toHaveCount(0);
    await expect(page.locator('#co-agree')).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(page.getByTestId('chip-order-consent-missing')).toHaveCount(0);
    await expect(page.getByTestId('chip-order-pay')).toBeEnabled();
    await page.context().close();
  });

  test('a problem the server returns for a field shows under THAT field, not as a general message; changing the field clears it', async ({ browser }) => {
    const page = await formPage(browser);
    const row = page.getByTestId('chip-order-line').nth(0);
    await row.getByLabel('שם מלא').fill('דנה כהן');
    await pickApartment(page);
    await row.getByLabel('טלפון נייד').fill(`0539${tag}`);
    await row.getByLabel('מייל').fill('form-errors.e2e@example.test');
    await page.locator('#co-street').fill('דוד אלעזר 10');
    await page.locator('#co-city').fill('חיפה');
    await page.locator('#co-zip').fill('3300000');
    await page.locator('#co-agree').check();
    // The save is answered here: refused on the city (nothing reaches the server).
    let posts = 0;
    await page.route('**/api/public/chip-order', (route) => {
      posts += 1;
      return route.fulfill({
        status: 400,
        json: { ok: false, message: 'עיר לא מוכרת', issues: [{ path: ['addressCity'], message: 'אנא הזן עיר קיימת' }] },
      });
    });
    await page.getByTestId('chip-order-pay').click();
    await expect.poll(() => posts).toBe(1);
    await expectFieldError(page, 'co-city', 'אנא הזן עיר קיימת');
    await expect(page.locator('#co-city')).toBeFocused();
    await expect(page.locator('.cr-alert')).toHaveCount(0);
    await expect(page.getByText('עיר לא מוכרת')).toHaveCount(0);
    await page.locator('#co-city').fill('חיפה עילית');
    await expectFieldClean(page, 'co-city');
    await page.context().close();
  });

  test('the card fields: when the processor\'s SDK marks a frame invalid, its sentence shows under it, tied to the frame, and goes when the mark goes', async ({ browser }) => {
    const page = await formPage(browser);
    // The SDK's only signal is a class on its frame (no event). Stand in for it.
    await page.evaluate(() => {
      const hf = document.querySelector('#pp-cc-wrap .cr-hf');
      const frame = document.createElement('iframe');
      frame.title = 'e2e card number';
      frame.className = '__payplus_hosted_fields_err_fld';
      hf?.appendChild(frame);
    });
    const err = page.locator('#pp-cc-err');
    await expect(err).toBeVisible();
    await expect(err).toHaveText('אנא הזן מספר כרטיס אשראי תקין');
    const frame = page.locator('#pp-cc-wrap iframe');
    await expect(frame).toHaveAttribute('aria-invalid', 'true');
    await expect(frame).toHaveAttribute('aria-describedby', 'pp-cc-err');
    // The other card fields say nothing.
    await expect(page.locator('#pp-cvv-err')).toBeHidden();
    await page.evaluate(() => document.querySelector('#pp-cc-wrap iframe')?.classList.remove('__payplus_hosted_fields_err_fld'));
    await expect(err).toBeHidden();
    await expect(frame).not.toHaveAttribute('aria-invalid', /.*/);
    await page.context().close();
  });
});
