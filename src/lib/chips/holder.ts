// Single source of truth for DISPLAYING a chip's holder.
// Client-safe (pure, no server imports) — both the UI layer and API mappers go
// through here; nothing else may read holder_name for display.
//
// 28/11/2026 (Ronen): the holder of a chip is the person NAMED ON IT — in the
// order or in the issue window — for every role. The residents register is
// never changed by an order (only "עדכן בכרטיס הדייר" changes it); where the
// register names someone else for that role, the table says so quietly under
// the name ("במרשם: X"). Until then a registry role showed the register's
// name, so an order made as owner under another name read as the register's
// owner (apartment 1210, order 1039).

import type { ChipLeaseRef, ChipResidentRole, ChipWithHolder } from '@/lib/types/chips';

/** The email, the lease and its end date as a person's chips hold them
 *  (25/11/2026) — the first chip that has each. What the holder's block of the
 *  issue window is seeded with, and what the holder's own panel shows. */
export function chipHolderDetails(
  chips: Pick<ChipWithHolder, 'holder_email' | 'lease_file_key' | 'lease_file_name' | 'lease_end_date'>[],
): { email: string | null; lease: ChipLeaseRef | null; leaseEnd: string | null } {
  const leased = chips.find((c) => c.lease_file_key && c.lease_file_name);
  return {
    email: chips.find((c) => c.holder_email)?.holder_email ?? null,
    lease: leased ? { key: leased.lease_file_key as string, name: leased.lease_file_name as string, mime: null, size: null } : null,
    leaseEnd: (leased?.lease_end_date ?? chips.find((c) => c.lease_end_date)?.lease_end_date) ?? null,
  };
}

export interface ChipHolderView {
  /** The holder: the person named on the chip — in its order or in the issue
   *  window (28/11/2026, Ronen). The registry's name only when the chip holds
   *  no name of its own (a chip issued before names were kept on chips). */
  name: string;
  phone: string | null;
  role: ChipResidentRole;
  /** false for other/staff — the role has no registry row. */
  is_registry_linked: boolean;
  /** The registry's name for this role of the apartment, when it differs from
   *  the holder's — shown quietly as "במרשם: X" (no tag, no colour). Null
   *  when they agree, and for other/staff. */
  registry_name: string | null;
}

export function isSnapshotRole(role: ChipResidentRole): role is 'other' | 'staff' {
  return role === 'other' || role === 'staff';
}

/** Names compare without the spaces around and between words. */
const sameName = (a: string, b: string) => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();

export function resolveChipHolder(chip: ChipWithHolder): ChipHolderView {
  const snapshot = chip.holder_name?.trim() || null;
  if (isSnapshotRole(chip.resident_role)) {
    return {
      name: snapshot ?? '—',
      phone: chip.holder_phone,
      role: chip.resident_role,
      is_registry_linked: false,
      registry_name: null,
    };
  }
  // The residents register is a separate record: an order or the issue window
  // never changes it ("עדכן בכרטיס הדייר" does). The name on the chip wins.
  const live = chip.live_holder_name?.trim() || null;
  return {
    name: snapshot ?? live ?? '—',
    phone: chip.holder_phone?.trim() || chip.live_holder_phone?.trim() || null,
    role: chip.resident_role,
    is_registry_linked: true,
    registry_name: live !== null && snapshot !== null && !sameName(live, snapshot) ? live : null,
  };
}
