import 'server-only';
import { randomBytes } from 'node:crypto';
import { query, withTransaction } from '@/lib/db';
import { toPortalE164 } from '@/lib/portal/phone';
import { writeAuditInTx } from '@/lib/db/audit';
import { enqueueDocumentInTx } from '@/lib/db/chipOrderDocuments';
import { getRegistryPrefill } from '@/lib/db/chipRegistryPrefill';
import { israelDate } from '@/lib/morning/documents';
import { chipOrderDueAt, priceLine } from '@/lib/chipOrders/model';
import { sameAmount } from '@/lib/chipOrders/reception';
import {
  STAFF_ORDER_MAX_CHIPS, type StaffOrderPaymentMethod, type StaffOrderRole,
} from '@/lib/chipOrders/staffOrder';

// Chip orders placed in the office (15/12/2026, Ronen — section B) — the DB
// side. A staff member records an order that a resident ALREADY paid, in cash
// or in Bllink; the chips are issued later, by a manager, in the order's own
// window (saveChipOrderWindow — the existing flow of a paid web order).
//
// What the order is, in ONE transaction:
//   · a chip order of source 'reception' (who recorded the payment, when and
//     how are required there; no email, address or mobile is) marked
//     `staff_order`, born `paid` — the state a paid web order waits in for its
//     chips ("שולם, בהכנה" / "ממתין לשיוך"), with the due date a paid web
//     order gets (72 working hours);
//   · one apartment line of exactly the ordered quantity, priced from
//     /settings (the caller reads the price right before — never the request);
//   · one holder line — the resident the order is for — so the window opens on
//     that person's block, ready for the chip numbers;
//   · the payment recorded the way every reception payment is: the method,
//     who and when on the order; the trail (`created` + `payment_recorded`)
//     written in the same transaction; and, for cash, its Morning document
//     queued with it (as a cash save of "הנפק צ׳יפ" queues one). Bllink is a
//     marking only — no Morning document is queued for it (an open decision of
//     the owner: Bllink issues its own receipt; see PROJECT_CONTEXT.md).
// Nobody is messaged (section B6): the order shows in the Orders tab, with
// the tab's counter.

export type StaffOrderErrorCode =
  /** The apartment is not in the register. */
  | 'contact_not_found'
  /** The resident's name — two letters at least … */
  | 'name_too_short'
  /** … and no more than the order tables hold. */
  | 'name_too_long'
  /** The quantity is not 1..STAFF_ORDER_MAX_CHIPS. */
  | 'bad_quantity'
  /** The amount the form showed is not chips × the price of /settings now. */
  | 'amount_mismatch'
  /** The price per chip is 0: there is nothing to record. */
  | 'nothing_to_charge';

export class StaffOrderError extends Error {
  constructor(readonly code: StaffOrderErrorCode, readonly expectedAmount: number | null = null) {
    super(code);
    this.name = 'StaffOrderError';
  }
}

export interface StaffOrderInput {
  contactId: string;
  role: StaffOrderRole;
  fullName: string;
  /** Optional — validated by the caller (validatePhone); stored as E.164 for an
   *  Israeli mobile, else as typed. */
  phone: string | null;
  quantity: number;
  method: StaffOrderPaymentMethod;
  /** The sum the form showed — compared with the server's own. */
  amount: number;
}

export interface CreatedStaffOrder {
  id: string;
  order_number: number;
  item_id: string;
  total: number;
  chips: number;
  method: StaffOrderPaymentMethod;
}

const ORDER_NAME_MAX = 120;

/** A phone as the order tables keep it (the rule of chipReception.ts). */
function storedPhone(p: string | null | undefined): string | null {
  const raw = p?.trim();
  if (!raw) return null;
  const phone = toPortalE164(raw) ?? raw;
  return phone.length >= 5 && phone.length <= 32 ? phone : null;
}

/** "הזמנה חדשה" (section B). `unitPrice` is the price per chip of /settings,
 *  read by the caller right before. */
