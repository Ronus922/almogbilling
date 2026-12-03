import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/env';

// PayPlus — the card processor of the chips module (hosted fields).
// Everything here is taken from the official docs (docs.payplus.co.il, read
// 25/11/2026) and from PayPlus's own hosted-fields sample
// (github.com/PayPlus-Gateway/hosted-fields-sample), nothing guessed:
//   PaymentPages/generateLink  R/post_paymentpages-generatelink — opens a
//       payment page request. The reference does not list a hosted-fields
//       flag; the sample's payment.php sends `hosted_fields: true` and
//       `refURL_origin` (the origin of the page that mounts the fields), and
//       the reply then carries `hosted_fields_uuid` next to `page_request_uid`.
//   PaymentPages/ipn           R/post_paymentpages-ipn — the server-side
//       lookup of a payment page request (what happened on it). Its reply is
//       FLAT (data.transaction_uid, data.type "Charge", data.status_code …),
//       and a session without a transaction answers HTTP 200 with
//       results.status "error" / "can-not-find-payment_request_uid" — both
//       seen on the sandbox on 25/11/2026, neither is in the reference.
//   The callback               R/validate-requests-received-from-payplus —
//       header `user-agent: PayPlus` and header `hash` = base64 of
//       HMAC-SHA256(secret key, the JSON body).
// Authentication: the `api-key` and `secret-key` headers (the reference).
//
// THE KEYS ARE SERVER-ONLY. They are read here, sent to PayPlus in two request
// headers, and go nowhere else: not into a response to a browser, not into a
// log line, not into an error message (PayPlusApiError carries PayPlus's own
// text, scrubbed of both values in case the far side ever echoes one).

export type PayPlusMode = 'sandbox' | 'production';

/** docs: "PayPlus REST API Environment URLs". The browser SDK takes the same
 *  host as its `origin` (the hosted-field frames are served from it). */
const ORIGIN: Record<PayPlusMode, string> = {
  sandbox: 'https://restapidev.payplus.co.il',
  production: 'https://restapi.payplus.co.il',
};
const API_PATH = '/api/v1.0';
const TIMEOUT_MS = 20_000;

export interface PayPlusConfig {
  mode: PayPlusMode;
  /** The API host, which is also the `origin` the browser SDK needs. */
  origin: string;
  apiKey: string;
  secretKey: string;
  pageUid: string;
}

/** The configuration of ONE environment — its own three values only (the
 *  other environment's values are never a fallback), or null when any of them
 *  is missing. Whether a configuration may be USED for an order is not decided
 *  here: see src/lib/chipOrders/cardPayment.ts (testCardConfig / liveCardConfig). */
export function payplusConfigFor(mode: PayPlusMode): PayPlusConfig | null {
  const apiKey = mode === 'sandbox' ? env.PAYPLUS_DEV_API_KEY : env.PAYPLUS_PROD_API_KEY;
  const secretKey = mode === 'sandbox' ? env.PAYPLUS_DEV_SECRET_KEY : env.PAYPLUS_PROD_SECRET_KEY;
  const pageUid = mode === 'sandbox' ? env.PAYPLUS_DEV_PAGE_UID : env.PAYPLUS_PROD_PAGE_UID;
  if (!apiKey || !secretKey || !pageUid) return null;
  return { mode, origin: ORIGIN[mode], apiKey, secretKey, pageUid };
}

export class PayPlusApiError extends Error {
  constructor(
    readonly endpoint: string,
    /** HTTP status, or 0 when no reply arrived (network, timeout). */
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'PayPlusApiError';
  }
}

/** PayPlus's text for a log line: never longer than 300 characters and never
 *  holding either key. */
function safeText(cfg: PayPlusConfig, text: string): string {
  let out = text;
  for (const secret of [cfg.apiKey, cfg.secretKey]) {
    if (secret) out = out.split(secret).join('[redacted]');
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, 300);
}

