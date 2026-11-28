// Access-chip domain types (migration 072). contacts (071) is the apartment
// registry / single source of truth — chips.contact_id points at it, and
// apartment_number / holder_* are snapshots taken at issuance, never runtime
// joins. Closed rules: no DELETE; the only way back is inactive -> active
// (reactivate); chip_number may be CORRECTED (typo fix) but never reused
// while another active chip holds it.

export type ChipType = 'physical' | 'app';

export type ChipStatus = 'active' | 'inactive';

export type ChipResidentRole = 'owner' | 'tenant' | 'operator' | 'staff' | 'other';

export type ChipDeactivationReason =
  | 'lost'
  | 'stolen'
  | 'damaged'
  | 'returned'
  | 'moved_out'
  | 'unknown';

export type ChipEventType =
  | 'issued'
  | 'deactivated'
  | 'reactivated'
  | 'reassigned'
  | 'note'
  | 'controller_synced';

// List filter tabs: all · active · inactive · app (chip_type='app').
// "lease" (28/11/2026): "שכירות מסתיימת" — active renter chips whose lease ends within
// 30 days, has ended, or has no end date (src/lib/chips/lease.ts).
export type ChipTab = 'all' | 'active' | 'inactive' | 'app' | 'lease';

export type AppPlatform = 'ios' | 'android' | 'unknown';

export type AppInviteStatus = 'pending' | 'active' | 'expired';

export interface Chip {
  id: string;
  chip_number: string;
  chip_type: ChipType;
  contact_id: string;
  /** Display snapshot taken at issuance/reassignment — never joined at runtime. */
  apartment_number: string;
  status: ChipStatus;
  /** NOT NULL since 074 — a chip is always issued on a specific person's name. */
  resident_role: ChipResidentRole;
  /** Issuance snapshot ("on whose name it was issued") — the DISPLAY name is
   *  resolved via resolveChipHolder(), never read directly by the UI. */
  holder_name: string | null;
  holder_phone: string | null;
  issued_at: string;
  issued_by: string | null;
  issued_by_name: string | null;
  deactivated_at: string | null;
  deactivated_by: string | null;
  deactivated_by_name: string | null;
  deactivation_reason: ChipDeactivationReason | null;
  controller_synced: boolean;
  controller_synced_at: string | null;
  app_platform: AppPlatform | null;
  app_invite_status: AppInviteStatus | null;
  app_expires_at: string | null;
  issuance_fee: number | null;
  fee_charged: boolean;
  limit_override_reason: string | null;
  notes: string | null;
  /** The holder's email as typed in the issue window (25/11/2026) — a snapshot,
   *  like holder_name / holder_phone. */
  holder_email: string | null;
  /** A renter's lease attached in the issue window: its object key in the
   *  private bucket chip-order-leases (opened only through /api/files), its
   *  readable name and its end date (YYYY-MM-DD). The same lease sits on every
   *  chip of that person. */
  lease_file_key: string | null;
  lease_file_name: string | null;
  lease_end_date: string | null;
  /** The chip-order line this chip was issued for — a web order, or a
   *  reception order ("הנפק צ׳יפ" with a recorded payment). */
  order_item_id: string | null;
  /** The no-charge reception record this chip was issued under. */
  reception_record_id: string | null;
  created_at: string;
  updated_at: string;
}

/** A lease already uploaded to Storage (POST /api/chips/leases) — what a save
 *  of the issue window stores on the holder's chips. */
export interface ChipLeaseRef {
  key: string;
  name: string;
  mime: string | null;
  size: number | null;
}

/** One row of a chip's append-only audit trail (chip_events). */
export interface ChipEvent {
  id: string;
  chip_id: string;
  event_type: ChipEventType;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  reason: string | null;
  actor_id: string | null;
  actor_name: string | null;
  created_at: string;
}

export interface ChipsKpis {
  active: number;
  app_active: number;
  lost_30d: number;
  apartments_without_active: number;
  /** Total apartments in the registry (unit_type='apartment') — the KPI's denominator. */
  apartments_total: number;
  /** Registry apartments linked to a debtor row (active billing record). */
  apartments_with_debtor: number;
  /** The count on "שכירות מסתיימת" (28/11/2026): active renter chips whose
   *  lease ends within 30 days, has ended, or has no end date. */
  lease_followup: number;
}

export interface ChipListFilters {
  tab?: ChipTab;
  status?: ChipStatus;
  chip_type?: ChipType;
  contact_id?: string;
  q?: string;
}

/** Which field a search result matched on (priority order). */
export type ChipMatchType = 'chip_number' | 'apartment' | 'holder_name';

/** Read-time holder resolution (074) — every chip read LEFT JOINs contacts and
 *  carries the LIVE registry name/phone for its resident_role. The UI never
 *  reads holder_name directly; it goes through resolveChipHolder() over these. */
