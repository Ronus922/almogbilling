import { test, expect, type Locator, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';

// "הנפקת צ׳יפ" fills in what the residents register already knows (29/11/2026,
// Ronen) — the window WITHOUT an order:
//   · "בעלים" / "שוכר" fill the holder's name, mobile phone and email from the
//     register; a renter's lease end date too, when a paid order of the
//     apartment holds one; "פרטי המזמין" follows the same person, with the
//     register's address for the owner;
//   · a role switch replaces only what the window itself filled — text the
//     staff typed is never replaced or cleared; "אורח" fills nothing;
//   · several people of one role: a small choice of names;
//   · nobody in the register: the roles cannot be chosen, the fields stay
//     empty, and the "השלם פרטים" hint is there, as before;
//   · an added holder block behaves the same;
//   · a save issues the chip with what the block shows — and the register is
//     not touched.
// Numeric fixture apartments far from the seed (996…); everything is removed
// by the ids this file made.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
pool.on('error', () => undefined);

/** A proof screenshot — only when a run names a folder for it (never in CI). */
const PROOF_DIR = process.env.CHIP_PROOF_DIR;
async function proof(page: Page, name: string) {
  if (PROOF_DIR) await page.screenshot({ path: `${PROOF_DIR}/${name}.png` });
}

const tag = String(Date.now()).slice(-6);
const APT_FULL = `996${tag}1`; // an owner and a renter, both with an email; an address; a paid order with the renter's lease
const APT_MANY = `996${tag}2`; // two owners, no renter
const APT_NONE = `996${tag}3`; // nobody in the register
const made = { contacts: {} as Record<string, string>, orders: [] as string[] };

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Israel's date `days` from today, YYYY-MM-DD. */
const israelDay = (days: number) => DAY.format(new Date(Date.now() + days * 86_400_000));
const LEASE_END = israelDay(120);

const OWNER = { name: 'בעלת מרשם', phone: '0539301001', email: 'owner.prefill.e2e@example.test' };
const RENTER = { name: 'שוכר מרשם', phone: '0539301002', email: 'renter.prefill.e2e@example.test' };
const FIRST = { name: 'בעלים ראשון', phone: '0539301003', email: 'first.prefill.e2e@example.test' };
const SECOND = { name: 'בעלים שני', phone: '0539301004', email: 'second.prefill.e2e@example.test' };

function issueWindow(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: 'הנפקת צ׳יפ' });
}

/** "הנפק צ׳יפ" → the apartment, with the register's people of it loaded. */
async function openFor(page: Page, apt: string): Promise<Locator> {
  await page.goto('/chips');
  await page.getByRole('button', { name: 'הנפק צ׳יפ' }).click();
  const issue = issueWindow(page);
  const people = page.waitForResponse((r) => r.url().includes('/api/chips/registry-people') && r.ok());
  await issue.getByText('בחר דירה או יחידה…').click();
  await page.getByPlaceholder('מספר דירה או שם דייר…').fill(apt);
  await page.locator('[data-slot="popover-content"]').getByRole('button').filter({ hasText: apt }).first().click();
  await people;
  await expect(issue.getByTestId('chip-holder-block').first().getByRole('radio', { name: 'אורח', exact: true })).toBeVisible();
  return issue;
}

const role = (block: Locator, name: 'בעלים' | 'שוכר' | 'מפעיל' | 'אורח') => block.getByRole('radio', { name, exact: true });

async function expectHolder(block: Locator, who: { name: string; phone: string; email: string }) {
  await expect(block.getByLabel('שם מלא')).toHaveValue(who.name);
  await expect(block.getByLabel('טלפון נייד')).toHaveValue(who.phone);
  await expect(block.getByLabel('מייל')).toHaveValue(who.email);
}

async function expectOrderer(orderer: Locator, who: { name: string; phone: string; email: string; street: string; city: string; zip: string }) {
  await expect(orderer.getByLabel('שם מלא')).toHaveValue(who.name);
  await expect(orderer.getByLabel('טלפון נייד')).toHaveValue(who.phone);
  await expect(orderer.getByLabel('מייל')).toHaveValue(who.email);
  await expect(orderer.getByLabel('כתובת מגורים נוכחית (רחוב ומספר בית)')).toHaveValue(who.street);
  await expect(orderer.getByLabel('עיר')).toHaveValue(who.city);
  await expect(orderer.getByLabel('מיקוד')).toHaveValue(who.zip);
}

/** Nothing here is saved unless the test says so: the window is left without
 *  saving. (Choosing an apartment already counts as a change, so the window
 *  always asks before it closes.) */
