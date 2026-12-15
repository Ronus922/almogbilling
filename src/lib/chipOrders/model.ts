import type { ChipResidentRole, ChipStatus, ChipType } from '@/lib/types/chips';

// Chip orders (/chip-order, 12/11/2026) — the pure, client-safe half: types,
// statuses and their Hebrew labels, the price rule and the due date. The
// server and the public page import the SAME functions, so the price a
// resident sees is the price the server charges (the server recomputes it and
// never trusts a total from the browser).

export type ChipOrderRole = 'owner' | 'tenant' | 'operator';

/** paid = being assigned (13/11/2026: the approval step is gone — a paid
 *  order goes straight to assigning chips). 'approved' is LEGACY only: rows
 *  approved before 13/11 were mapped to paid (migration 20261113220605), and
 *  nothing writes it any more; the code still treats it as paid, so a rollback
 *  build that approves an order leaves nothing stranded. */
export type ChipOrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'approved'
  | 'ready'
  | 'collected'
  | 'rejected';

/** Open = paid (assigning) or ready: chips may still be issued and notes
 *  written. A web order leaves the Orders tab once it is rejected or handed
 *  over (the 13/11/2026 rule, Ronen again 27/11/2026 evening — a delivered
 *  order lives on in the "צ׳יפים" tab through its chips), unless something on
 *  it is not settled yet (listOpenChipOrderRows). */
const OPEN_CHIP_ORDER_STATUSES: readonly ChipOrderStatus[] = ['paid', 'approved', 'ready'];

export function isOpenChipOrder(status: ChipOrderStatus): boolean {
  return OPEN_CHIP_ORDER_STATUSES.includes(status);
}

/** owner phone = registry owner → matched; another owner on file → review;
 *  no owner on file → unassigned; tenant / operator → document_review. */
export type ChipOrderMatchStatus = 'matched' | 'review' | 'unassigned' | 'document_review';

/** not_required — a rejected TEST order: nothing was charged, Grow is never asked. */
/** 'partial' (26/11/2026): part of the charge was refunded in the PayPlus dashboard. */
export type ChipOrderRefundStatus = 'refunded' | 'manual_required' | 'not_required' | 'partial';

/** The three messages an orderer gets (the "approved" message went with the
 *  approval step, 13/11/2026; old rows of that kind stay in the history). */
/** 'refunded' (26/11/2026): the order was refunded through PayPlus ("זיכוי"). */
export type ChipOrderNotifyKind = 'paid' | 'ready' | 'rejected' | 'refunded';

export const CHIP_ORDER_ROLES: readonly ChipOrderRole[] = ['owner', 'tenant', 'operator'];

export const CHIP_ORDER_ROLE_LABEL: Record<ChipOrderRole, string> = {
  owner: 'בעלים',
  tenant: 'שוכר',
  operator: 'מפעיל',
};

/** Where an order was made (25/11/2026): the public page, or the reception —
 *  the staff issued the chips in the issue window and recorded a payment. */
export type ChipOrderSource = 'web' | 'reception';

/** The role an ORDER carries. A web order is placed by an owner, a renter or
 *  an operator; a reception order may also be placed for a guest (`other`) or
 *  for staff — the roles of the issue window. */
export type ChipOrderPersonRole = ChipResidentRole;

export const CHIP_ORDER_PERSON_ROLE_LABEL: Record<ChipOrderPersonRole, string> = {
  ...CHIP_ORDER_ROLE_LABEL,
  other: 'אורח',
  staff: 'צוות',
};

export const CHIP_ORDER_STATUS_LABEL: Record<ChipOrderStatus, string> = {
  pending_payment: 'ממתין לתשלום',
  paid: 'שולם, בהכנה',
  approved: 'שולם, בהכנה',
  ready: 'מוכן לאיסוף',
  collected: 'נאסף',
  rejected: 'נדחה',
};

export const CHIP_ORDER_MATCH_LABEL: Record<ChipOrderMatchStatus, string> = {
  matched: 'תואם',
  review: 'לבדיקה',
  unassigned: 'לשיוך',
  document_review: 'מסמך לבדיקה',
};