export async function createStaffChipOrder(
  input: StaffOrderInput,
  unitPrice: number,
  actor: { id: string; name: string },
): Promise<CreatedStaffOrder> {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > STAFF_ORDER_MAX_CHIPS) {
    throw new StaffOrderError('bad_quantity');
  }
  const name = input.fullName.trim().replace(/\s+/g, ' ');
  if (name.length < 2) throw new StaffOrderError('name_too_short');
  if (name.length > ORDER_NAME_MAX) throw new StaffOrderError('name_too_long');
  const price = priceLine(input.quantity, { unitPrice });
  if (price.lineTotal <= 0) throw new StaffOrderError('nothing_to_charge');
  if (!sameAmount(input.amount, price.lineTotal)) throw new StaffOrderError('amount_mismatch', price.lineTotal);

  return withTransaction(async (client) => {
    const contact = (
      await client.query<{ id: string; apartment_number: string }>(
        `select id, apartment_number from public.contacts where id = $1 and unit_type = 'apartment' for update`,
        [input.contactId],
      )
    ).rows[0];
    if (!contact) throw new StaffOrderError('contact_not_found');
    const phone = storedPhone(input.phone);
    const now = new Date();

    const created = (
      await client.query<{ id: string; order_number: number }>(
        `insert into public.chip_orders
           (source, staff_order, status, full_name, phone_e164, role, total, tracking_token, paid_at, due_at,
            payment_method, payment_recorded_by, payment_recorded_by_name, payment_recorded_at)
         values ('reception', true, 'paid', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $6)
         returning id, order_number`,
        [
          name, phone, input.role, price.lineTotal, randomBytes(32).toString('base64url'),
          now.toISOString(), chipOrderDueAt(now).toISOString(), input.method, actor.id, actor.name.slice(0, 120),
        ],
      )
    ).rows[0]!;
    const item = (
      await client.query<{ id: string }>(
        `insert into public.chip_order_items
           (order_id, contact_id, apartment_number, chips_count, unit_price, threshold, price_above, line_total, match_status)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         returning id`,
        [
          created.id, contact.id, contact.apartment_number, input.quantity,
          price.unitPrice, price.threshold, price.priceAbove, price.lineTotal,
          // As at the reception: an owner is the register's owner; a renter or
          // an operator stands on a document.
          input.role === 'owner' ? 'matched' : 'document_review',
        ],
      )
    ).rows[0]!;
    await client.query(
      `insert into public.chip_order_holders
         (order_id, item_id, position, source, role, full_name, phone, chips_count)
       values ($1, $2, 0, 'reception', $3, $4, $5, $6)`,
      [created.id, item.id, input.role, name, phone, input.quantity],
    );
    if (input.method === 'cash') {
      // The Morning document of the payment, queued with it — as a cash save
      // of "הנפק צ׳יפ" queues one (26/11/2026).
      await enqueueDocumentInTx(client, {
        orderId: created.id,
        kind: 'invoice',
        paymentKey: `reception:${created.id}`,
        amount: price.lineTotal,
        method: 'cash',
        details: { date: israelDate(), recorded_by: actor.name },
      });
    }
    // The trail, in this same transaction — a recorded payment and its trail
    // are one fact. No person's name in it: the order holds those.
    const metadata = {
      source: 'staff_order', contact_id: contact.id, apartment_number: contact.apartment_number,
      chips: input.quantity, unit_price: unitPrice, order_number: created.order_number,
    };
    await writeAuditInTx(client, { actorUserId: actor.id, action: 'created', entityType: 'chip_order', entityId: created.id, metadata });
    await writeAuditInTx(client, {
      actorUserId: actor.id,
      action: 'payment_recorded',
      entityType: 'chip_order',
      entityId: created.id,
      metadata: { ...metadata, method: input.method, amount: price.lineTotal },
    });
    return {
      id: created.id, order_number: created.order_number, item_id: item.id,
      total: price.lineTotal, chips: input.quantity, method: input.method,
    };
  });
}

/** The apartments an office order may be placed for — the register's
 *  apartments, in natural numeric order. */
export async function listStaffOrderApartments(): Promise<{ contact_id: string; apartment_number: string }[]> {
  const r = await query<{ contact_id: string; apartment_number: string }>(
    `select id as contact_id, apartment_number from public.contacts
      where unit_type = 'apartment'
      order by nullif(regexp_replace(apartment_number, '\\D', '', 'g'), '')::numeric asc nulls last,
               apartment_number asc`,
  );
  return r.rows;
}

/** The register's residents of one apartment, as the form offers them: role,
 *  name and phone only (no email, no lease). Null when there is no such
 *  apartment. */
export async function getStaffOrderPeople(
  contactId: string,
): Promise<{ role: StaffOrderRole; name: string | null; phone: string | null }[] | null> {
  const prefill = await getRegistryPrefill(contactId);
  if (!prefill) return null;
  return prefill.people.map((p) => ({ role: p.role, name: p.name, phone: p.phone }));
}