async function closeWithoutSaving(page: Page) {
  const issue = issueWindow(page);
  await issue.getByTestId('chip-issue-close').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'צא ללא שמירה' }).click();
  await expect(issue).toHaveCount(0);
}

test.beforeAll(async () => {
  for (const apt of [APT_FULL, APT_MANY, APT_NONE]) {
    const c = await pool.query<{ id: string }>(`insert into public.contacts (apartment_number) values ($1) returning id`, [apt]);
    made.contacts[apt] = c.rows[0]!.id;
  }
  await pool.query(
    `update public.contacts
        set owner_name = $2, owner_phone = $3, owner_email = $4, tenant_name = $5, tenant_phone = $6, tenant_email = $7,
            address = 'הנמל 3, חיפה 3300000'
      where id = $1`,
    [made.contacts[APT_FULL], OWNER.name, OWNER.phone, OWNER.email, RENTER.name, RENTER.phone, RENTER.email],
  );
  await pool.query(`update public.contacts set owner_name = $2, owner_phone = $3, owner_email = $4 where id = $1`,
    [made.contacts[APT_MANY], FIRST.name, FIRST.phone, FIRST.email]);
  await pool.query(
    `insert into public.contact_people (contact_id, role, name, phone, email, is_primary_contact, sort_order) values ($1, 'owner', $2, $3, $4, false, 0)`,
    [made.contacts[APT_MANY], SECOND.name, SECOND.phone, SECOND.email],
  );

  // What the system knows about the renter's lease: a paid (and delivered)
  // order of the apartment, made by the same renter — the same phone.
  const o = await pool.query<{ id: string }>(
    `insert into public.chip_orders
       (full_name, phone_e164, email, address, role, status, total, tracking_token, paid_at, due_at, ready_at, collected_at,
        grow_process_id, grow_transaction_id, grow_asmachta, address_street, address_city, address_zip)
     values ($1, '+972539301002', $2, 'הנמל 3, חיפה 3300000', 'tenant', 'collected', 50, $3, now(), now() + interval '3 days', now(), now(),
             $4, $5, 'e2e', 'הנמל 3', 'חיפה', '3300000')
     returning id`,
    [RENTER.name, RENTER.email, randomBytes(32).toString('base64url'), `e2e-pf-p-${tag}`, `e2e-pf-t-${tag}`],
  );
  made.orders.push(o.rows[0]!.id);
  const item = await pool.query<{ id: string }>(
    `insert into public.chip_order_items (order_id, contact_id, apartment_number, chips_count, unit_price, threshold, price_above, line_total, match_status)
     values ($1, $2, $3, 1, 50, 2, 50, 50, 'matched') returning id`,
    [o.rows[0]!.id, made.contacts[APT_FULL], APT_FULL],
  );
  await pool.query(
    `insert into public.chip_order_holders (order_id, item_id, position, source, role, full_name, phone, email, chips_count, lease_end_date)
     values ($1, $2, 0, 'order', 'tenant', $3, '+972539301002', $4, 1, $5)`,
    [o.rows[0]!.id, item.rows[0]!.id, RENTER.name, RENTER.email, LEASE_END],
  );
});

test.afterAll(async () => {
  const contactIds = Object.values(made.contacts);
  const chips = await pool.query<{ id: string }>(`select id from public.chips where contact_id = any($1::uuid[])`, [contactIds]);
  for (const { id } of chips.rows) {
    await pool.query(`delete from public.chip_events where chip_id = $1`, [id]);
    await pool.query(`delete from public.chips where id = $1`, [id]);
  }
  for (const id of made.orders) await pool.query(`delete from public.chip_orders where id = $1`, [id]);
  for (const id of contactIds) await pool.query(`delete from public.chip_reception_records where contact_id = $1`, [id]);
  for (const id of contactIds) await pool.query(`delete from public.contacts where id = $1`, [id]);
  await pool.end();
});