export const CHIP_ORDER_REFUND_LABEL: Record<ChipOrderRefundStatus, string> = {
  refunded: 'זוכה במלואו',
  manual_required: 'דורש זיכוי ידני',
  not_required: 'לא נדרש (בדיקה)',
  partial: 'זוכה חלקית',
};

/** The label of a test order — the badge in /chips and the prefix of every
 *  message it sends. */
export const CHIP_ORDER_TEST_LABEL = 'בדיקה';

/** A test order whose phone code was skipped ("דלג על אימות (מצב בדיקה)",
 *  13/11/2026) — the badge in /chips. */
export const CHIP_ORDER_PHONE_UNVERIFIED_LABEL = 'טלפון לא אומת';

/** Test mode: the header the order page sends its test-link token in (never
 *  a URL the server logs). Checked by every public chip-order API call. */
export const CHIP_ORDER_TEST_HEADER = 'x-chip-order-test';

/** The strip pinned to the top of /chip-order in test mode. */
export const CHIP_ORDER_TEST_BANNER = 'מצב בדיקה, אין חיוב';

/** Roles that must attach a lease / management agreement and its end date. */
export function needsLease(role: ChipOrderRole): boolean {
  return role === 'tenant' || role === 'operator';
}

// ── Settings (app_settings key 'chip_orders') ─────────────────────────────

export interface ChipOrderSettings {
  /** ₪ per chip — ONE flat price for every chip of an order (21/11/2026:
   *  no threshold, no higher price above it, no quantity limit). */
  unitPrice: number;
  /** Where and when chips are collected — goes into the "ready" message. */
  pickupText: string;
  /** Order terms shown above the consent checkbox (Grow's go-live review asks for one). */
  termsText: string;
  /** The page switch. Effective only when Grow is configured as well. */
  ordersOpen: boolean;
  /** "נתקעת בתשלום?" under the pay button of /chip-order (28/11/2026, Ronen):
   *  an Israeli mobile number (05X, 10 digits) the line opens in WhatsApp.
   *  Empty = the line is not shown. */
  helpWhatsapp: string;
  /** A temporary notice of the office (02/12/2026, Ronen — while MAX-issued
   *  cards are refused at the terminal): one free-text line at the top of the
   *  payment section of /chip-order and of the reception window's card
   *  payment. Shown only while `payNoticeOn` and the text is not empty;
   *  switched from /settings, no deploy. */
  payNotice: string;
  payNoticeOn: boolean;
}

/** The notice's first text (02/12/2026). */
export const DEFAULT_PAY_NOTICE =
  'שימו לב: בשל תקלה זמנית אצל חברת הסליקה, כרטיסי אשראי של מקס אינם מתקבלים כרגע. אפשר לשלם בכרטיס של ישראכרט או כאל, או במזומן בקבלה.';

/** The notice's longest text — one line of a payment section, not a page. */
export const PAY_NOTICE_MAX = 300;

export const DEFAULT_CHIP_ORDER_SETTINGS: ChipOrderSettings = {
  unitPrice: 50,
  pickupText: '',
  termsText: '',
  ordersOpen: false,
  helpWhatsapp: '0526628944',
  payNotice: DEFAULT_PAY_NOTICE,
  payNoticeOn: false,
};

/** The notice to show now, or null — switched off, or no text. */
export function activePayNotice(s: Pick<ChipOrderSettings, 'payNotice' | 'payNoticeOn'>): string | null {
  const text = s.payNotice.trim();
  return s.payNoticeOn && text ? text : null;
}

/** A stored help number as the settings keep it: an Israeli mobile, 05X + 8 digits. */
export const HELP_WHATSAPP_RE = /^05\d{8}$/;

/** The WhatsApp link of the help line (https://wa.me/972…), or null when the
 *  setting is empty or not an Israeli mobile — then the line is not shown. */
