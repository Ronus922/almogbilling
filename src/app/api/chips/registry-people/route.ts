import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requirePermission } from '@/lib/auth/actor';
import { authErrorResponse } from '@/lib/auth/apiGuard';
import { getRegistryPrefill } from '@/lib/db/chipRegistryPrefill';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const querySchema = z.object({ contact_id: z.uuid({ error: 'invalid_contact_id' }) });

// GET /api/chips/registry-people?contact_id= (chips:edit — the permission of
// the issue window itself, as GET /api/chips/reception) — what the residents
// register knows about the people of one apartment, so that "הנפקת צ׳יפ" can
// fill a holder's fields when the staff choose "בעלים" / "שוכר" (29/11/2026):
// every owner and renter with a name (the apartment's own row first, then the
// additional people), the operator, each one's phone and email, a renter's
// lease end date when a paid chip order of the apartment holds one, and the
// row's address. Read only. The residents cards of the window
// (GET /api/contacts/[id]/residents, chips:view) stay as they are — they carry
// no email; this route does, hence the stronger permission.
export async function GET(req: NextRequest) {
  try {
    await requirePermission('chips', 'edit');
  } catch (err) {
    const r = authErrorResponse(err);
    if (r) return r;
    throw err;
  }
  const parsed = querySchema.safeParse({ contact_id: req.nextUrl.searchParams.get('contact_id')?.trim() ?? '' });
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_contact_id' }, { status: 400 });
  }
  const prefill = await getRegistryPrefill(parsed.data.contact_id);
  if (!prefill) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  return NextResponse.json(prefill, { headers: { 'Cache-Control': 'no-store' } });
}