test('"בעלים" fills the name, the phone and the email from the register, "שוכר" also the lease end date; "פרטי המזמין" follows the same person — the address for the owner; untouched fields follow every switch, and "אורח" fills nothing', async ({ page }) => {
  const issue = await openFor(page, APT_FULL);
  const block = issue.getByTestId('chip-holder-block').first();
  const orderer = issue.getByTestId('chip-reception-orderer');

  // Nothing is chosen yet: nothing is filled.
  await expectHolder(block, { name: '', phone: '', email: '' });
  await expectOrderer(orderer, { name: '', phone: '', email: '', street: '', city: '', zip: '' });
  await expect(block.getByTestId('chip-registry-people')).toHaveCount(0); // one person per role: no choice to make

  await role(block, 'בעלים').click();
  await expectHolder(block, OWNER);
  await expect(block.getByTestId('chip-lease-box')).toHaveCount(0); // an owner has no lease
  await expectOrderer(orderer, { ...OWNER, street: 'הנמל 3', city: 'חיפה', zip: '3300000' });
  // The yellow note: an edit here is this issuance's only.
  await expect(block).toContainText('מרשם הדיירים לא מתעדכן');

  await proof(page, 'sandbox-issue-window-owner-filled');
  await role(block, 'שוכר').click();
  await expectHolder(block, RENTER);
  await expect(block.getByLabel('תאריך סיום חוזה')).toHaveValue(LEASE_END);
  await proof(page, 'sandbox-issue-window-renter-filled');
  // The register holds no address for a renter: the orderer's stays empty.
  await expectOrderer(orderer, { ...RENTER, street: '', city: '', zip: '' });

  // Back: nothing was typed, so everything is the owner's again — and the renter's lease date is gone with him.
  await role(block, 'בעלים').click();
  await expectHolder(block, OWNER);
  await expect(block.getByTestId('chip-lease-box')).toHaveCount(0);
  await expectOrderer(orderer, { ...OWNER, street: 'הנמל 3', city: 'חיפה', zip: '3300000' });

  // A guest is nobody of the register.
  await role(block, 'אורח').click();
  await expectHolder(block, { name: '', phone: '', email: '' });
  await expectOrderer(orderer, { name: '', phone: '', email: '', street: '', city: '', zip: '' });

  await closeWithoutSaving(page);
});

test('once the staff typed anything in a block, a role switch refills nothing in it — nothing is replaced, nothing is cleared; "פרטי המזמין" keeps what was typed in it', async ({ page }) => {
  const issue = await openFor(page, APT_FULL);
  const block = issue.getByTestId('chip-holder-block').first();
  const orderer = issue.getByTestId('chip-reception-orderer');

  await role(block, 'בעלים').click();
  await expectHolder(block, OWNER);
  await block.getByLabel('טלפון נייד').fill('0541112233');
  await block.getByLabel('מייל').fill('typed.prefill.e2e@example.test');
  await orderer.getByLabel('עיר').fill('נשר');

  // To the renter: something was typed in the block, so the switch refills
  // NOTHING — the role changes, the name is still the one that was there, the
  // typed phone and email stay, and no lease date is brought.
  await role(block, 'שוכר').click();
  await expect(role(block, 'שוכר')).toBeChecked();
  await expectHolder(block, { name: OWNER.name, phone: '0541112233', email: 'typed.prefill.e2e@example.test' });
  await expect(block.getByLabel('תאריך סיום חוזה')).toHaveValue('');
  // The orderer: the typed city stays; the register holds no address for a renter.
  await expectOrderer(orderer, { name: OWNER.name, phone: '0541112233', email: 'typed.prefill.e2e@example.test', street: '', city: 'נשר', zip: '' });

  // A lease date the staff set is theirs too.
  const typedEnd = israelDay(400);
  await block.getByLabel('תאריך סיום חוזה').fill(typedEnd);

  // Back to the owner: still nothing refilled; the address returns around the typed city.
  await role(block, 'בעלים').click();
  await expectHolder(block, { name: OWNER.name, phone: '0541112233', email: 'typed.prefill.e2e@example.test' });
  await expectOrderer(orderer, { name: OWNER.name, phone: '0541112233', email: 'typed.prefill.e2e@example.test', street: 'הנמל 3', city: 'נשר', zip: '3300000' });

  // Now the name is typed as well: no switch touches any of the three.
  await block.getByLabel('שם מלא').fill('שם שהוקלד');
  await role(block, 'שוכר').click();
  await expectHolder(block, { name: 'שם שהוקלד', phone: '0541112233', email: 'typed.prefill.e2e@example.test' });
  await expect(block.getByLabel('תאריך סיום חוזה')).toHaveValue(typedEnd);
  await role(block, 'אורח').click();
  await expectHolder(block, { name: 'שם שהוקלד', phone: '0541112233', email: 'typed.prefill.e2e@example.test' });
  await role(block, 'בעלים').click();
  await expectHolder(block, { name: 'שם שהוקלד', phone: '0541112233', email: 'typed.prefill.e2e@example.test' });
  // An owner block that names somebody else: the register's address is not his.
  await expectOrderer(orderer, { name: 'שם שהוקלד', phone: '0541112233', email: 'typed.prefill.e2e@example.test', street: '', city: 'נשר', zip: '' });

  await closeWithoutSaving(page);
});

