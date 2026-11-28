import { describe, expect, it } from 'vitest';
import type { ChipWithHolder } from '@/lib/types/chips';
import { resolveChipHolder } from '@/lib/chips/holder';
import { chipLeaseState, daysUntil, israelToday, leaseNeedsFollowUp, leaseStateText } from '@/lib/chips/lease';

// 28/11/2026 (Ronen) — whose name is on a chip, and a renter's lease end.

function chip(over: Partial<ChipWithHolder>): ChipWithHolder {
  return {
    id: 'c1', chip_number: '100', chip_type: 'physical', contact_id: 'k1', apartment_number: '1210', status: 'active',
    resident_role: 'owner', holder_name: 'בדיקה אחרונה', holder_phone: '+972525460546', issued_at: '2026-11-28T17:30:00Z',
    issued_by: 'u1', issued_by_name: 'רונן', deactivated_at: null, deactivated_by: null, deactivated_by_name: null,
    deactivation_reason: null, controller_synced: false, controller_synced_at: null, app_platform: null,
    app_invite_status: null, app_expires_at: null, issuance_fee: null, fee_charged: false, limit_override_reason: null,
    notes: null, holder_email: null, lease_file_key: null, lease_file_name: null, lease_end_date: null,
    order_item_id: null, reception_record_id: null,
    created_at: '2026-11-28T17:30:00Z', updated_at: '2026-11-28T17:30:00Z',
    live_holder_name: 'רונן משולם', live_holder_phone: '0525460546', holder_chip_count: 3,
    ...over,
  };
}

describe('the holder of a chip is the person named on it', () => {
  it('apartment 1210: the order was made as owner under another name — that name, with the registry beside it', () => {
    const h = resolveChipHolder(chip({}));
    expect(h.name).toBe('בדיקה אחרונה');
    expect(h.registry_name).toBe('רונן משולם');
    expect(h.phone).toBe('+972525460546');
  });

  it('the same name (spaces aside) — no registry line', () => {
    expect(resolveChipHolder(chip({ holder_name: ' רונן  משולם ' })).registry_name).toBeNull();
  });

  it('a chip with no name of its own falls back to the registry, with no line', () => {
    const h = resolveChipHolder(chip({ holder_name: null }));
    expect(h.name).toBe('רונן משולם');
    expect(h.registry_name).toBeNull();
  });

  it('a guest has no registry row — never a registry line', () => {
    const h = resolveChipHolder(chip({ resident_role: 'other', holder_name: 'אורח מזדמן', live_holder_name: null }));
    expect(h).toMatchObject({ name: 'אורח מזדמן', is_registry_linked: false, registry_name: null });
  });
});

describe('a renter\'s lease end on the chips tab', () => {
  const today = '2026-11-28';
  const tenant = (lease_end_date: string | null, status: 'active' | 'inactive' = 'active') =>
    chip({ resident_role: 'tenant', lease_end_date, status });

  it('owners and guests: nothing', () => {
    expect(chipLeaseState(chip({ lease_end_date: '2026-12-01' }), today)).toEqual({ kind: 'none' });
    expect(chipLeaseState(chip({ resident_role: 'other' }), today)).toEqual({ kind: 'none' });
  });

  it('more than 30 days — the date, plain', () => {
    const st = chipLeaseState(tenant('2026-12-29'), today);
    expect(st).toEqual({ kind: 'plain', date: '2026-12-29' });
    expect(leaseStateText(st)).toBe('29.12.2026');
    expect(leaseNeedsFollowUp(st)).toBe(false);
  });

  it('from 30 days before — amber, "עוד N ימים"; the end day itself is still amber', () => {
    expect(leaseStateText(chipLeaseState(tenant('2026-12-28'), today))).toBe('עוד 30 ימים');
    expect(leaseStateText(chipLeaseState(tenant('2026-11-29'), today))).toBe('עוד יום אחד');
    const onTheDay = chipLeaseState(tenant('2026-11-28'), today);
    expect(onTheDay).toEqual({ kind: 'soon', date: '2026-11-28', days: 0 });
    expect(leaseStateText(onTheDay)).toBe('מסתיים היום');
    expect(leaseNeedsFollowUp(onTheDay)).toBe(true);
  });

  it('from the day after the end — red, "הסתיים"', () => {
    const st = chipLeaseState(tenant('2026-11-27'), today);
    expect(st).toEqual({ kind: 'ended', date: '2026-11-27' });
    expect(leaseStateText(st)).toBe('הסתיים');
    expect(leaseNeedsFollowUp(st)).toBe(true);
  });

  it('a renter with no date — amber, "חסר תאריך"', () => {
    const st = chipLeaseState(tenant(null), today);
    expect(st).toEqual({ kind: 'missing' });
    expect(leaseStateText(st)).toBe('חסר תאריך');
    expect(leaseNeedsFollowUp(st)).toBe(true);
  });

  it('a disabled chip is not followed up — its date shows plain', () => {
    expect(chipLeaseState(tenant('2026-11-01', 'inactive'), today)).toEqual({ kind: 'plain', date: '2026-11-01' });
    expect(chipLeaseState(tenant(null, 'inactive'), today)).toEqual({ kind: 'none' });
  });

  it('days are counted on Israel\'s calendar, across a month and a year', () => {
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
    expect(daysUntil('2026-03-01', '2026-02-28')).toBe(1);
    // 23:30 UTC on 28/11 is already 29/11 in Israel.
    expect(israelToday(new Date('2026-11-28T23:30:00Z'))).toBe('2026-11-29');
  });
});
