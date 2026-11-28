import 'server-only';
import { withTransaction } from '@/lib/db';
import { writeAuditInTx } from '@/lib/db/audit';
import { applyChipHolderDetails } from '@/lib/db/chips';
import { assertLeasesFree } from '@/lib/db/chipReception';
import { israelToday } from '@/lib/chips/lease';
import type { ChipLeaseRef, IssueChipsInput } from '@/lib/types/chips';

// "הארכת שכירות" (28/11/2026, Ronen): a renter's lease was renewed — the new
// end date (and, optionally, the new lease file) lands on EVERY chip of the
// renter's holder block of the issue window (the apartment's renter chips),
// in one transaction: each chip gets its 'note'
// event (what changed, as every holder edit), and the audit log gets one
// 'lease_extended' row for the renter. The "סיום שכירות" cell then counts
// from the new date — its colour clears, and the bell rings again only from
// the new date's own 30 days. Nothing is switched on or off here: a chip the
// staff disabled stays disabled.

export class ChipLeaseExtendError extends Error {
  constructor(public readonly code: 'not_found' | 'not_tenant' | 'date_passed') {
    super(code);
    this.name = 'ChipLeaseExtendError';
  }
}

export async function extendChipLease(
  input: { contact_id: string; chip_ids: string[]; lease_end_date: string; lease?: ChipLeaseRef | null },
  actor: { id: string; name: string },
): Promise<{ updated: number; apartment_number: string; holder_name: string | null }> {
  if (input.lease_end_date < israelToday()) throw new ChipLeaseExtendError('date_passed');
  const ids = [...new Set(input.chip_ids)].sort();
  return withTransaction(async (client) => {
    const rows = (
      await client.query<{ id: string; contact_id: string; resident_role: string; holder_name: string | null; apartment_number: string; lease_end_date: string | null; lease_file_name: string | null }>(
        `select id, contact_id, resident_role, btrim(holder_name) as holder_name, apartment_number,
                to_char(lease_end_date, 'YYYY-MM-DD') as lease_end_date, lease_file_name
           from public.chips where id = any($1::uuid[]) order by id for update`,
        [ids],
      )
    ).rows;
    if (rows.length !== ids.length || rows.some((r) => r.contact_id !== input.contact_id)) throw new ChipLeaseExtendError('not_found');
    if (rows.some((r) => r.resident_role !== 'tenant')) throw new ChipLeaseExtendError('not_tenant');

    // A new lease file must be one the window uploaded, and not an order's.
    if (input.lease) {
      const probe: IssueChipsInput = { contact_id: input.contact_id, groups: [], updates: ids.map((id) => ({ id, lease: input.lease })) };
      await assertLeasesFree(client, probe);
    }

    let updated = 0;
    for (const id of ids) {
      const details = input.lease
        ? { lease_end_date: input.lease_end_date, lease: input.lease }
        : { lease_end_date: input.lease_end_date };
      if (await applyChipHolderDetails(client, id, details, actor)) updated += 1;
    }

    const first = rows[0]!;
    await writeAuditInTx(client, {
      actorUserId: actor.id,
      action: 'lease_extended',
      entityType: 'contact',
      entityId: input.contact_id,
      changes: {
        before: { lease_end_date: first.lease_end_date, lease_file_name: first.lease_file_name },
        after: { lease_end_date: input.lease_end_date, lease_file_name: input.lease?.name ?? first.lease_file_name },
      },
      metadata: { source: 'chips', apartment_number: first.apartment_number, holder_names: [...new Set(rows.map((r) => r.holder_name))], chip_ids: ids },
    });
    return { updated, apartment_number: first.apartment_number, holder_name: first.holder_name };
  });
}