async function post(cfg: PayPlusConfig, endpoint: string, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${cfg.origin}${API_PATH}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'almog-billing/1.0',
        'api-key': cfg.apiKey,
        'secret-key': cfg.secretKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch (e) {
    // The cause may be a fetch error object; only its name is kept.
    throw new PayPlusApiError(endpoint, 0, `no reply from PayPlus (${(e as Error).name})`);
  }
  const text = await res.text().catch(() => '');
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const j = (json ?? {}) as { message?: unknown; results?: { description?: unknown } };
    const said = typeof j.message === 'string' ? j.message
      : typeof j.results?.description === 'string' ? j.results.description
        : text;
    throw new PayPlusApiError(endpoint, res.status, safeText(cfg, said || `HTTP ${res.status}`));
  }
  return json;
}

// ── generateLink (hosted fields) ───────────────────────────────────────────

export interface HostedFieldsSessionInput {
  /** The amount the SERVER computed from the saved order. */
  amount: number;
  orderNumber: number;
  /** The origin of the page that mounts the fields (scheme + host). */
  pageOrigin: string;
  /** Our public callback URL. */
  callbackUrl: string;
  /** The payer as the order knows them. Without an email (an order made at
   *  the reception may have none) no customer is sent — the docs make the
   *  object optional, and require name + email when it is sent. */
  customer: { name: string; email: string | null; phone: string | null };
}

export interface HostedFieldsSession {
  pageRequestUid: string;
  hostedFieldsUuid: string;
}

/** The body of generateLink for one order — exported for the tests: a regular
 *  charge (J4), one payment, the order number in more_info, hosted fields. */
export function hostedFieldsRequestBody(cfg: PayPlusConfig, input: HostedFieldsSessionInput): Record<string, unknown> {
  return {
    payment_page_uid: cfg.pageUid,
    charge_method: 1, // 1 = Charge (J4)
    amount: input.amount,
    currency_code: 'ILS',
    language_code: 'he',
    // Our own messages go out when the order turns paid; PayPlus sends none.
    sendEmailApproval: false,
    sendEmailFailure: false,
    // One payment, always: no instalments, no credit plan, no field for them.
    payments: 1,
    payments_selected: 1,
    payments_credit: false,
    hide_payments_field: true,
    create_token: false,
    // No invoice / receipt from PayPlus: documents are a separate, later step.
    initial_invoice: false,
    // The card, and the wallets the SDK can draw next to the hosted fields
    // (SetGooglePay / SetApplePay — 26/11/2026). The SDK shows a wallet button
    // only when the page request's payment_methods carry it AND (Apple) the
    // device can pay with it; a wallet the account does not have is simply not
    // shown. No bit: it exists only on PayPlus's own payment page, not in
    // hosted fields (docs/chip-orders.md, "bit").
    charge_default: 'credit-card',
    allowed_charge_methods: ['credit-card', 'google-pay', 'apple-pay'],
    expiry_datetime: String(PAGE_EXPIRY_MINUTES),
    more_info: String(input.orderNumber),
    refURL_callback: input.callbackUrl,
    send_failure_callback: true,
    // Hosted fields (PayPlus's sample, payment.php).
    hosted_fields: true,
    refURL_origin: input.pageOrigin,
    ...(input.customer.email
      ? {
        customer: {
          customer_name: input.customer.name,
          email: input.customer.email,
          ...(input.customer.phone ? { phone: input.customer.phone } : {}),
        },
      }
      : {}),
  };
}

/** Minutes a payment page request lives (generateLink `expiry_datetime`). */
export const PAGE_EXPIRY_MINUTES = 30;

const UID_RE = /^[0-9a-fA-F-]{16,64}$/;