export function whatsappHelpUrl(local: string): string | null {
  const digits = local.replace(/[\s-]/g, '');
  return HELP_WHATSAPP_RE.test(digits) ? `https://wa.me/972${digits.slice(1)}` : null;
}

export const CHIP_ORDER_LIMITS = {
  /** Chips one apartment may order in one order (Ronen, 21/11/2026 noon),
   *  counted over ALL its rows; an order may hold several apartments, each up
   *  to this. Checked on the page (plus button + submit) and on the server.
   *  The DB CHECK of chip_order_items / chip_order_holders (≤ 50) stays as
   *  the storage ceiling. The issue window has no limit. */
  maxChipsPerApartment: 10,
  /** The orderer's note ("הערות" on the public page) — stored as the order's
   *  note (chip_orders.internal_note, the "הערה" of the issue window). */
  customerNoteMax: 500,
  /** Rows (people) in one order — several may share an apartment. A bound on
   *  the public request, not on the quantity. */
  maxRowsPerOrder: 20,
  leaseFileBytes: 10 * 1024 * 1024,
  /** The whole multipart submit (every lease + the JSON) — checked from
   *  Content-Length before the body is read. */
  maxRequestBytes: 41 * 1024 * 1024,
  /** All the leases of one order together. */
  maxLeaseBytesTotal: 40 * 1024 * 1024,
  maxPrice: 10_000,
} as const;

/** Shown next to the quantity (plus button / submit) and returned by the server. */
export const CHIP_ORDER_APT_LIMIT_MESSAGE =
  `ניתן להזמין עד ${CHIP_ORDER_LIMITS.maxChipsPerApartment} כרטיסים לדירה בהזמנה אחת. לכמות גדולה יותר יש לפנות להנהלת הבניין.`;

/** The lease may be a PDF or a photo. */
export const LEASE_FILE_EXTS = ['pdf', 'jpg', 'jpeg', 'png', 'webp'] as const;
export const LEASE_FILE_ACCEPT = LEASE_FILE_EXTS.map((e) => `.${e}`).join(',');

// ── Price ────────────────────────────────────────────────────────────────

export interface LinePrice {
  unitPrice: number;
  threshold: number;
  priceAbove: number;
  lineTotal: number;
}

/** One apartment line at the flat price: chips × unit price. Agorot-safe
 *  (integer arithmetic on cents). The snapshot columns of the old threshold
 *  rule stay filled so an order still reads alone: threshold = the line's own
 *  count and price_above = the unit price, i.e. every chip at one price. Orders
 *  made before 21/11/2026 keep the threshold snapshot they were sold with. */
export function priceLine(chipsCount: number, s: Pick<ChipOrderSettings, 'unitPrice'>): LinePrice {
  const n = Math.max(0, Math.floor(chipsCount));
  return {
    unitPrice: s.unitPrice,
    threshold: n,
    priceAbove: s.unitPrice,
    lineTotal: (n * Math.round(s.unitPrice * 100)) / 100,
  };
}

export function orderTotal(lines: { lineTotal: number }[]): number {
  return Math.round(lines.reduce((s, l) => s + Math.round(l.lineTotal * 100), 0)) / 100;
}

/** The order page's money format (20/11/2026 design): "240₪", "1,050₪",
 *  "52.5₪" — the number first, then the sign, rendered inside an LTR-isolated
 *  span. */
