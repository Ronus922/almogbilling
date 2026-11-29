// /chip-order says what is missing (28/11/2026, Ronen — "the resident is stuck
// with no explanation"): every required or format-checked field has ONE
// sentence of its own, saying the rule the SERVER enforces; the "חסרים פרטים"
// line names every field with a problem in the order of the page; a problem
// the server returns for a field lands on that field. The UI side (the
// pink-red border, the message under the field, blur vs. press, the cursor in
// the first field, aria) is in e2e/chip-order-form-errors.spec.ts.
import { describe, expect, it } from 'vitest';
import { chipOrderSubmitSchema } from '@/lib/validation/requests';
import { CHIP_ORDER_APT_LIMIT_MESSAGE } from '@/lib/chipOrders/model';
import {
  ORDER_FIELD_TEXT as T, missingFieldsLine, orderFieldDomId, orderFormErrors, orderedProblemKeys, serverFieldErrors,
  type OrderFormInput, type OrderRowInput,
} from '@/lib/chipOrders/formErrors';

const TODAY = '2026-11-28';
const PDF = { name: 'lease.pdf', size: 2048, type: 'application/pdf' };

function row(key: number, patch: Partial<OrderRowInput> = {}): OrderRowInput {
  return { key, role: 'owner', name: 'דנה כהן', apt: '1210', qty: 1, phone: '0539312345', email: 'dana@example.test', file: null, end: '', ...patch };
}
function form(patch: Partial<OrderFormInput> = {}): OrderFormInput {
  const rows = patch.rows ?? [row(0)];
  return {
    rows, phone: rows[0]!.phone, email: rows[0]!.email, sameContact: true,
    street: 'דוד אלעזר 10', city: 'חיפה', zip: '3300000', agree: true, agreeRent: false, ...patch,
  };
}

describe('orderFormErrors — one sentence per rule, the rule the server enforces', () => {
  it('a complete form has no problem', () => {
    expect(orderFormErrors(form(), TODAY)).toEqual({});
  });

  it('an empty form names every required field in Ronen\'s wording', () => {
    const empty = form({ rows: [row(0, { name: '', apt: '', phone: '', email: '' })], phone: '', email: '', street: '', city: '', zip: '', agree: false });
    expect(orderFormErrors(empty, TODAY)).toEqual({
      name_0: 'אנא הזן שם מלא (שם פרטי ושם משפחה)',
      apt_0: 'אנא בחר דירה',
      // The row's own phone message comes first (the contact rule is on the same field).
      phone_0: 'אנא הזן מספר טלפון תקין',
      // The first row's email is the receipt's while the contact box is ticked.
      email_0: 'אנא הזן כתובת מייל — אליה תישלח הקבלה',
      street: 'אנא הזן כתובת',
      city: 'אנא הזן עיר',
      zip: 'אנא הזן מיקוד בן 7 ספרות',
      agree: 'יש לאשר כדי להמשיך',
    });
  });

  it('a one-word name says a full name needs two words — exactly what the server refuses', () => {
    const one = form({ rows: [row(0, { name: 'דנה' })] });
    expect(orderFormErrors(one, TODAY).name_0).toBe(T.name);
    const parsed = chipOrderSubmitSchema.safeParse({
      phone: '0539312345', email: 'dana@example.test', addressStreet: 'דוד אלעזר 10', addressCity: 'חיפה', addressZip: '3300000',
      rows: [{ role: 'owner', fullName: 'דנה', apartment: '1210', chipsCount: 1, phone: '0539312345' }],
    });
    expect(parsed.success).toBe(false);
    expect(T.name).toContain('שם פרטי ושם משפחה');
  });

  it('a name with digits: letters only (the server\'s regex)', () => {
    expect(orderFormErrors(form({ rows: [row(0, { name: 'דנה 123' })] }), TODAY).name_0).toBe(T.nameLetters);
  });

  it('phones: a row takes any phone the server reads; the orderer needs an Israeli mobile', () => {
    expect(orderFormErrors(form({ rows: [row(0, { phone: '12' })] }), TODAY).phone_0).toBe(T.phone);
    // A foreign mobile is a phone (a row takes it), but not the contact phone the server takes.
    const foreign = form({ rows: [row(0, { phone: '+447700900123' })], phone: '+447700900123' });
    expect(orderFormErrors(foreign, TODAY).phone_0).toBe(T.mobile);
    expect(orderFormErrors(form({ rows: [row(0), row(1, { phone: '+447700900123' })] }), TODAY).phone_1).toBeUndefined();
    // The contact card's own inputs (box unticked) carry the same rules.
    const own = form({ sameContact: false, phone: '+447700900123', email: 'nope' });
    expect(orderFormErrors(own, TODAY)).toMatchObject({ phone: T.mobile, email: T.email });
  });

  it('a row email is optional, but a typed one must be valid', () => {
    const rows = [row(0), row(1, { email: '' }), row(2, { email: 'nope@' })];
    const e = orderFormErrors(form({ rows }), TODAY);
    expect(e.email_1).toBeUndefined();
    expect(e.email_2).toBe(T.email);
  });

  it('a renter: the lease, its end date (empty / already passed), and the renter box', () => {
    const renter = form({ rows: [row(0, { role: 'tenant' })] });
    expect(orderFormErrors(renter, TODAY)).toMatchObject({ file_0: 'אנא צרף חוזה שכירות', end_0: 'אנא בחר תאריך סיום שכירות', agreeRent: 'יש לאשר כדי להמשיך' });
    const past = form({ rows: [row(0, { role: 'tenant', file: PDF, end: '2026-11-27' })], agreeRent: true });
    expect(orderFormErrors(past, TODAY)).toEqual({ end_0: 'תאריך הסיום כבר עבר' });
    const wrongType = form({ rows: [row(0, { role: 'tenant', file: { name: 'lease.exe', size: 10, type: 'application/x-msdownload' }, end: '2030-01-31' })], agreeRent: true });
    expect(orderFormErrors(wrongType, TODAY).file_0).toBe('החוזה חייב להיות PDF או תמונה');
  });

  it('the quantity over the apartment limit: the existing message, on every row of that apartment', () => {
    const rows = [row(0, { qty: 7 }), row(1, { qty: 4 }), row(2, { apt: '1211', qty: 2 })];
    const e = orderFormErrors(form({ rows }), TODAY);
    expect(e.qty_0).toBe(CHIP_ORDER_APT_LIMIT_MESSAGE);
    expect(e.qty_1).toBe(CHIP_ORDER_APT_LIMIT_MESSAGE);
    expect(e.qty_2).toBeUndefined();
  });
});