export async function createHostedFieldsSession(cfg: PayPlusConfig, input: HostedFieldsSessionInput): Promise<HostedFieldsSession> {
  const endpoint = '/PaymentPages/generateLink';
  const json = (await post(cfg, endpoint, hostedFieldsRequestBody(cfg, input))) as {
    results?: { status?: unknown; description?: unknown };
    data?: { page_request_uid?: unknown; hosted_fields_uuid?: unknown };
  } | null;
  const pageRequestUid = json?.data?.page_request_uid;
  const hostedFieldsUuid = json?.data?.hosted_fields_uuid;
  if (json?.results?.status !== 'success' || typeof pageRequestUid !== 'string' || !UID_RE.test(pageRequestUid)) {
    const said = typeof json?.results?.description === 'string' ? json.results.description : 'unexpected reply';
    throw new PayPlusApiError(endpoint, 200, safeText(cfg, said));
  }
  if (typeof hostedFieldsUuid !== 'string' || !UID_RE.test(hostedFieldsUuid)) {
    // The account answered, but without the hosted-fields identifier: hosted
    // fields are not enabled for this payment page.
    throw new PayPlusApiError(endpoint, 200, 'the reply carries no hosted_fields_uuid (hosted fields not enabled for this payment page?)');
  }
  return { pageRequestUid, hostedFieldsUuid };
}

/**
 * PaymentPages/Disable/{page_request_uid} (docs: "Payment Request UID you would
 * like to disable") — a payment session whose amount no longer matches its
 * order is killed, so nothing more can be charged through it. Best-effort: the
 * caller has already ruled out a charge on it, and a charge that slipped
 * through anyway is refused by the amount check (and flagged).
 */
export async function disablePaymentRequest(cfg: PayPlusConfig, pageRequestUid: string): Promise<boolean> {
  if (!UID_RE.test(pageRequestUid)) return false;
  try {
    const json = obj(await post(cfg, `/PaymentPages/Disable/${encodeURIComponent(pageRequestUid)}`, {}));
    // The documented reply is "{}"; an explicit results.status other than
    // "success" is a refusal.
    const status = obj(json.results).status;
    return status === undefined || status === 'success';
  } catch {
    return false;
  }
}

// ── Refunds ────────────────────────────────────────────────────────────────

export type PayPlusRefund =
  /** PayPlus refunded: its own id of the refund transaction. */
  | { kind: 'refunded'; refundUid: string; approvalNumber: string | null; amount: number }
  /** PayPlus answered and refused (the card company, the account, the amount). */
  | { kind: 'refused'; statusCode: string | null; message: string }
  /** No usable answer (network, timeout, a reply this code cannot read): the
   *  refund may or may not have happened — never retried blindly. */
  | { kind: 'unknown'; status: number; message: string };

/**
 * Transactions/RefundByTransactionUID (docs: required transaction_uid and
 * amount — "not more then the original"; more_info; initial_invoice). The
 * amount is in shekels, as charged. initial_invoice: false — the documents are
 * ours (Morning), never PayPlus's. Success = results.status "success" AND
 * data.transaction.status_code "000" (what PayPlus's own plugins test); the
 * refund's id is data.transaction.uid. PayPlus documents no idempotency for
 * this call: the caller guards against a second refund (one refund per order,
 * recorded before the call).
 */
export async function refundByTransactionUid(
  cfg: PayPlusConfig,
  r: { transactionUid: string; amount: number; moreInfo: string },
): Promise<PayPlusRefund> {
  const endpoint = '/Transactions/RefundByTransactionUID';
  let json: unknown;
  try {
    json = await post(cfg, endpoint, {
      transaction_uid: r.transactionUid,
      amount: r.amount,
      more_info: r.moreInfo.slice(0, 100),
      initial_invoice: false,
    });
  } catch (e) {
    if (e instanceof PayPlusApiError) {
      // A 4xx is PayPlus refusing the request — it did not refund. No reply /
      // a 5xx: unknown.
      return e.status >= 400 && e.status < 500
        ? { kind: 'refused', statusCode: null, message: e.message }
        : { kind: 'unknown', status: e.status, message: e.message };
    }
    throw e;
  }
  const j = obj(json);
  const results = obj(j.results);
  const t = obj(obj(j.data).transaction);
  const statusCode = statusCodeOf(t.status_code);
  const uid = str(t.uid) ?? str(t.transaction_uid);
  if (results.status === 'success' && statusCode === '000' && uid && uid.length >= 8 && uid.length <= 80) {
    const amount = typeof t.amount === 'number' ? t.amount : Number(t.amount);
    return { kind: 'refunded', refundUid: uid, approvalNumber: str(t.approval_number), amount: Number.isFinite(amount) ? amount : r.amount };
  }
  // "success" without a refund transaction this code can read (no status code,
  // or an approval with no usable uid): PayPlus may well have refunded — that
  // is UNKNOWN, never a refusal (a refusal would allow a second refund at once).
  if (results.status === 'success' && (statusCode === null || statusCode === '000')) {
    return { kind: 'unknown', status: 200, message: 'a success reply without a readable refund transaction' };
  }
  if (typeof results.status === 'string' || statusCode !== null) {
    const said = str(results.description) ?? str(t.status_description) ?? (statusCode ? `קוד ${statusCode}` : 'refused');
    return { kind: 'refused', statusCode, message: safeText(cfg, said) };
  }
  return { kind: 'unknown', status: 200, message: 'unreadable reply' };
}