export function formatIlsAfter(n: number): string {
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}₪`;
}

/** ₪ with up to two decimals, no trailing zeros ("₪50", "₪52.5"). */
export function formatIls(n: number): string {
  const v = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `₪${v}`;
}

// ── Due date: 72 working hours, Sunday–Thursday (Asia/Jerusalem) ─────────

const DUE_WORKING_HOURS = 72;
const HOUR_MS = 3_600_000;

/** Weekday (0 = Sunday) and the ms since local midnight, in Israel time. */
function jerusalemParts(d: Date): { weekday: number; msIntoDay: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jerusalem',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  const msIntoDay =
    (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000 + d.getUTCMilliseconds();
  return { weekday, msIntoDay };
}

/**
 * paid_at + 72 hours that fall on Sunday–Thursday (Israel time). Friday and
 * Saturday do not count at all; every hour of a working day does (the rule is
 * "72 שעות עבודה, א' עד ה'", not office hours). Holidays are not modelled.
 * A payment on a Friday starts counting on Sunday 00:00. (Until 13/11/2026 the
 * clock started at the approval; there is no approval any more.)
 */
export function chipOrderDueAt(paidAt: Date): Date {
  let cursor = paidAt.getTime();
  let remaining = DUE_WORKING_HOURS * HOUR_MS;
  // At most a few weeks of iterations — each loop either consumes a working
  // day's remainder or skips one weekend day.
  for (let guard = 0; guard < 60 && remaining > 0; guard++) {
    const { weekday, msIntoDay } = jerusalemParts(new Date(cursor));
    const leftToday = 24 * HOUR_MS - msIntoDay;
    if (weekday === 5 || weekday === 6) {
      cursor += leftToday; // skip to the next local midnight
      continue;
    }
    const take = Math.min(remaining, leftToday);
    cursor += take;
    remaining -= take;
  }
  return new Date(cursor);
}

/** Overdue = still being assigned (not ready yet) after its due date. */
export function isChipOrderOverdue(
  o: { status: ChipOrderStatus; due_at: string | null },
  now: Date = new Date(),
): boolean {
  return (o.status === 'paid' || o.status === 'approved') && o.due_at !== null && new Date(o.due_at).getTime() < now.getTime();
}

// ── The stage of ONE apartment of an order (the Orders tab row, the order
//    section in the issue window) ──────────────────────────────────────────

/** awaiting "ממתין לשיוך" · partial "שויכו X מתוך Y" · assigned "שויך" ·
 *  ready "מוכן לאיסוף" · collected "נאסף" · rejected "נדחה" · cancelled "בוטל"
 *  (the last four are the order's own status). X counts ACTIVE chips only. A
 *  collected RECEPTION order stays in the Orders tab (25/11/2026); a collected
 *  web order leaves it (27/11/2026 evening). `cancelled` is a RECEPTION order that was
 *  cancelled (25/11/2026): stored with the status `rejected`, shown "בוטל",
 *  and it stays in the tab; `rejected` is a web order that was rejected. */
export type ChipOrderStage = 'awaiting' | 'partial' | 'assigned' | 'ready' | 'collected' | 'rejected' | 'cancelled';

export function chipOrderStage(
  status: ChipOrderStatus,
  linked: number,
  ordered: number,
  source: ChipOrderSource = 'web',
): ChipOrderStage {
  if (status === 'rejected') return source === 'reception' ? 'cancelled' : 'rejected';
  if (status === 'collected') return 'collected';
  if (status === 'ready') return 'ready';
  if (linked <= 0) return 'awaiting';
  return linked >= ordered ? 'assigned' : 'partial';
}

/** A reception order that was cancelled ("בטל הזמנת קבלה") — the label of its
 *  status everywhere it shows. */
export const CHIP_ORDER_CANCELLED_LABEL = 'בוטל';

export function chipOrderStageLabel(stage: ChipOrderStage, linked: number, ordered: number): string {
  switch (stage) {
    case 'awaiting': return 'ממתין לשיוך';
    case 'partial': return `שויכו ${linked} מתוך ${ordered}`;
    case 'assigned': return 'שויך';
    case 'ready': return 'מוכן לאיסוף';
    case 'collected': return 'נאסף';
    case 'rejected': return 'נדחה';
    case 'cancelled': return CHIP_ORDER_CANCELLED_LABEL;
  }
}

// ── Shapes the staff screen reads ──────────────────────────────────────────

/** One failed card attempt, as the office reads it (02/12/2026). */
export interface ChipCardAttempt {
  at: string;
  /** 'payplus' — PayPlus reported it (the card company refused); 'server' —
   *  our server could not open a payment window. */
  source: 'payplus' | 'server';
  reason: string;
}

/** /chips → "הזמנות", above the table (02/12/2026, Ronen): a web order that
 *  still waits for payment after a failed card attempt — so the office can
 *  call the resident. `attempts` — every one kept (oldest first); an order
 *  whose refusals came before the attempts were kept shows `last_reason`. */
export interface ChipFailedPaymentRow {
  order_id: string;
  order_number: number;
  created_at: string;
  /** When the hourly purge deletes it if it is still unpaid. */
  purge_at: string;
  full_name: string;
  phone_e164: string | null;
  apartments: string | null;
  total: number;
  last_reason: string | null;
  attempts: ChipCardAttempt[];
}

/** One row of /chips → "הזמנות": ONE APARTMENT of an open order (13/11/2026;
 *  until then a row was a whole order) — or of a reception order, which stays
 *  in the tab once collected (25/11/2026); a delivered web order only while
 *  it is not settled, or when the search names its number (27/11/2026). */
export interface ChipOrderRow {
  item_id: string;
  order_id: string;
  order_number: number;
  contact_id: string;
  apartment_number: string;
  full_name: string;
  /** Null only on a reception order whose orderer left no phone. */
  phone_e164: string | null;
  role: ChipOrderPersonRole;
  /** 'reception' — tagged "קבלה"; paid at the reception, collected at once. */
  source: ChipOrderSource;
  status: ChipOrderStatus;
  /** Chips this apartment ordered. */
  chips_count: number;
  /** ACTIVE chips issued for this apartment line (chips.order_item_id). */
  chips_linked: number;
  /** What this apartment line cost (the stored price snapshot). */
  line_total: number;
  /** The people of this apartment line — the names of its holder lines, in the
   *  order of the window's blocks; a line with no holder line of the order
   *  itself (an order made before 20/11/2026) starts with whoever ordered. */
  people: string[];
  /** What names each of `people` when the order is marked collected (same
   *  order, same length): the holder line id, or 'orderer'. */
  people_keys: string[];
  /** A reception order made for EXTRA chips of a web order (chips added in
   *  that order's window beyond what was paid online): the web order's number. */
  extra_of_order_number: number | null;
  /** The three notes of the order (27/11/2026, notes.ts) — the row's note
   *  icons and the exports. Optional: a tab left open across a deploy. */
  orderer_note?: string | null;
  guard_note?: string | null;
  delivery_note?: string | null;
  delivery_note_by_name?: string | null;
  delivery_note_at?: string | null;
  /** The card numbers of the line's ACTIVE physical chips (the "נאסף" confirmation). */
  chip_numbers?: string[];
  paid_at: string | null;
  due_at: string | null;
  created_at: string;
  has_failed_notification: boolean;
  /** A test-mode order — shown with a "בדיקה" badge, never counted. */
  is_test: boolean;
  /** False = the phone code was skipped in test mode — "טלפון לא אומת".
   *  NULL = the order form had no code step (every order from 26/11/2026). */
  phone_verified: boolean | null;
  /** How a reception order was paid: 'cash' | 'bank_transfer' | 'card' |
   *  'cash_transfer' (before 26/11/2026). NULL on a web order. */
  payment_method?: string | null;
  /** 'paid' when the processor confirmed a card charge. */
  card_status?: string | null;
  card_env?: 'sandbox' | 'production' | null;
  refund_status?: ChipOrderRefundStatus | null;
  refunded_amount?: number | null;
  /** A refund waiting for PayPlus's answer (never sent again, 27/11/2026). */
  refund_in_flight?: boolean;
  /** The order's Morning document (its first payment document), or null when
   *  none is queued (a test order, a no-charge save, an order before 26/11/2026). */
  invoice_doc?: { status: 'pending' | 'issuing' | 'issued' | 'failed'; number: string | null; url: string | null } | null;
  /** "ביטול וזיכוי" stopped at this step (27/11/2026), with its words. Null
   *  when it never ran, or finished. */
  cancel_failed_step?: 'refund' | 'credit' | 'cancel' | null;
  cancel_error?: string | null;
  /** PayPlus showed the charge cancelled / refunded after a callback, and the
   *  order records no such refund (27/11/2026): "בוטל ב-PayPlus — נדרש ביטול
   *  וזיכוי". Null once "ביטול וזיכוי" finished. */
  payplus_reversal_kind?: 'cancelled' | 'refunded' | 'partial' | null;
  /** "ביטול וזיכוי" finished — nothing is left to run. */
  cancel_completed?: boolean;
  /** "סגירה ידנית" (27/11/2026): the step a super admin closed by hand —
   *  tagged "נסגרה ידנית" for good. Null = it was not. */
  closed_by_hand_step?: CloseByHandStep | null;
  /** Paid by card while its agreement boxes were not recorded (28/11/2026):
   *  tagged "שולם בלי אישור התנאים". */
  consent_missing?: boolean;
  /** An order placed in the office (15/12/2026): paid in cash or in Bllink,
   *  its chips issued later, in its window — exactly its quantity. Optional:
   *  a tab left open across a deploy. */
  staff_order?: boolean;
}

/** One "פרטי הזמנה" section of the issue window: an OPEN order of the same
 *  person (same phone) for this apartment — its line for the apartment, plus
 *  what the order-wide buttons need ("מוכן לאיסוף" acts on the whole order). */
export interface ChipOrderSection {
  order_id: string;
  order_number: number;
  item_id: string;
  full_name: string;
  phone_e164: string;
  email: string;
  address: string;
  role: ChipOrderRole;
  status: ChipOrderStatus;
  /** What the order was paid in total (every apartment of it). */
  total: number;
  chips_count: number;
  /** ACTIVE chips linked to this line. */
  chips_linked: number;
  lease_file_key: string | null;
  lease_file_name: string | null;
  lease_end_date: string | null;
  paid_at: string | null;
  due_at: string | null;
  created_at: string;
  is_test: boolean;
  /** NULL = the order form had no code step (26/11/2026) — no tag. */
  phone_verified: boolean | null;
  /** The order's OTHER apartments (an order may cover several). */
  other_apartments: string[];
  /** Every line of the order has all its chips (active) — "מוכן לאיסוף". */
  order_all_linked: boolean;
}

/** What the issue window loads for an Orders-tab row. */
export interface ChipOrderSheetContext {
  contact_id: string;
  apartment_number: string;
  /** The clicked row's orderer — the holder block is matched / prefilled from it. */
  holder: { full_name: string; phone_e164: string; role: ChipOrderRole };
  sections: ChipOrderSection[];
}

// ── The issue window of an order (20/11/2026 design) ───────────────────────

/** A chip as the order window shows it. */
export interface ChipOrderWindowChip {
  id: string;
  chip_number: string;
  chip_type: ChipType;
  status: ChipStatus;
  contact_id: string;
  order_item_id: string | null;
  order_holder_id: string | null;
  resident_role: ChipResidentRole;
  holder_name: string | null;
  holder_phone: string | null;
}

/** One apartment line of the order (price snapshot, as stored). */
export interface ChipOrderWindowItem {
  id: string;
  contact_id: string;
  apartment_number: string;
  chips_count: number;
  unit_price: number;
  threshold: number;
  price_above: number;
  line_total: number;
  lease_file_key: string | null;
  lease_file_name: string | null;
  lease_end_date: string | null;
  /** ACTIVE chips linked to the line. */
  chips_linked: number;
}

/** One block of the window = one person.
 *   'order'  — a row of the public page (chip_order_holders, part of the paid quantity);
 *   'reception' — a person of a reception order (part of what was paid; the
 *              phone is optional there);
 *   'staff'  — a holder the staff added (chip_order_holders, chips_count 0, never priced);
 *   'legacy' — an order made before 20/11/2026 has no holder lines: one block per
 *              apartment, built from the order's own name and phone (stored as a
 *              holder line the first time the block is saved). */
export interface ChipOrderWindowHolder {
  id: string | null;
  item_id: string;
  source: 'order' | 'reception' | 'staff' | 'legacy';
  role: ChipResidentRole;
  full_name: string;
  phone: string | null;
  email: string | null;
  chips_count: number;
  lease_file_key: string | null;
  lease_file_name: string | null;
  lease_end_date: string | null;
  /** Chips issued for THIS person of this order. */
  chips: ChipOrderWindowChip[];
  /** Extra chips added for this person beyond what the order paid for, and
   *  paid at the reception (25/11/2026): they belong to a reception order of
   *  their own. Shown in the block, never part of the order's count. */
  extras: ChipOrderWindowChip[];
  /** The same person's earlier chips in this apartment (matched by phone) —
   *  shown in the block; not part of the order's count. */
  existing: ChipOrderWindowChip[];
}

export interface ChipOrderWindowOrder {
  id: string;
  order_number: number;
  status: ChipOrderStatus;
  role: ChipOrderPersonRole;
  source: ChipOrderSource;
  is_test: boolean;
  /** NULL = the order form had no code step (26/11/2026) — no tag; only false is "טלפון לא אומת". */
  phone_verified: boolean | null;
  full_name: string;
  /** Phone, email and address are null only where a reception order has none. */
  phone_e164: string | null;
  email: string | null;
  address: string | null;
  total: number;
  paid_at: string | null;
  due_at: string | null;
  created_at: string;
  internal_note: string | null;
  /** The three notes (27/11/2026, notes.ts): the orderer's (the public form),
   *  the guard note (who and when), the delivery note (who and when). */
  orderer_note: string | null;
  guard_note: string | null;
  guard_note_by_name: string | null;
  guard_note_at: string | null;
  delivery_note: string | null;
  delivery_note_by_name: string | null;
  delivery_note_at: string | null;
  /** A reception order: how it was paid ('cash_transfer'), who recorded the
   *  payment and when. All null on a web order. */
  payment_method: string | null;
  payment_recorded_by_name: string | null;
  payment_recorded_at: string | null;
  /** The hand-over (25/11/2026): when the order was marked collected, the
   *  person who showed an ID (optional when the management marks it), who
   *  marked it and where — the guard's pickup screen or the management's own
   *  screens. All null on an order collected before then, and on a reception
   *  order. */
  collected_at: string | null;
  collected_by_name: string | null;
  handed_over_by_name: string | null;
  handed_over_via: 'pickup' | 'management' | null;
  /** A rejected web order / a cancelled reception order: when, and why. */
  rejected_at: string | null;
  reject_reason: string | null;
  /** Who cancelled a reception order. Null on a web order. */
  cancelled_by_name: string | null;
  /** A reception order made for extra chips of a web order: that order's number. */
  extra_of_order_number: number | null;
  /** The card payment of a web order (PayPlus hosted fields, 25/11/2026): what
   *  the processor confirmed. All null on an order that was not paid by card.
   *  `card_env` 'sandbox' = a test card on a test order — no money moved. */
  card_status: 'started' | 'paid' | 'failed' | null;
  card_env: 'sandbox' | 'production' | null;
  card_paid_amount: number | null;
  card_paid_at: string | null;
  card_approval_number: string | null;
  card_last4: string | null;
  /** The refund (26/11/2026): its state, PayPlus's words when it failed, how
   *  much went back, when, by whom, from where, and why. */
  refund_status: ChipOrderRefundStatus | null;
  refund_note: string | null;
  refunded_amount: number | null;
  refunded_at: string | null;
  refunded_by_name: string | null;
  refund_via: 'admin' | 'reject' | 'reception_cancel' | 'payplus' | null;
  refund_reason: string | null;
  /** A refund was sent to PayPlus and its answer is not recorded yet — it
   *  is never sent again (27/11/2026); "ביטול וזיכוי" asks PayPlus. */
  refund_in_flight: boolean;
  /** The order's Morning documents, oldest first (26/11/2026). */
  documents: ChipOrderDocumentView[];
  /** "ביטול וזיכוי" (27/11/2026) stopped at this step, with its words. */
  cancel_failed_step: 'refund' | 'credit' | 'cancel' | null;
  cancel_error: string | null;
  /** PayPlus showed the charge cancelled / refunded after a callback (see
   *  ChipOrderRow.payplus_reversal_kind), and when it was first seen. */
  payplus_reversal_kind: 'cancelled' | 'refunded' | 'partial' | null;
  payplus_reversal_at: string | null;
  /** "ביטול וזיכוי" finished. */
  cancel_completed: boolean;
  /** "ביטול וזיכוי" was started on it (it may have stopped at a step). */
  cancel_requested: boolean;
  /** "סגירה ידנית" (27/11/2026): a super admin closed the stuck run by hand —
   *  when, who, why, and at which step. Null = it was not. */
  closed_by_hand_at: string | null;
  closed_by_hand_by_name: string | null;
  closed_by_hand_reason: string | null;
  closed_by_hand_step: CloseByHandStep | null;
  /** Placed in the office (15/12/2026): while it is `paid`, the window
   *  completes it — exactly its quantity, and "נאסף" / "מוכן לאיסוף". */
  staff_order: boolean;
}

/** The step of "ביטול וזיכוי" a super admin closed by hand (27/11/2026). */
export type CloseByHandStep = 'refund' | 'credit';

/**
 * Whether "סגירה ידנית" may close the order's run of "ביטול וזיכוי", and at
 * which step (27/11/2026) — the one rule of the window and the server. Only a
 * run that is stuck for good: Morning refused a document of the order (stopped
 * at 'credit' with a document 'failed' — not Morning merely not connected, nor
 * a document still waiting its turn), or the refund step needs a person —
 * PayPlus did not answer a
 * refund call and does not show it, refused it, or shows more than one charge
 * (stopped at 'refund' with refund_status 'manual_required' and no refund
 * recorded). Null = not now.
 */
export function closeByHandStep(o: {
  cancel_requested: boolean; cancel_completed: boolean; cancel_failed_step: 'refund' | 'credit' | 'cancel' | null;
  refund_status: string | null; refunded_at: string | Date | null;
  /** A Morning document of the order is 'failed' (Morning refused it, or
   *  every attempt ran out). */
  document_failed: boolean;
}): CloseByHandStep | null {
  if (!o.cancel_requested || o.cancel_completed) return null;
  if (o.cancel_failed_step === 'credit') return o.document_failed ? 'credit' : null;
  if (o.cancel_failed_step === 'refund' && !o.refunded_at && o.refund_status === 'manual_required') return 'refund';
  return null;
}

/** One Morning document row of an order, as the window shows it. */
export interface ChipOrderDocumentView {
  kind: 'invoice' | 'credit';
  status: 'pending' | 'issuing' | 'issued' | 'failed';
  amount: number;
  number: string | null;
  url: string | null;
  last_error: string | null;
  /** Every Morning document of the row (a credit: 330 and the receipt). */
  numbers?: string[];
  /** Whether Morning was asked to email it (27/11/2026): `sent` (to
   *  `email_to`), `no_email` (the order has none), null = not recorded. */
  email_status?: 'sent' | 'no_email' | null;
  email_to?: string | null;
}

/** A reception order made for extra chips of the order the window shows. */
export interface ChipOrderExtraOrder {
  order_number: number;
  chips_count: number;
  total: number;
  /** `rejected` = it was cancelled. */
  status: ChipOrderStatus;
}

/** What the issue window loads for an Orders-tab row (20/11/2026). */
export interface ChipOrderWindow {
  /** Morning has a key (26/11/2026): a queued document is being issued; without
   *  one it waits ("חשבונית ממתינה לחיבור מורנינג"). */
  documents_connected: boolean;
  order: ChipOrderWindowOrder;
  items: ChipOrderWindowItem[];
  holders: ChipOrderWindowHolder[];
  /** The line whose row was clicked — a holder the staff adds goes there. */
  clicked_item_id: string;
  /** Every line has all its chips (active) — "מוכן לאיסוף" may go. */
  order_all_linked: boolean;
  /** Reception orders made for extra chips of this order, oldest first. */
  extra_orders: ChipOrderExtraOrder[];
}
