import { NextResponse, after } from 'next/server';
import { requireAnyPermission, type Actor } from '@/lib/auth/actor';
import { authErrorResponse } from '@/lib/auth/apiGuard';
import { CHIP_ORDER_CREATE_PERMISSIONS, CHIP_ORDER_LIST_PERMISSIONS } from '@/lib/permissions/check';
import { parseJsonBody } from '@/lib/http/body';
import { staffChipOrderSchema } from '@/lib/validation/requests';
import { countUnfinishedTestOrders, listChipOrderRowsByNumber, listOpenChipOrderRows } from '@/lib/db/chipOrders';
import { createStaffChipOrder, StaffOrderError } from '@/lib/db/chipStaffOrder';
import { getChipOrderSettings } from '@/lib/db/appSettings';
import { processDueDocuments } from '@/lib/chipOrders/documents';
import { formatIlsAfter } from '@/lib/chipOrders/model';
import { morningConfig } from '@/lib/morning/client';
import { listFailedPaymentOrders } from '@/lib/db/chipOrderCard';
import { UNPAID_ORDER_TTL_HOURS } from '@/lib/chipOrders/cleanup';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/chip-orders (chips_orders_manage:view — or, from 15/12/2026, the
// clerk's narrower chips_orders_create:view: the list only) — the Orders tab: one row
// per APARTMENT of every open order (paid — being assigned — or ready), newest
// first; a row leaves once its order is collected or rejected (13/11/2026;
// the exceptions are listOpenChipOrderRows'). pending_payment never appears.
// `?number=N` (27/11/2026) — the rows of order N whatever its stage (the
// tab's search by number reaches a delivered order); nothing else is loaded,
// and an order that waits for payment is never returned. Test orders carry is_test;
// `unfinishedTestOrders` counts the test orders never finished
// (pending_payment), which only "מחק את כל הזמנות הבדיקה" removes.
// `failedPayments` (02/12/2026): web orders that still wait for payment after
// a failed card attempt — the office calls the resident (the list above the
// table; they are never rows of it).
// Loading the list also gives the Morning document queue a turn (after the
// answer; it claims only what is due — 26/11/2026).
export async function GET(req: Request) {
  try {
    await requireAnyPermission(CHIP_ORDER_LIST_PERMISSIONS);
  } catch (err) {
    const r = authErrorResponse(err);
    if (r) return r;
    throw err;
  }
  const number = new URL(req.url).searchParams.get('number');
  if (number !== null) {
    // Digits only, an int4 the sequence can hold.
    if (!/^\d{1,9}$/.test(number)) return NextResponse.json({ error: 'invalid_number' }, { status: 400 });
    return NextResponse.json({ items: await listChipOrderRowsByNumber(Number(number)) }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const [items, unfinishedTestOrders, failedPayments] = await Promise.all([
    listOpenChipOrderRows(), countUnfinishedTestOrders(), listFailedPaymentOrders(UNPAID_ORDER_TTL_HOURS),
  ]);
  after(() => processDueDocuments().then(() => undefined));
  // `documentsConnected`: Morning has a key — a queued document is being
  // issued; without one it waits ("חשבונית ממתינה לחיבור מורנינג").
  return NextResponse.json({ items, unfinishedTestOrders, failedPayments, documentsConnected: morningConfig() !== null });
}

// POST /api/chip-orders — "הזמנה חדשה", an order placed in the office
// (15/12/2026, section B): chips_orders_manage:edit (P1, unchanged) or the
// clerk's chips_orders_create:edit (P2). The resident, the quantity and the
// payment marking — "שולם במזומן" / "שולם בבלינק", one of the two, required.
// No chip number (B4). The order is born paid, waiting for a manager to issue
// its chips in its window (B5, B7); the payment is recorded under the person
// who placed it, with its audit, in one transaction (createStaffChipOrder).
// The price is read here from /settings, right before — never the request's;
// the amount the form showed is only compared with it. Nobody is messaged
// (B6). A cash order's Morning document gets a turn after the answer.
export async function POST(req: Request) {
  let actor: Actor;
  try {
    actor = await requireAnyPermission(CHIP_ORDER_CREATE_PERMISSIONS);
  } catch (err) {
    const r = authErrorResponse(err);
    if (r) return r;
    throw err;
  }
  const body = await parseJsonBody(req, staffChipOrderSchema);
  if (!body.ok) return body.response;
  try {
    const { unitPrice } = await getChipOrderSettings();
    const order = await createStaffChipOrder(
      {
        contactId: body.data.contact_id,
        role: body.data.role,
        fullName: body.data.full_name,
        phone: body.data.phone,
        quantity: body.data.quantity,
        method: body.data.payment_method,
        amount: body.data.amount,
      },
      unitPrice,
      { id: actor.id, name: actor.full_name ?? actor.username },
    );
    if (order.method === 'cash') after(() => processDueDocuments().then(() => undefined));
    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch (err) {
    if (err instanceof StaffOrderError) {
      switch (err.code) {
        case 'contact_not_found':
          return NextResponse.json({ error: 'הדירה לא נמצאה במרשם', code: err.code }, { status: 404 });
        case 'amount_mismatch':
          return NextResponse.json(
            {
              error: `הסכום לתשלום הוא ${formatIlsAfter(err.expectedAmount ?? 0)} — המחיר לצ׳יפ השתנה. בדקו את הסכום ושמרו שוב.`,
              code: err.code,
              expected_amount: err.expectedAmount,
            },
            { status: 409 },
          );
        case 'nothing_to_charge':
          return NextResponse.json({ error: 'המחיר לצ׳יפ בהגדרות הוא 0 — אין סכום לרשום', code: err.code }, { status: 400 });
        case 'bad_quantity':
          return NextResponse.json({ error: 'כמות לא תקינה — בין 1 ל-50 צ׳יפים', code: err.code }, { status: 400 });
        case 'name_too_short':
          return NextResponse.json({ error: 'נדרש שם מלא (לפחות שתי אותיות)', code: err.code }, { status: 400 });
        case 'name_too_long':
          return NextResponse.json({ error: 'השם ארוך מדי', code: err.code }, { status: 400 });
      }
    }
    logger.error('[POST /api/chip-orders]', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