// ── A transaction, as PayPlus reports it ───────────────────────────────────

export interface PayPlusTransaction {
  /** transaction.uid */
  uid: string;
  /** transaction.payment_request_uid — the payment session the charge went through. */
  pageRequestUid: string | null;
  /** The kind of transaction, lower-cased: 'charge' for a J4 charge, 'refund', …
   *  null when the payload does not say. */
  type: string | null;
  /** '000' = approved. */
  statusCode: string;
  amount: number;
  /** '' when the payload does not say. */
  currency: string;
  approvalNumber: string | null;
  /** The more_info we sent — the order number. */
  moreInfo: string | null;
  payments: number | null;
  /** The last four digits only. Nothing else of the card is read. */
  last4: string | null;
  /** PayPlus's text for a refused charge, when it sends one. */
  statusDescription: string | null;
  /** The company that issued the card ("MAX", "isracard", "visacal" — PayPlus's
   *  card_information.issuer_name; 02/12/2026). A name, nothing of the card. */
  issuer: string | null;
  /** transaction.secure3D.status — 3-D Secure took part; null when not said. */
  secure3d: boolean | null;
  /** PayPlus's time of the transaction, Israel local "YYYY-MM-DD HH:MM:SS". */
  date: string | null;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
/** A status code as PayPlus writes it: three digits ('000'), also when it
 *  arrives as the number 0 or as '0'. Anything else is kept as it came. */
const statusCodeOf = (v: unknown): string | null => {
  const raw = str(v);
  if (raw === null) return null;
  return /^\d{1,3}$/.test(raw) ? raw.padStart(3, '0') : raw.slice(0, 20);
};

/**
 * Reads ONE transaction out of a PayPlus payload — the callback's body or one
 * entry of the lookup's reply — by a whitelist of fields. The payload also
 * holds the card's expiry, its BIN and the holder's ID number: none of them is
 * read, so none of them can reach a table or a log. Null when the payload
 * holds no transaction this server can use (no id of a sane length, no status
 * code, no amount).
 */
export function readPayPlusTransaction(payload: unknown): PayPlusTransaction | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const p = payload as Record<string, unknown>;
  // Two shapes exist. The CALLBACK nests the transaction ({ transaction_type,
  // transaction: {...}, data: {...} }); the LOOKUP's reply (and the SDK's) is
  // flat ({ transaction_uid, type: "Charge", status_code, ... } — seen on the
  // sandbox, 25/11/2026).
  const nested = Boolean(p.transaction) && typeof p.transaction === 'object' && !Array.isArray(p.transaction);
  const t = nested ? obj(p.transaction) : p;
  const uid = str(t.uid) ?? str(t.transaction_uid);
  const statusCode = statusCodeOf(t.status_code);
  const amount = typeof t.amount === 'number' ? t.amount : typeof t.amount === 'string' && t.amount.trim() ? Number(t.amount) : NaN;
  if (!uid || uid.length < 8 || uid.length > 80 || !statusCode || !Number.isFinite(amount)) return null;
  const card = Object.keys(obj(obj(p.data).card_information)).length > 0 ? obj(obj(p.data).card_information) : obj(t.card_information);
  const four = str(card.four_digits) ?? str(t.four_digits);
  const payments = obj(t.payments).number_of_payments ?? t.number_of_payments;
  // The payment session. The lookup's reply names it (page_request_uid); the
  // hosted-fields callback seen on the sandbox (25/11/2026) does not name it
  // under `transaction` — every place it may sit is looked at, and a notice
  // without it is confirmed through the lookup (applyPayPlusCallback).
  const d = obj(p.data);
  const pageRequestUid = str(t.payment_request_uid) ?? str(t.page_request_uid) ?? str(t.payment_page_request_uid)
    ?? (nested ? str(p.payment_request_uid) ?? str(p.page_request_uid) ?? str(d.payment_request_uid) ?? str(d.page_request_uid) : null);
  // The KIND of transaction ("Charge"). Nested shape: transaction_type —
  // transaction.type there is something else (where it was made,
  // "internal_page") and is never read as the kind. Flat shape: `type`.
  const type = nested
    ? str(p.transaction_type) ?? str(t.transaction_type)
    : str(t.transaction_type) ?? str(t.type);
  const paymentsCount = typeof payments === 'number' ? payments : typeof payments === 'string' && payments.trim() ? Number(payments) : NaN;
  return {
    uid,
    pageRequestUid: pageRequestUid && pageRequestUid.length >= 8 && pageRequestUid.length <= 80 ? pageRequestUid : null,
    type: type ? type.toLowerCase().slice(0, 30) : null,
    statusCode,
    amount,
    currency: (str(t.currency) ?? str(t.currency_code) ?? '').toUpperCase().slice(0, 10),
    approvalNumber: str(t.approval_number) ?? str(t.approval_num),
    moreInfo: str(t.more_info),
    payments: Number.isFinite(paymentsCount) ? paymentsCount : null,
    last4: four && /^\d{4}$/.test(four) ? four : null,
    statusDescription: str(t.status_description),
    issuer: issuerName(card.issuer_name),
    secure3d: typeof obj(t.secure3D).status === 'boolean' ? (obj(t.secure3D).status as boolean) : null,
    date: localDateTime(t.date),
  };
}