test('several people of one role: a small choice of names — the first is filled, another name refills what was not typed; a role nobody holds cannot be chosen', async ({ page }) => {
  const issue = await openFor(page, APT_MANY);
  const block = issue.getByTestId('chip-holder-block').first();

  // No renter and no operator in the register: not offered, with the hint.
  await expect(role(block, 'שוכר')).toBeDisabled();
  await expect(role(block, 'מפעיל')).toBeDisabled();
  await expect(block.locator('.ci-hint')).toContainText('לא הוזנו פרטים');
  await expect(block.getByRole('link', { name: /השלם פרטים/ })).toBeVisible();
  await expect(block.getByTestId('chip-registry-people')).toHaveCount(0); // no role yet

  await role(block, 'בעלים').click();
  await expectHolder(block, FIRST);
  const choice = block.getByTestId('chip-registry-people');
  await expect(choice).toContainText('במרשם 2 בעלים');
  const names = choice.getByTestId('chip-registry-person');
  await expect(names).toHaveText([FIRST.name, SECOND.name]);
  await expect(names.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(names.nth(1)).toHaveAttribute('aria-pressed', 'false');
  // A finger's target: 44px with the invisible hit area around the 40px button.
  const box = (await names.nth(1).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(40);
  expect(box.width).toBeGreaterThanOrEqual(44);

  await proof(page, 'sandbox-issue-window-two-owners-choice');
  await names.nth(1).click();
  await expectHolder(block, SECOND);
  await expect(names.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(names.nth(0)).toHaveAttribute('aria-pressed', 'false');

  // A typed email stays when the other name is chosen; the name and the phone follow.
  await block.getByLabel('מייל').fill('typed.many.e2e@example.test');
  await names.nth(0).click();
  await expectHolder(block, { name: FIRST.name, phone: FIRST.phone, email: 'typed.many.e2e@example.test' });

  // A name of somebody else: neither of the two is marked.
  await block.getByLabel('שם מלא').fill('אדם אחר לגמרי');
  await expect(names.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(names.nth(1)).toHaveAttribute('aria-pressed', 'false');

  await closeWithoutSaving(page);
});

test('nobody in the register: no role of it can be chosen, the fields stay empty with the "השלם פרטים" hint — and "אורח" fills nothing', async ({ page }) => {
  const issue = await openFor(page, APT_NONE);
  const block = issue.getByTestId('chip-holder-block').first();
  for (const name of ['בעלים', 'שוכר', 'מפעיל'] as const) await expect(role(block, name)).toBeDisabled();
  await expect(block.locator('.ci-hint')).toContainText('בעלים / שוכר / מפעיל — לא הוזנו פרטים');
  await expect(block.getByRole('link', { name: /השלם פרטים/ })).toBeVisible();
  await expectHolder(block, { name: '', phone: '', email: '' });

  await role(block, 'אורח').click();
  await expectHolder(block, { name: '', phone: '', email: '' });
  await expect(block.getByTestId('chip-registry-people')).toHaveCount(0);
  await expectOrderer(issue.getByTestId('chip-reception-orderer'), { name: '', phone: '', email: '', street: '', city: '', zip: '' });

  await closeWithoutSaving(page);
});

test('an added holder block ("הוסף בעל צ׳יפ") is filled the same way, and keeps what was typed in it', async ({ page }) => {
  const issue = await openFor(page, APT_FULL);
  const blocks = issue.getByTestId('chip-holder-block');
  await role(blocks.nth(0), 'בעלים').click();
  await expectHolder(blocks.nth(0), OWNER);

  await issue.getByRole('button', { name: 'הוסף בעל צ׳יפ' }).click();
  await expect(blocks).toHaveCount(2);
  const second = blocks.nth(1);
  await expectHolder(second, { name: '', phone: '', email: '' });
  await expect(role(second, 'בעלים')).toBeDisabled(); // the owner is the first block's
  await role(second, 'שוכר').click();
  await expectHolder(second, RENTER);
  await expect(second.getByLabel('תאריך סיום חוזה')).toHaveValue(LEASE_END);

  // A phone typed in it: from here no role switch refills or clears the block.
  await second.getByLabel('טלפון נייד').fill('0547778899');
  await role(second, 'אורח').click();
  await expectHolder(second, { name: RENTER.name, phone: '0547778899', email: RENTER.email });
  await role(second, 'שוכר').click();
  await expectHolder(second, { name: RENTER.name, phone: '0547778899', email: RENTER.email });
  // The typed phone deleted: the block is untouched again, and a switch refills it.
  await second.getByLabel('טלפון נייד').fill('');
  await role(second, 'אורח').click();
  await expectHolder(second, { name: '', phone: '', email: '' });
  await role(second, 'שוכר').click();
  await expectHolder(second, RENTER);
  // The first block was not touched by any of it.
  await expectHolder(blocks.nth(0), OWNER);

  await closeWithoutSaving(page);
});

test('a role chosen before the register\'s people arrived: the card fills the name and the phone, and the email and the lease date land when they arrive — in empty fields only', async ({ page }) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const PEOPLE = /\/api\/chips\/registry-people\?/;
  await page.route(PEOPLE, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/chips');
  await page.getByRole('button', { name: 'הנפק צ׳יפ' }).click();
  const issue = issueWindow(page);
  await issue.getByText('בחר דירה או יחידה…').click();
  await page.getByPlaceholder('מספר דירה או שם דייר…').fill(APT_FULL);
  await page.locator('[data-slot="popover-content"]').getByRole('button').filter({ hasText: APT_FULL }).first().click();
  const blocks = issue.getByTestId('chip-holder-block');
  const first = blocks.nth(0);

  await role(first, 'שוכר').click();
  await expectHolder(first, { name: RENTER.name, phone: RENTER.phone, email: '' });
  await expect(first.getByLabel('תאריך סיום חוזה')).toHaveValue('');
  // A second block whose email the staff typed before the answer came.
  await issue.getByRole('button', { name: 'הוסף בעל צ׳יפ' }).click();
  const second = blocks.nth(1);
  await role(second, 'בעלים').click();
  await expectHolder(second, { name: OWNER.name, phone: OWNER.phone, email: '' });
  await second.getByLabel('מייל').fill('typed.late.e2e@example.test');

  const answered = page.waitForResponse((r) => r.url().includes('/api/chips/registry-people') && r.ok());
  release();
  await answered;
  await expectHolder(first, RENTER);
  await expect(first.getByLabel('תאריך סיום חוזה')).toHaveValue(LEASE_END);
  await expectHolder(second, { name: OWNER.name, phone: OWNER.phone, email: 'typed.late.e2e@example.test' });

  await page.unroute(PEOPLE);
  await closeWithoutSaving(page);
});

test('a save issues the chip with what the block shows — the register\'s email and lease date, the phone the staff typed — and the register itself is not touched', async ({ page }) => {
  const issue = await openFor(page, APT_FULL);
  const block = issue.getByTestId('chip-holder-block').first();
  await role(block, 'שוכר').click();
  await expectHolder(block, RENTER);
  await block.getByLabel('טלפון נייד').fill('0541112233');

  const number = `PF${tag}1`;
  const input = block.getByLabel(/^מספר צ׳יפ/);
  await input.click();
  await input.fill(number);
  await input.press('Enter');
  await expect(block.getByText(number, { exact: true })).toBeVisible();
  await issue.getByTestId('chip-reception-payment').getByTestId('chip-pay-none').click();
  const save = issue.getByTestId('chip-issue-save');
  await expect(save).toBeEnabled();
  await save.click();
  await expect(issue).toHaveCount(0);

  const chip = (await pool.query<{ resident_role: string; holder_name: string | null; holder_phone: string | null; holder_email: string | null; lease_end_date: string | null }>(
    `select resident_role, holder_name, holder_phone, holder_email, to_char(lease_end_date, 'YYYY-MM-DD') as lease_end_date
       from public.chips where contact_id = $1 and chip_number = $2`,
    [made.contacts[APT_FULL], number],
  )).rows[0]!;
  expect(chip).toMatchObject({ resident_role: 'tenant', holder_name: RENTER.name, holder_email: RENTER.email, lease_end_date: LEASE_END });
  expect(chip.holder_phone ?? '').toContain('541112233');

  // The register: exactly as it was.
  const registry = (await pool.query<{ tenant_name: string; tenant_phone: string; tenant_email: string; owner_phone: string }>(
    `select tenant_name, tenant_phone, tenant_email, owner_phone from public.contacts where id = $1`, [made.contacts[APT_FULL]])).rows[0]!;
  expect(registry).toEqual({ tenant_name: RENTER.name, tenant_phone: RENTER.phone, tenant_email: RENTER.email, owner_phone: OWNER.phone });

  // And the renter now has chips: his block opens from them, as before — a
  // block of saved chips is not refilled from the register.
  const again = await openFor(page, APT_FULL);
  const saved = again.getByTestId('chip-holder-block').filter({ hasText: number });
  await expect(saved.getByLabel('טלפון נייד')).toHaveValue(/541112233/);
  await expect(saved.getByLabel('מייל')).toHaveValue(RENTER.email);
  await expect(saved.getByTestId('chip-registry-people')).toHaveCount(0);
  await closeWithoutSaving(page);
});
