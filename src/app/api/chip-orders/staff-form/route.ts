import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAnyPermission } from '@/lib/auth/actor';
import { authErrorResponse } from '@/lib/auth/apiGuard';
import { CHIP_ORDER_CREATE_PERMISSIONS } from '@/lib/permissions/check';
import { getChipOrderSettings } from '@/lib/db/appSettings';
import { getStaffOrderPeople, listStaffOrderApartments } from '@/lib/db/chipStaffOrder';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const querySchema = z.object({ contact_id: z.uuid({ error: 'invalid_contact_id' }) });

// GET /api/chip-orders/staff-form — what the form "הזמנה חדשה" (15/12/2026,
// section B) needs, for whoever may place such an order (the same two
// permissions as POST /api/chip-orders):
//   · no query — the register's apartments (id + number) and the price per
//     chip of /settings, so the form shows the sum it will confirm;
//   · ?contact_id= — the residents the register knows for that apartment:
//     role, name and phone only (no email, no lease).
// Read only.
export async function GET(req: NextRequest) {
  try {
    await requireAnyPermission(CHIP_ORDER_CREATE_PERMISSIONS);
  } catch (err) {
    const r = authErrorResponse(err);
    if (r) return r;
    throw err;
  }
  const raw = req.nextUrl.searchParams.get('contact_id');
  if (raw !== null) {
    const parsed = querySchema.safeParse({ contact_id: raw.trim() });
    if (!parsed.success) return NextResponse.json({ error: 'invalid_contact_id' }, { status: 400 });
    const people = await getStaffOrderPeople(parsed.data.contact_id);
    if (!people) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    return NextResponse.json({ people }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const [apartments, settings] = await Promise.all([listStaffOrderApartments(), getChipOrderSettings()]);
  return NextResponse.json({ apartments, unit_price: settings.unitPrice }, { headers: { 'Cache-Control': 'no-store' } });
}
