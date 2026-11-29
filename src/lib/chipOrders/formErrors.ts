// The public order form says what is missing (28/11/2026, Ronen — "the
// resident is stuck with no explanation"). Every field that is required or has
// a format rule has ONE clear Hebrew sentence of its own, shown under that
// field; this module holds the rules (the same ones the server enforces —
// chipOrderSubmitSchema and POST /api/public/chip-order), the sentences, the
// names of the fields for the "חסרים פרטים: …" line, and where each field is
// on the page. Pure and isomorphic: the page uses it to check what is typed,
// the route uses ORDER_FIELD_TEXT for the field errors it returns.
//
// The keys of a problem: `<field>_<row key>` for a person row (name, apt, qty,
// phone, email, file, end), `phone` / `email` for the contact card's own
// inputs, `street` / `city` / `zip`, and the agreement boxes `agree` /
// `agreeRent` (they gate the charge, not the save — see ChipOrderForm).

import { toPortalE164 } from '@/lib/portal/phone';
import { CHIP_ORDER_APT_LIMIT_MESSAGE, CHIP_ORDER_LIMITS } from './model';
import { leaseFileProblem } from './lease';
import { contactErrors, contactFieldKey, isEmail } from './contact';

/** One sentence per rule, in the style Ronen set (28/11/2026). */
export const ORDER_FIELD_TEXT = {
  name: 'אנא הזן שם מלא (שם פרטי ושם משפחה)',
  nameLetters: 'אנא הזן שם באותיות בלבד',
  apartment: 'אנא בחר דירה',
  /** A person row's phone: any phone number the server can read. */
  phone: 'אנא הזן מספר טלפון תקין',
  /** The orderer's phone (the contact card, or the first row while it is the
   *  contact): the server takes an Israeli mobile only. */
  mobile: 'אנא הזן מספר טלפון נייד ישראלי תקין (מתחיל ב-05)',
  email: 'אנא הזן כתובת מייל תקינה',
  /** The orderer's email is required: the receipt goes to it. */
  emailRequired: 'אנא הזן כתובת מייל — אליה תישלח הקבלה',
  lease: 'אנא צרף חוזה שכירות',
  leaseTotal: `הקבצים יחד גדולים מדי — אפשר לצרף עד ${CHIP_ORDER_LIMITS.maxLeaseBytesTotal / (1024 * 1024)}MB בהזמנה אחת`,
  leaseEnd: 'אנא בחר תאריך סיום שכירות',
  leaseEndPast: 'תאריך הסיום כבר עבר',
  street: 'אנא הזן כתובת',
  city: 'אנא הזן עיר',
  zip: 'אנא הזן מיקוד בן 7 ספרות',
  consent: 'יש לאשר כדי להמשיך',
  /** The card section (PayPlusCardFields): our own two inputs … */
  cardHolderName: 'אנא הזן את שם בעל הכרטיס כפי שמופיע על הכרטיס',
  cardHolderId: 'אנא הזן מספר תעודת זהות תקין (9 ספרות)',
  /** … and the processor's three frames, when its SDK marks one invalid. */
  cardNumber: 'אנא הזן מספר כרטיס אשראי תקין',
  cardExpiry: 'אנא הזן תוקף כרטיס תקין (חודש ושנה)',
  cardCvv: 'אנא הזן את קוד ה-CVV (3 או 4 הספרות בגב הכרטיס)',
  /** The start of the line next to the pay button. */
  missingPrefix: 'חסרים פרטים:',
} as const;