export interface ChipWithHolder extends Chip {
  /** contacts.{role}_name at read time; null for snapshot roles (other/staff). */
  live_holder_name: string | null;
  live_holder_phone: string | null;
  /** How many chips this same person holds — (contact_id, resident_role), and
   *  for snapshot roles also the same holder_name. */
  holder_chip_count: number;
  /** Decision 3.6 (27/11/2026): why this DISABLED chip may not be switched on
   *  again — its order was cancelled or closed by hand. Null = it may. */
  reactivation_lock?: string | null;
  /** Set only when the list query ran with a search term. */
  match_type?: ChipMatchType | null;
  /** The order the chip was issued for (chips.order_item_id) — the chips tab
   *  shows its number (a link to the order's window) and its notes (Ronen,
   *  27/11/2026: a delivered order lives on through its chips). Only in the
   *  list, and only for a viewer who may see chip orders
   *  (chips_orders_manage:view); absent / null otherwise. */
  order_ref?: ChipOrderRef | null;
}

/** What the chips tab needs of a chip's order: where its window opens (the
 *  order line, the apartment, the orderer — as an Orders-tab row opens it)
 *  and its three notes. */
export interface ChipOrderRef {
  item_id: string;
  order_number: number;
  source: 'web' | 'reception';
  contact_id: string;
  apartment_number: string;
  full_name: string;
  phone_e164: string | null;
  orderer_note: string | null;
  guard_note: string | null;
  delivery_note: string | null;
  delivery_note_by_name: string | null;
  delivery_note_at: string | null;
}

/** One holder group inside a multi-person issue request: one person (role +
 *  snapshot name/phone) receiving 1-5 NEW chip numbers of one chip_type.
 *  The UI splits a mixed-type holder block into one group per type — the
 *  soft-limit is still counted over the SUM of all groups together. */
export interface IssueChipGroup {
  /** Required (074): owner/tenant/operator snapshot from the registry;
   *  other/staff require holder_name in the payload. */
  resident_role: ChipResidentRole;
  holder_name?: string | null;
  holder_phone?: string | null;
  chip_type: ChipType;
  /** 1-5 NEW chip numbers for this person. */
  numbers: string[];
  app_platform?: AppPlatform | null;
  app_invite_status?: AppInviteStatus | null;
  app_expires_at?: string | null;
  /** Optional per-group overrides of the window-global fee fields. */
  issuance_fee?: number | null;
  fee_charged?: boolean | null;
  /** Chip orders (13/11/2026): the order line these NEW chips are issued for
   *  (chips.order_item_id) — set only on the groups of the holder block that
   *  holds the order's "פרטי הזמנה" section. Absent = an ordinary issue. */
  order_item_id?: string | null;
  /** Chip orders (20/11/2026): the holder line (person) of the order these
   *  NEW chips are issued for (chips.order_holder_id). Set only by the order
   *  window's save (never read from a request body). */
  order_holder_id?: string | null;
  /** The reception window (25/11/2026): the holder's email, a renter's lease
   *  and its end date — stored on every NEW chip of the group. */
  holder_email?: string | null;
  lease?: ChipLeaseRef | null;
  lease_end_date?: string | null;
  /** The window's block this group came from. A block with cards AND app
   *  chips is sent as two groups; a reception order keeps ONE holder line per
   *  block. Absent = the group stands alone. */
  block?: number | null;
  /** The no-charge reception record of these NEW chips. Set only by the
   *  reception save (never read from a request body). */
  reception_record_id?: string | null;
}

/** Holder-snapshot edit of ONE existing chip, sent by the issue window when
 *  the user changed a saved block's name / phone / role. Only the fields that
 *  actually changed are present. */
export interface ChipHolderUpdate {
  id: string;
  holder_name?: string | null;
  holder_phone?: string | null;
  resident_role?: ChipResidentRole;
  /** 25/11/2026: the block's email, lease (null = removed) and lease end date. */
  holder_email?: string | null;
  lease?: ChipLeaseRef | null;
  lease_end_date?: string | null;
}

/** Payload for saving the issue window — one apartment, zero or more holder
 *  groups to ISSUE plus zero or more existing chips to UPDATE, in ONE
 *  transaction, all-or-nothing. At least one of the two must be non-empty.
 *  Fee/notes are window-global (a group may override its fee fields). */
export interface IssueChipsInput {
  contact_id: string;
  groups: IssueChipGroup[];
  /** Holder edits of chips already saved on this contact. */
  updates?: ChipHolderUpdate[];
  issuance_fee?: number | null;
  fee_charged?: boolean;
  notes?: string | null;
}

/** One of the three inline resident slots of a contacts row (owner/tenant/operator).
 *  exists = both name AND phone are non-empty after trim. */
export interface ContactResidentCard {
  role: 'owner' | 'tenant' | 'operator';
  name: string | null;
  phone: string | null;
  exists: boolean;
}

export interface ContactResidents {
  contact_id: string;
  apartment_number: string;
  unit_type: string;
  resident_type: string;
  residents: ContactResidentCard[];
}