describe('missingFieldsLine — "חסרים פרטים: …" in the order of the page', () => {
  it('names each field with a problem; nothing missing → null', () => {
    expect(missingFieldsLine({}, [0])).toBeNull();
    const e = orderFormErrors(form({ rows: [row(0, { name: '' })], city: '', agree: false }), TODAY);
    expect(missingFieldsLine(e, [0])).toBe('חסרים פרטים: שם מלא, עיר, אישור הפרטים');
  });

  it('with several rows, a row\'s field says which row', () => {
    const rows = [row(3), row(8, { apt: '', name: '' })];
    const e = orderFormErrors(form({ rows }), TODAY);
    expect(missingFieldsLine(e, [3, 8])).toBe('חסרים פרטים: שם מלא (שורה 2), דירה (שורה 2)');
  });

  it('orders the keys as the page shows them: rows top to bottom, the contact card, the boxes', () => {
    const problems = { agree: 'x', zip: 'x', email_5: 'x', name_2: 'x', end_5: 'x', street: 'x' };
    expect(orderedProblemKeys(problems, [5, 2])).toEqual(['email_5', 'end_5', 'name_2', 'street', 'zip', 'agree']);
  });

  it('each key maps to the id the page gives that field (the cursor goes there)', () => {
    expect(orderFieldDomId('name_4')).toBe('co-name-4');
    expect(orderFieldDomId('apt_4')).toBe('co-apt-4');
    expect(orderFieldDomId('file_4')).toBe('co-file-4');
    expect(orderFieldDomId('street')).toBe('co-street');
    expect(orderFieldDomId('agreeRent')).toBe('co-agree-rent');
    expect(orderFieldDomId('nonsense')).toBeNull();
  });
});

describe('serverFieldErrors — a problem the server returns for a field lands on that field', () => {
  it('maps the route\'s field issues (rows, contact, address) to the page\'s keys', () => {
    const issues = [
      { path: ['rows', 1, 'leaseEndDate'], message: T.leaseEndPast },
      { path: ['rows', 0, 'chipsCount'], message: CHIP_ORDER_APT_LIMIT_MESSAGE },
      { path: ['phone'], message: T.mobile },
      { path: ['addressZip'], message: 'מיקוד — 7 ספרות' },
      { path: ['trackingToken'], message: 'not a field of the page' },
    ];
    expect(serverFieldErrors(issues, [4, 9], false)).toEqual({
      end_9: T.leaseEndPast,
      qty_4: CHIP_ORDER_APT_LIMIT_MESSAGE,
      phone: T.mobile,
      zip: 'מיקוד — 7 ספרות',
    });
  });

  it('the contact details land on the first row while the box is ticked', () => {
    expect(serverFieldErrors([{ path: ['email'], message: 'x' }], [7], true)).toEqual({ email_7: 'x' });
  });

  it('a field the page itself finds wrong shows the page\'s sentence (same rule, same words)', () => {
    expect(serverFieldErrors([{ path: ['rows', 0, 'fullName'], message: 'נדרש שם מלא — שם פרטי ושם משפחה' }], [0], true, { name_0: T.name }))
      .toEqual({ name_0: T.name });
  });

  it('no field issue → null (the general message stays where it was)', () => {
    expect(serverFieldErrors(undefined, [0], true)).toBeNull();
    expect(serverFieldErrors([{ path: ['trackingToken'], message: 'x' }], [0], true)).toBeNull();
  });
});
