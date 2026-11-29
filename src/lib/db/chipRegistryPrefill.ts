import 'server-only';
import { query, queryOne } from '@/lib/db';
import { toPortalE164 } from '@/lib/portal/phone';
import {
  leaseEndForRenter, parseRegistryAddress, primaryPersonId,
  type RegistryPerson, type RegistryPrefill, type RegistryRole, type RenterLeaseLine,
} from '@/lib/chips/registryPrefill';

// What the residents register knows about the people of ONE apartment — for
// the issue window "הנפקת צ׳יפ" (29/11/2026, Ronen: choosing "בעלים" / "שוכר"
// fills the holder's fields instead of the staff typing them again). READ
// ONLY: nothing here writes, and the window never writes the register either
// (that stays with "עדכן בכרטיס הדייר" of an order's window).
//
// The sources, and nothing else:
//   · the apartment's own row (contacts): the first owner / renter with their
//     email, the operator (the register keeps no email for an operator), and
//     the row's one address line;
//   · contact_people: the additional owners / renters, in the card's order;
//   · a renter's lease end date: the register has no such field. The system
//     holds one only on a chip (the block of a renter who already has chips
//     shows it from the chips, as before) and on the renter's line of a chip
//     order — so it is taken from the newest PAID, non-test order of this
//     apartment whose renter line names the same person (same phone or same
//     name). An unpaid order proves nothing: anyone can fill the public form.

const clean = (v: string | null | undefined): string | null => (v && v.trim() !== '' ? v.trim() : null);

function person(id: string, role: RegistryRole, name: string | null, phone: string | null, email: string | null): RegistryPerson | null {
  const n = clean(name);
  // A person the window can offer has a name: the choice among several people
  // is a choice of names, and a role with no name is not offered at all.
  if (n === null) return null;
  return { id, role, name: n, phone: clean(phone), email: clean(email)?.toLowerCase() ?? null, lease_end_date: null };
}

export async function getRegistryPrefill(contactId: string): Promise<RegistryPrefill | null> {
  const row = await queryOne<{
    id: string;
    owner_name: string | null;
    owner_phone: string | null;
    owner_email: string | null;
    tenant_name: string | null;
    tenant_phone: string | null;
    tenant_email: string | null;
    operator_name: string | null;
    operator_phone: string | null;
    address: string | null;
  }>(
    `select id, owner_name, owner_phone, owner_email, tenant_name, tenant_phone, tenant_email,
            operator_name, operator_phone, address
       from public.contacts
      where id = $1`,
    [contactId],
  );
  if (!row) return null;

  const [extras, leases] = await Promise.all([
    query<{ id: string; role: string; name: string | null; phone: string | null; email: string | null }>(
      `select id, role, name, phone, email
         from public.contact_people
        where contact_id = $1
        order by sort_order, id`,
      [contactId],
    ),
    query<{ full_name: string | null; phone: string | null; lease_end_date: string }>(
      `select h.full_name, h.phone,
              to_char(coalesce(h.lease_end_date, i.lease_end_date), 'YYYY-MM-DD') as lease_end_date
         from public.chip_order_holders h
         join public.chip_order_items i on i.id = h.item_id
         join public.chip_orders o on o.id = h.order_id
        where i.contact_id = $1
          and h.role = 'tenant'
          and not o.is_test
          and o.status in ('paid', 'approved', 'ready', 'collected')
          and coalesce(h.lease_end_date, i.lease_end_date) is not null
        order by h.created_at desc, h.id`,
      [contactId],
    ),
  ]);

  const lines: RenterLeaseLine[] = leases.rows.map((l) => ({
    name: clean(l.full_name),
    phoneKey: toPortalE164(l.phone),
    lease_end_date: l.lease_end_date,
  }));
  const withLease = (p: RegistryPerson | null): RegistryPerson | null =>
    p && p.role === 'tenant'
      ? { ...p, lease_end_date: leaseEndForRenter({ name: p.name, phoneKey: toPortalE164(p.phone) }, lines) }
      : p;

  const extraOf = (role: 'owner' | 'tenant') =>
    extras.rows.filter((e) => e.role === role).map((e) => withLease(person(e.id, role, e.name, e.phone, e.email)));

  const people = [
    person(primaryPersonId('owner'), 'owner', row.owner_name, row.owner_phone, row.owner_email),
    ...extraOf('owner'),
    withLease(person(primaryPersonId('tenant'), 'tenant', row.tenant_name, row.tenant_phone, row.tenant_email)),
    ...extraOf('tenant'),
    person(primaryPersonId('operator'), 'operator', row.operator_name, row.operator_phone, null),
  ].filter((p): p is RegistryPerson => p !== null);

  return { contact_id: row.id, address: parseRegistryAddress(row.address), people };
}
