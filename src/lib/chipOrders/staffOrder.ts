// Chip orders placed in the office, and the pickup choice at the end of an
// issuance (15/12/2026, Ronen — sections B and C) — the pure, client-safe half.
//
// SECTION B — "הזמנת משרד". A staff member records an order a resident has
// ALREADY paid, outside the system: in cash, or in Bllink (the building's
// external payment service). Choosing the method IS the confirmation — the
// system sends nothing, asks nobody and checks nothing with Bllink. The form
// has no chip-number field. The order is a reception order that waits in
// `paid` for its chips, exactly as a paid web order does: the same Orders tab,
// the same counter, the same window. A manager completes it there, and that
// save must hold EXACTLY the quantity that was ordered.
//
// SECTION C — the pickup choice. An issuance that ends a paid order (the
// completion of an office order, and a paid save of "הנפק צ׳יפ") ends with a
// choice the staff must make, with no default: "נאסף" — handed over now, the
// order is collected (what every reception save did until now) — or "מוכן
// לאיסוף" — the existing `ready` state of a web order: the Orders tab and its
// counter, the guard's pickup screen, the "נאסף" action and the "ready"
// message to whoever ordered.

/** How an office order was paid — the two markings of the form. */
export type StaffOrderPaymentMethod = 'cash' | 'bllink';

export const STAFF_ORDER_PAYMENT_METHODS: readonly StaffOrderPaymentMethod[] = ['cash', 'bllink'];

/** The two options of the form, as the staff member reads them. */
export const STAFF_ORDER_PAYMENT_LABEL: Record<StaffOrderPaymentMethod, string> = {
  cash: 'שולם במזומן',
  bllink: 'שולם בבלינק',
};

/** Under each option: what choosing it confirms. */
export const STAFF_ORDER_PAYMENT_SUB: Record<StaffOrderPaymentMethod, string> = {
  cash: 'הסכום התקבל במלואו במזומן',
  bllink: 'הדייר שילם בבלינק — סימון בלבד, ללא בדיקה מול בלינק',
};

/** Who may be named on an office order — a resident of the apartment. */
export type StaffOrderRole = 'owner' | 'tenant' | 'operator';

export const STAFF_ORDER_ROLES: readonly StaffOrderRole[] = ['owner', 'tenant', 'operator'];

/** The quantity of one office order: one chip at least, and no more than one
 *  apartment line of an order holds (the CHECK of chip_order_items). */
export const STAFF_ORDER_MAX_CHIPS = 50;

/** The choice at the end of an issuance. */
export type ChipPickupChoice = 'collected' | 'ready';

export const CHIP_PICKUP_CHOICES: readonly ChipPickupChoice[] = ['collected', 'ready'];

export const CHIP_PICKUP_LABEL: Record<ChipPickupChoice, string> = {
  collected: 'נאסף',
  ready: 'מוכן לאיסוף',
};

export const CHIP_PICKUP_SUB: Record<ChipPickupChoice, string> = {
  collected: 'הצ׳יפים נמסרו עכשיו',
  ready: 'הצ׳יפים ממתינים לאיסוף — ההזמנה עוברת למסך השומר',
};

/** Why a save that ends a paid order cannot go yet. */
export const CHIP_PICKUP_REQUIRED = 'יש לבחור „נאסף” או „מוכן לאיסוף” כדי לסיים את ההנפקה';

/** An office order that still waits for its chips — what the window and the
 *  server complete with EXACTLY the ordered quantity and a pickup choice. */
export function staffOrderAwaitingIssue(o: { staff_order?: boolean | null; status: string }): boolean {
  return o.staff_order === true && o.status === 'paid';
}

/** Why the chip numbers of an office order's completion do not fit the
 *  quantity that was ordered; null = they do. */
export function staffOrderCountReason(entered: number, ordered: number): string | null {
  if (entered === ordered) return null;
  if (entered < ordered) {
    const left = ordered - entered;
    return left === 1
      ? `הוזמנו ${ordered} צ׳יפים — חסר מספר צ׳יפ אחד`
      : `הוזמנו ${ordered} צ׳יפים — חסרים ${left} מספרי צ׳יפ`;
  }
  return `הוזמנו ${ordered} צ׳יפים בלבד — הוזנו ${entered} מספרים. יש להזין בדיוק את הכמות שהוזמנה`;
}

/**
 * May "ביטול וזיכוי" (admins) cancel this RECEPTION order? Collected (paid and
 * handed over); ready (paid, issued, waiting for pickup — 15/12/2026); paid by
 * card with its chips never saved (26/11/2026); or an office order still
 * waiting for its chips (15/12/2026). One rule for the Orders tab, the start
 * of "ביטול וזיכוי" and the cancellation itself.
 */
export function receptionOrderCancellable(o: {
  status: string; payment_method: string | null; card_status: string | null; staff_order?: boolean | null;
}): boolean {
  if (o.status === 'collected' || o.status === 'ready') return true;
  if (o.status !== 'paid') return false;
  return (o.payment_method === 'card' && o.card_status === 'paid') || o.staff_order === true;
}