/** "2026-12-01 18:01:23" — PayPlus's local time as it writes it, or null. */
function localDateTime(v: unknown): string | null {
  const s = str(v);
  return s && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? s : null;
}

/** An issuer's name as PayPlus spells it — letters, digits, space, dot, dash
 *  only, at most 40 characters (it is shown to staff). */
function issuerName(v: unknown): string | null {
  const s = str(v);
  return s && /^[\p{L}\p{N} .&'-]{1,40}$/u.test(s) ? s : null;
}

/** The NAMES of a payload's fields, three levels deep — for a log line that
 *  must show what PayPlus sent without showing any of it. Values are never
 *  read; a name that is not a plain identifier is replaced. */
export function payloadFieldNames(payload: unknown, depth = 3, max = 150): string[] {
  const out: string[] = [];
  const walk = (node: unknown, prefix: string, level: number) => {
    if (!node || typeof node !== 'object' || out.length >= max) return;
    if (Array.isArray(node)) {
      if (node.length > 0) walk(node[0], `${prefix}[]`, level);
      return;
    }
    for (const key of Object.keys(node as Record<string, unknown>)) {
      if (out.length >= max) return;
      const name = /^[A-Za-z0-9_]{1,40}$/.test(key) ? key : '<key>';
      const path = prefix ? `${prefix}.${name}` : name;
      out.push(path);
      if (level < depth) walk((node as Record<string, unknown>)[key], path, level + 1);
    }
  };
  walk(payload, '', 1);
  return out;
}

/** An approved regular charge: PayPlus says "Charge" and status 000. A payload
 *  that does not name its kind is NOT one (see applyPayPlusTransaction). */
export function isApprovedCharge(t: PayPlusTransaction): boolean {
  return t.statusCode === '000' && t.type === 'charge';
}

// ── The callback's signature ───────────────────────────────────────────────

function hmacB64(secret: string, message: Buffer | string): Buffer {
  return Buffer.from(createHmac('sha256', secret).update(message).digest('base64'));
}

function sameBytes(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * "Validate Requests Received from PayPlus": the request must carry
 * `user-agent: PayPlus` and a `hash` header equal to base64(HMAC-SHA256(secret
 * key, the JSON body)). The docs' sample signs `JSON.stringify(body)` of the
 * parsed body, so both are accepted: the BYTES exactly as they arrived, and
 * the body re-serialized — each is an HMAC under OUR secret key over what was
 * received, so neither can be forged without the key. Compared in constant
 * time. Returns the parsed body on success.
 */
export function verifyPayPlusCallback(
  secretKey: string,
  rawBody: Buffer,
  headers: { userAgent: string | null; hash: string | null },
): { ok: true; body: unknown } | { ok: false; reason: 'user_agent' | 'no_hash' | 'no_body' | 'bad_json' | 'bad_hash' } {
  if (headers.userAgent !== 'PayPlus') return { ok: false, reason: 'user_agent' };
  const hash = headers.hash?.trim();
  if (!hash) return { ok: false, reason: 'no_hash' };
  if (rawBody.byteLength === 0) return { ok: false, reason: 'no_body' };
  let body: unknown;
  try {
    body = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return { ok: false, reason: 'bad_json' };
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return { ok: false, reason: 'bad_json' };
  const got = Buffer.from(hash);
  if (sameBytes(got, hmacB64(secretKey, rawBody))) return { ok: true, body };
  // The re-serialized form. A body nested deeper than the serializer can walk
  // throws there — that is a refusal, never an exception out of this function.
  let canonical: string | null = null;
  try {
    canonical = JSON.stringify(body);
  } catch {
    canonical = null;
  }
  if (canonical !== null && sameBytes(got, hmacB64(secretKey, canonical))) return { ok: true, body };
  return { ok: false, reason: 'bad_hash' };
}

// ── The server-side lookup ─────────────────────────────────────────────────

export type PayPlusLookup =
  /** PayPlus answered: every transaction of the payment session (possibly none). */
  | { kind: 'transactions'; transactions: PayPlusTransaction[] }
  /** PayPlus refused or was not understood — this says NOTHING about a charge. */
  | { kind: 'unknown'; status: number; message: string };

/** PaymentPages/ipn, for a payment session without any transaction. */
const NO_TRANSACTION_YET = 'can-not-find-payment_request_uid';

/**
 * What PayPlus knows about a payment session (PaymentPages/ipn). The caller
 * picks the approved charge of the right amount. 'unknown' is never read as
 * "nothing was charged".
 */
export async function lookupPaymentRequest(cfg: PayPlusConfig, pageRequestUid: string): Promise<PayPlusLookup> {
  const endpoint = '/PaymentPages/ipn';
  let json: unknown;
  try {
    json = await post(cfg, endpoint, { payment_request_uid: pageRequestUid, related_transaction: true });
  } catch (e) {
    if (e instanceof PayPlusApiError) return { kind: 'unknown', status: e.status, message: e.message };
    throw e;
  }
  const j = obj(json);
  const results = obj(j.results);
  if (typeof results.status === 'string' && results.status !== 'success') {
    // PayPlus's answer for a payment session nothing was charged on — an open
    // page nobody paid yet, and an attempt its own field checks refused (seen
    // on the sandbox, 25/11/2026: HTTP 200, status "error", this description).
    // It IS an answer: no transaction exists on that session.
    if (str(results.description) === NO_TRANSACTION_YET) return { kind: 'transactions', transactions: [] };
    return { kind: 'unknown', status: 200, message: safeText(cfg, str(results.description) ?? results.status) };
  }
  const out: PayPlusTransaction[] = [];
  const seen = new Set<string>();
  const take = (node: unknown) => {
    const tx = readPayPlusTransaction(node);
    if (tx && !seen.has(tx.uid)) {
      seen.add(tx.uid);
      out.push(tx);
    }
  };
  take(j.data);
  take(j);
  const d = obj(j.data);
  for (const key of ['related_transactions', 'transactions']) {
    const list = d[key];
    if (Array.isArray(list)) for (const item of list.slice(0, 50)) take(item);
  }
  return { kind: 'transactions', transactions: out };
}

// ── Transactions/View (read only, 27/11/2026) ──────────────────────────────

/** One transaction as Transactions/View reports it — a whitelist of fields;
 *  nothing of the card is read. */
export interface PayPlusViewedTransaction {
  uid: string;
  /** Lower-cased: 'charge', 'refund', … */
  type: string | null;
  statusCode: string | null;
  amount: number;
  /** transaction_is_cancelled — the charge was CANCELLED (voided the same
   *  day, before the deposit) in full: no money moved. */
  cancelled: boolean;
  moreInfo: string | null;
}

export type PayPlusView =
  | { kind: 'transactions'; transactions: PayPlusViewedTransaction[] }
  /** PayPlus refused or was not understood — this says NOTHING about the charge. */
  | { kind: 'unknown'; status: number; message: string };

/** Transactions/View's answer when nothing matches. */
const VIEW_NO_TRANSACTIONS = 'no transactions';

/**
 * Transactions/View (docs.payplus.co.il R/post_transactions-view): the
 * transactions of a transaction uid, or of a more_info. READ ONLY — it moves
 * no money. Its reply (seen in production, 26/11/2026) is
 * { results: { status }, data: [ { transaction: { transaction_uid,
 * transaction_type, status_code, transaction_is_cancelled, amount, more_info,
 * … }, data: { … } } ] }.
 */
export async function viewTransactions(
  cfg: PayPlusConfig,
  by: { transactionUid: string } | { moreInfo: string },
): Promise<PayPlusView> {
  const endpoint = '/Transactions/View';
  let json: unknown;
  try {
    json = await post(cfg, endpoint, 'transactionUid' in by ? { transaction_uid: by.transactionUid } : { more_info: by.moreInfo });
  } catch (e) {
    if (e instanceof PayPlusApiError) return { kind: 'unknown', status: e.status, message: e.message };
    throw e;
  }
  const j = obj(json);
  const results = obj(j.results);
  if (results.status !== 'success') {
    // Nothing matched: HTTP 200, status "error", "no transactions" (seen in
    // production, 26/11/2026). It IS an answer — there are none.
    if (str(results.description) === VIEW_NO_TRANSACTIONS) return { kind: 'transactions', transactions: [] };
    return { kind: 'unknown', status: 200, message: safeText(cfg, str(results.description) ?? str(results.status) ?? 'unreadable reply') };
  }
  // No transaction found: an empty list, or no list at all.
  const list = Array.isArray(j.data) ? j.data.slice(0, 50) : [];
  const out: PayPlusViewedTransaction[] = [];
  for (const entry of list) {
    const t = obj(obj(entry).transaction);
    const uid = str(t.transaction_uid) ?? str(t.uid);
    const amount = typeof t.amount === 'number' ? t.amount : typeof t.amount === 'string' && t.amount.trim() ? Number(t.amount) : NaN;
    if (!uid || uid.length < 8 || uid.length > 80 || !Number.isFinite(amount)) continue;
    const type = str(t.transaction_type) ?? str(t.type);
    out.push({
      uid,
      type: type ? type.toLowerCase().slice(0, 30) : null,
      statusCode: statusCodeOf(t.status_code),
      amount,
      cancelled: t.transaction_is_cancelled === true || t.transaction_is_cancelled === 'true' || t.transaction_is_cancelled === 1,
      moreInfo: str(t.more_info),
    });
  }
  return { kind: 'transactions', transactions: out };
}