/** The server's rule for a person's name (chipOrderPersonName). */
const NAME_LETTERS = /^[\p{L}\p{M}\s'׳"״.\-]+$/u;

export type OrderRole = 'owner' | 'tenant';

export interface OrderRowInput {
  key: number;
  role: OrderRole;
  name: string;
  apt: string;
  qty: number;
  phone: string;
  email: string;
  file: { name: string; size: number; type?: string } | null;
  end: string;
}

export interface OrderFormInput {
  rows: OrderRowInput[];
  /** The orderer's phone and email as the order is saved with them. */
  phone: string;
  email: string;
  sameContact: boolean;
  street: string;
  city: string;
  zip: string;
  agree: boolean;
  agreeRent: boolean;
}

/** Rows without an apartment yet count as their own group. */
export const orderGroupKey = (r: Pick<OrderRowInput, 'apt' | 'key'>) => (r.apt ? `a:${r.apt}` : `r:${r.key}`);

/** Every problem of the form, by field. `today` = YYYY-MM-DD (local). */
export function orderFormErrors(v: OrderFormInput, today: string): Record<string, string> {
  const T = ORDER_FIELD_TEXT;
  const e: Record<string, string> = {};
  const perGroup = new Map<string, number>();
  for (const r of v.rows) perGroup.set(orderGroupKey(r), (perGroup.get(orderGroupKey(r)) ?? 0) + r.qty);
  for (const r of v.rows) {
    const name = r.name.trim();
    if (name.split(/\s+/).filter(Boolean).length < 2) e[`name_${r.key}`] = T.name;
    else if (!NAME_LETTERS.test(name)) e[`name_${r.key}`] = T.nameLetters;
    if (!r.apt) e[`apt_${r.key}`] = T.apartment;
    if ((perGroup.get(orderGroupKey(r)) ?? 0) > CHIP_ORDER_LIMITS.maxChipsPerApartment) e[`qty_${r.key}`] = CHIP_ORDER_APT_LIMIT_MESSAGE;
    if (!toPortalE164(r.phone)) e[`phone_${r.key}`] = T.phone;
    if (r.email.trim() && !isEmail(r.email)) e[`email_${r.key}`] = T.email;
    if (r.role === 'tenant') {
      if (!r.file) e[`file_${r.key}`] = T.lease;
      else {
        const p = leaseFileProblem(r.file);
        if (p) e[`file_${r.key}`] = p;
      }
      if (!r.end) e[`end_${r.key}`] = T.leaseEnd;
      else if (r.end < today) e[`end_${r.key}`] = T.leaseEndPast;
    }
  }
  const leaseBytes = v.rows.reduce((s, r) => s + (r.role === 'tenant' ? r.file?.size ?? 0 : 0), 0);
  const lastRenter = [...v.rows].reverse().find((r) => r.role === 'tenant');
  if (leaseBytes > CHIP_ORDER_LIMITS.maxLeaseBytesTotal && lastRenter) e[`file_${lastRenter.key}`] = T.leaseTotal;
  // The contact rules — on the first row's fields while they ARE its details
  // (the row's own message, when it has one, comes first). The keys are
  // contactErrors'; the sentences are this module's.
  for (const field of Object.keys(contactErrors(v, v.sameContact, v.rows[0]?.key))) {
    e[field] ??= field.startsWith('phone') ? T.mobile : v.email.trim() ? T.email : T.emailRequired;
  }
  if (v.street.trim().length < 2) e.street = T.street;
  if (v.city.trim().length < 2) e.city = T.city;
  if (!/^\d{7}$/.test(v.zip.trim())) e.zip = T.zip;
  if (!v.agree) e.agree = T.consent;
  if (v.rows.some((r) => r.role === 'tenant') && !v.agreeRent) e.agreeRent = T.consent;
  return e;
}

// ── Where a field is, and what it is called ───────────────────────────────
const ROW_FIELDS = ['name', 'apt', 'qty', 'phone', 'email', 'file', 'end'] as const;
type RowField = (typeof ROW_FIELDS)[number];
const TOP_FIELDS = ['phone', 'email', 'street', 'city', 'zip', 'agree', 'agreeRent'] as const;

const ROW_LABEL: Record<RowField, string> = {
  name: 'שם מלא', apt: 'דירה', qty: 'כמות כרטיסים', phone: 'טלפון נייד', email: 'מייל', file: 'חוזה שכירות', end: 'תאריך סיום השכירות',
};
const TOP_LABEL: Record<(typeof TOP_FIELDS)[number], string> = {
  phone: 'טלפון נייד (פרטי התקשרות)', email: 'מייל (פרטי התקשרות)', street: 'כתובת', city: 'עיר', zip: 'מיקוד',
  agree: 'אישור הפרטים', agreeRent: 'התחייבות השוכר',
};
const TOP_DOM_ID: Record<(typeof TOP_FIELDS)[number], string> = {
  phone: 'co-phone', email: 'co-email', street: 'co-street', city: 'co-city', zip: 'co-zip', agree: 'co-agree', agreeRent: 'co-agree-rent',
};

function parseRowKey(key: string): { field: RowField; row: number } | null {
  const m = /^([a-z]+)_(\d+)$/.exec(key);
  if (!m || !(ROW_FIELDS as readonly string[]).includes(m[1])) return null;
  return { field: m[1] as RowField, row: Number(m[2]) };
}

/** The id of the element a problem's key belongs to (the one that takes the
 *  focus): `co-name-3`, `co-apt-3`, `co-street`, … The page gives its
 *  inputs exactly these ids, and the message under each is `<id>-err`. */
export function orderFieldDomId(key: string): string | null {
  const row = parseRowKey(key);
  if (row) return `co-${row.field}-${row.row}`;
  return (TOP_FIELDS as readonly string[]).includes(key) ? TOP_DOM_ID[key as (typeof TOP_FIELDS)[number]] : null;
}

/** The problems' keys in the order of the page: the rows top to bottom (each
 *  row's fields in their order), then the contact card, then the boxes. */
export function orderedProblemKeys(problems: Record<string, string>, rowKeys: number[]): string[] {
  const out: string[] = [];
  for (const k of rowKeys) for (const f of ROW_FIELDS) if (problems[`${f}_${k}`]) out.push(`${f}_${k}`);
  for (const f of TOP_FIELDS) if (problems[f]) out.push(f);
  return out;
}

/** "חסרים פרטים: שם מלא, עיר, אישור הפרטים" — every field with a problem, in
 *  the order of the page (a row's fields say which row when there are
 *  several). Null = nothing is missing. */
export function missingFieldsLine(problems: Record<string, string>, rowKeys: number[]): string | null {
  const keys = orderedProblemKeys(problems, rowKeys);
  if (keys.length === 0) return null;
  const names = keys.map((key) => {
    const row = parseRowKey(key);
    if (!row) return TOP_LABEL[key as (typeof TOP_FIELDS)[number]];
    const label = ROW_LABEL[row.field];
    return rowKeys.length > 1 ? `${label} (שורה ${rowKeys.indexOf(row.row) + 1})` : label;
  });
  return `${ORDER_FIELD_TEXT.missingPrefix} ${[...new Set(names)].join(', ')}`;
}

// ── What the server refused a save for, on its fields ─────────────────────
// The route answers a refused field as a zod issue would: { path, message } —
// the schema's own issues, and (28/11/2026) the route's own row rules.
const ISSUE_ROW_FIELD: Record<string, RowField> = {
  fullName: 'name', apartment: 'apt', chipsCount: 'qty', phone: 'phone', email: 'email', leaseEndDate: 'end', leaseKey: 'file',
};
const ISSUE_TOP_FIELD: Record<string, string> = { addressStreet: 'street', addressCity: 'city', addressZip: 'zip' };

/** The server's field problems → the form's keys. A field the page itself
 *  finds a problem in shows the page's sentence (the same rule, the same
 *  words); otherwise the server's. Null = none of the issues is a field's. */
export function serverFieldErrors(
  issues: unknown, rowKeys: number[], sameContact: boolean, ownProblems: Record<string, string> = {},
): Record<string, string> | null {
  if (!Array.isArray(issues)) return null;
  const out: Record<string, string> = {};
  for (const issue of issues) {
    if (!issue || typeof issue !== 'object') continue;
    const { path, message } = issue as { path?: unknown; message?: unknown };
    if (!Array.isArray(path) || typeof message !== 'string') continue;
    const [first, index, field] = path as unknown[];
    let key: string | null = null;
    if (first === 'rows' && typeof index === 'number' && typeof field === 'string' && ISSUE_ROW_FIELD[field] && rowKeys[index] !== undefined) {
      key = `${ISSUE_ROW_FIELD[field]}_${rowKeys[index]}`;
    } else if (first === 'phone' || first === 'email') {
      // The contact details: on the first row's field while they are its own.
      key = contactFieldKey(first, sameContact, rowKeys[0]);
    } else if (typeof first === 'string' && ISSUE_TOP_FIELD[first]) {
      key = ISSUE_TOP_FIELD[first];
    }
    if (key) out[key] ??= ownProblems[key] ?? message;
  }
  return Object.keys(out).length > 0 ? out : null;
}

