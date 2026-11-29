import { NextResponse } from 'next/server';
import { requirePermission, type Actor } from '@/lib/auth/actor';
import { authErrorResponse } from '@/lib/auth/apiGuard';
import { parseJsonBody } from '@/lib/http/body';
import { chipLeaseExtendSchema } from '@/lib/validation/requests';
import { ChipLeaseExtendError, extendChipLease } from '@/lib/db/chipLease';
import { ReceptionError } from '@/lib/db/chipReception';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/chips/leases/extend (chips:edit — the permission of the issue
// window) — "הארכת שכירות" of a renter's holder block (28/11/2026, Ronen): the
// new end date, and optionally a new lease file, on every chip of that renter
// in the apartment; one chip event per chip and one audit row
// (src/lib/db/chipLease.ts). Nothing is switched on or off.
const MESSAGE: Record<ChipLeaseExtendError['code'], string> = {
  not_found: 'הצ׳יפים לא נמצאו בדירה הזו — טענו את החלון מחדש',
  not_tenant: 'הארכת שכירות היא לצ׳יפים של שוכר בלבד',
  date_passed: 'תאריך הסיום כבר עבר',
};

export async function POST(req: Request) {
  let actor: Actor;
  try {
    actor = await requirePermission('chips', 'edit');
  } catch (err) {
    const r = authErrorResponse(err);
    if (r) return r;
    throw err;
  }

  const body = await parseJsonBody(req, chipLeaseExtendSchema);
  if (!body.ok) return body.response;

  try {
    const result = await extendChipLease(body.data, { id: actor.id, name: actor.full_name ?? actor.username });
    return NextResponse.json({ ok: true, ...result, lease_end_date: body.data.lease_end_date });
  } catch (err) {
    if (err instanceof ChipLeaseExtendError) {
      return NextResponse.json({ error: MESSAGE[err.code], code: err.code }, { status: 400 });
    }
    if (err instanceof ReceptionError && (err.code === 'lease_in_use' || err.code === 'lease_missing')) {
      return NextResponse.json(
        { error: err.code === 'lease_in_use' ? 'קובץ החוזה שייך להזמנה אחרת — יש לצרף את החוזה מחדש' : 'קובץ החוזה לא נמצא — יש לצרף את החוזה מחדש', code: err.code },
        { status: 400 },
      );
    }
    logger.error('[POST /api/chips/leases/extend]', err);
    return NextResponse.json({ error: 'הארכת השכירות נכשלה' }, { status: 500 });
  }
}
