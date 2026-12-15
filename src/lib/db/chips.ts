import 'server-only';
import type { PoolClient } from 'pg';
import { query, queryOne, withTransaction } from '@/lib/db';
import type {
  Chip,
  ChipEvent,
  ChipEventType,
  ChipsKpis,
  ChipListFilters,
  ChipDeactivationReason,
  ChipLeaseRef,
  ChipResidentRole,
  ChipWithHolder,
  IssueChipsInput,
} from '@/lib/types/chips';
import { isSnapshotRole } from '@/lib/chips/holder';
import { isOpenChipOrder, type ChipOrderStatus } from '@/lib/chipOrders/model';
import { MAX_CHIPS_PER_GROUP } from '@/lib/chips/issueGroups';

// Closed product rules enforced here (not in routes): no DELETE ever; the
// only way back is inactive -> active (reactivate); chip_number may be
// CORRECTED (a typo fix, logged as a 'note' event with reason 'תיקון מספר')
// but never set to a number another ACTIVE chip holds; every mutation writes
// its chip_events row in the SAME transaction (legal_status_history pattern).

/** Thrown when a chip_number collides with another ACTIVE chip (partial unique
 *  index chips_number_active_uniq) or repeats within one issue request.
 *  groupIndex points at the offending group so the UI can mark the right tag. */
export class ChipNumberTakenError extends Error {
  readonly chipNumber: string;
  readonly groupIndex: number | null;
  constructor(chipNumber: string, groupIndex: number | null = null) {
    super('chip_number_taken');
    this.name = 'ChipNumberTakenError';
    this.chipNumber = chipNumber;
    this.groupIndex = groupIndex;
  }
}

/** Thrown on an invalid state transition (deactivate a non-active chip,
 *  reactivate a non-inactive chip). */
/** Decision 3.6 (27/11/2026): a chip disabled with its order — the order was
 *  cancelled ("ביטול וזיכוי", "בטל הזמנת קבלה", "דחה") or closed by hand — is
 *  never switched on again. The message says why. */
export class ChipReactivationLockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChipReactivationLockedError';
  }
}

/** Why a DISABLED chip may not be switched on again (null = it may): its line's
 *  order was cancelled or closed by hand. Bound to the chip's order line, not
 *  to its apartment: moving a disabled chip to another apartment does not
 *  free it (security review, 27/11/2026). `ch` = the chips row. Shared by the
 *  read (the toggle shows it) and by reactivateChip (which refuses). */
const REACTIVATION_LOCK_SQL = `
  (select case when o.closed_by_hand_at is not null then 'הצ׳יפ הושבת בסגירה ידנית של הזמנה ' || o.order_number
               else 'הצ׳יפ הושבת בביטול הזמנה ' || o.order_number end || ' — אי אפשר להפעיל אותו מחדש'
     from public.chip_order_items i
     join public.chip_orders o on o.id = i.order_id
    where ch.status = 'inactive' and i.id = ch.order_item_id
      and (o.status = 'rejected' or o.cancel_completed_at is not null or o.closed_by_hand_at is not null)
    limit 1)`;

/** "שכירות מסתיימת" (28/11/2026) — an ACTIVE renter chip whose lease ends
 *  within 30 days (Israel's date), has ended, or has no end date: the amber
 *  and red cells of src/lib/chips/lease.ts, in SQL. `ch` = the chips row. */
const LEASE_FOLLOWUP_SQL = `(ch.status = 'active' and ch.resident_role = 'tenant'
  and (ch.lease_end_date is null or ch.lease_end_date <= (now() at time zone 'Asia/Jerusalem')::date + 30))`;

export class ChipStateError extends Error {
  constructor(message = 'invalid_chip_state') {
    super(message);
    this.name = 'ChipStateError';
  }
}

const CHIP_COLUMNS = `
  id, chip_number, chip_type, contact_id, apartment_number, status, resident_role,
  holder_name, holder_phone, issued_at, issued_by, issued_by_name,
  deactivated_at, deactivated_by, deactivated_by_name, deactivation_reason,
  controller_synced, controller_synced_at,
  app_platform, app_invite_status, app_expires_at,
  issuance_fee::float8 as issuance_fee, fee_charged, limit_override_reason, notes,
  holder_email, lease_file_key, lease_file_name, to_char(lease_end_date, 'YYYY-MM-DD') as lease_end_date,
  order_item_id, reception_record_id,
  created_at, updated_at`;

// ── Read-time holder resolution (074) ────────────────────────────────────
// Every read joins contacts and carries the registry's name of the chip's
// role (live_holder_name). Since 28/11/2026 (Ronen) the holder of a chip is
// the person named ON it (holder_name, from its order or the issue window);
// the registry's name is shown beside it only where it differs
// (resolveChipHolder). holder_chip_count is the "צ׳יפים למחזיק" column — how
// many chips this holder has in this apartment: the same apartment, role and
// name.

const CHIP_COLUMNS_QUALIFIED = `
  ch.id, ch.chip_number, ch.chip_type, ch.contact_id, ch.apartment_number,
  ch.status, ch.resident_role, ch.holder_name, ch.holder_phone,
  ch.issued_at, ch.issued_by, ch.issued_by_name,
  ch.deactivated_at, ch.deactivated_by, ch.deactivated_by_name, ch.deactivation_reason,
  ch.controller_synced, ch.controller_synced_at,
  ch.app_platform, ch.app_invite_status, ch.app_expires_at,
  ch.issuance_fee::float8 as issuance_fee, ch.fee_charged, ch.limit_override_reason, ch.notes,
  ch.holder_email, ch.lease_file_key, ch.lease_file_name, to_char(ch.lease_end_date, 'YYYY-MM-DD') as lease_end_date,
  ch.order_item_id, ch.reception_record_id,
  ch.created_at, ch.updated_at`;

const CHIP_HOLDER_SELECT = `
  case ch.resident_role
    when 'owner' then c.owner_name
    when 'tenant' then c.tenant_name
    when 'operator' then c.operator_name
    else null
  end as live_holder_name,
  case ch.resident_role
    when 'owner' then c.owner_phone
    when 'tenant' then c.tenant_phone
    when 'operator' then c.operator_phone
    else null
  end as live_holder_phone,
  (select count(*)::int from public.chips h
    where h.contact_id = ch.contact_id
      and h.resident_role = ch.resident_role
      and coalesce(btrim(h.holder_name), '') = coalesce(btrim(ch.holder_name), '')
  ) as holder_chip_count,
  ${REACTIVATION_LOCK_SQL} as reactivation_lock`;

/** The chip's order, for the chips tab (ChipOrderRef): where its window opens
 *  and its three notes. Null for a chip issued without an order. */
const CHIP_ORDER_REF_SELECT = `
  (select json_build_object(
            'item_id', i.id, 'order_number', o.order_number, 'source', o.source,
            'contact_id', i.contact_id, 'apartment_number', i.apartment_number,
            'full_name', o.full_name, 'phone_e164', o.phone_e164,
            'orderer_note', o.orderer_note, 'guard_note', o.guard_note, 'delivery_note', o.delivery_note,
            'delivery_note_by_name', o.delivery_note_by_name, 'delivery_note_at', o.delivery_note_at)
     from public.chip_order_items i
     join public.chip_orders o on o.id = i.order_id
    where i.id = ch.order_item_id) as order_ref`;

const CHIP_FROM_JOINED = `
  from public.chips ch
  left join public.contacts c on c.id = ch.contact_id`;

/** Re-read one chip WITH holder resolution inside a mutation's transaction, so
 *  every mutation responds with the same enriched shape the list/get reads use. */
async function selectChipWithHolder(
  client: PoolClient,
  id: string,
): Promise<ChipWithHolder> {
  const r = await client.query<ChipWithHolder>(
    `select ${CHIP_COLUMNS_QUALIFIED}, ${CHIP_HOLDER_SELECT}, null::text as match_type
       ${CHIP_FROM_JOINED}
      where ch.id = $1`,
    [id],
  );
  return r.rows[0];
}

// Fields a PATCH may touch. status is NEVER writable — it only moves through
// deactivateChip / reactivateChip. chip_number is writable as a CORRECTION
// only (applyChipPatch guards the active-number collision explicitly).
// issuance_fee / fee_charged left this list on 25/11/2026 with the two fields
// of the issue window: the columns keep what they hold, and nothing writes
// them any more (what a chip cost is on its order or on its reception record).
const CHIP_WRITABLE = new Set([
  'chip_number',
  'contact_id', 'resident_role', 'holder_name', 'holder_phone',
  'app_platform', 'app_invite_status', 'app_expires_at',
  'limit_override_reason', 'notes',
]);

/** Append one chip_events row (the log is append-only — never UPDATE/DELETE). */
async function insertChipEvent(
  client: PoolClient,
  chipId: string,
  eventType: ChipEventType,
  actor: { id: string; name: string },
  opts: {
    oldValue?: Record<string, unknown> | null;
    newValue?: Record<string, unknown> | null;
    reason?: string | null;
  } = {},
): Promise<void> {
  await client.query(
    `insert into public.chip_events
       (chip_id, event_type, old_value, new_value, reason, actor_id, actor_name)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [
      chipId,
      eventType,
      opts.oldValue ? JSON.stringify(opts.oldValue) : null,
      opts.newValue ? JSON.stringify(opts.newValue) : null,
      opts.reason ?? null,
      actor.id,
      actor.name,
    ],
  );
}

// ── Reads ────────────────────────────────────────────────────────────────

/** `withOrders` — the viewer may see chip orders (chips_orders_manage:view):
 *  each chip of an order carries `order_ref` (the chips tab, 27/11/2026). */
export async function listChips(filters: ChipListFilters, opts: { withOrders?: boolean } = {}): Promise<ChipWithHolder[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  const term = filters.q?.trim();

  // Tab → predicate — SKIPPED while searching: search is cross-tab (all
  // statuses) and each result carries its own status pill (product rule 4).
  if (!term) {
    switch (filters.tab) {
      case 'active':
        where.push(`ch.status = 'active'`);
        break;
      case 'inactive':
        where.push(`ch.status = 'inactive'`);
        break;
      case 'app':
        where.push(`ch.chip_type = 'app'`);
        break;
      case 'lease':
        where.push(LEASE_FOLLOWUP_SQL);
        break;
      case 'all':
      default:
        break;
    }
  }

  if (filters.status) {
    params.push(filters.status);
    where.push(`ch.status = $${params.length}`);
  }
  if (filters.chip_type) {
    params.push(filters.chip_type);
    where.push(`ch.chip_type = $${params.length}`);
  }
  if (filters.contact_id) {
    params.push(filters.contact_id);
    where.push(`ch.contact_id = $${params.length}`);
  }

  // Order fragments are assembled from internal constants only (whitelist
  // discipline) — no user input reaches ORDER BY.
  let orderBy = 'ch.issued_at desc';
  let matchTypeSelect = 'null::text as match_type';

  if (term) {
    // Tokenized search: AND between tokens, OR between fields per token.
    // A registry-name hit is ROLE-SCOPED — a tenant_name match only surfaces
    // the tenant's chips of that apartment, never the owner's (rule 4).
    const chipHits: string[] = [];
    const aptHits: string[] = [];
    for (const token of term.split(/\s+/).filter(Boolean)) {
      params.push(`%${token}%`);
      const p = `$${params.length}`;
      chipHits.push(`ch.chip_number ilike ${p}`);
      aptHits.push(`ch.apartment_number ilike ${p}`);
      where.push(`(
        ch.chip_number ilike ${p}
        or ch.apartment_number ilike ${p}
        or ch.holder_name ilike ${p}
        or (ch.resident_role = 'owner' and c.owner_name ilike ${p})
        or (ch.resident_role = 'tenant' and c.tenant_name ilike ${p})
        or (ch.resident_role = 'operator' and c.operator_name ilike ${p})
      )`);
    }

    // Priority: exact chip number → prefix → substring → apartment → name.
    // "נמצא צ׳יפ בלובי" must answer on the first row.
    params.push(term);
    const full = `$${params.length}`;
    const anyChipHit = chipHits.join(' or ');
    const anyAptHit = aptHits.join(' or ');
    orderBy = `case
        when ch.chip_number = ${full} then 0
        when ch.chip_number ilike ${full} || '%' then 1
        when ${anyChipHit} then 2
        when ${anyAptHit} then 3
        else 4
      end, ch.issued_at desc`;
    matchTypeSelect = `case
        when ${anyChipHit} then 'chip_number'
        when ${anyAptHit} then 'apartment'
        else 'holder_name'
      end as match_type`;
  }

  const whereSql = where.length ? `where ${where.join(' and ')}` : '';
  const r = await query<ChipWithHolder>(
    `select ${CHIP_COLUMNS_QUALIFIED}, ${CHIP_HOLDER_SELECT}, ${matchTypeSelect},
            ${opts.withOrders ? CHIP_ORDER_REF_SELECT : 'null::json as order_ref'}
       ${CHIP_FROM_JOINED} ${whereSql} order by ${orderBy}`,
    params,
  );
  return r.rows;
}

export async function getChipById(id: string): Promise<ChipWithHolder | null> {
  return queryOne<ChipWithHolder>(
    `select ${CHIP_COLUMNS_QUALIFIED}, ${CHIP_HOLDER_SELECT}, null::text as match_type
       ${CHIP_FROM_JOINED}
      where ch.id = $1`,
    [id],
  );
}

export async function getChipsByContact(contactId: string): Promise<ChipWithHolder[]> {
  const r = await query<ChipWithHolder>(
    `select ${CHIP_COLUMNS_QUALIFIED}, ${CHIP_HOLDER_SELECT}, null::text as match_type
       ${CHIP_FROM_JOINED}
      where ch.contact_id = $1
      order by case ch.status when 'active' then 0 else 1 end, ch.issued_at desc`,
    [contactId],
  );
  return r.rows;
}

/**
 * All chips of ONE person — the "name → numbers" direction (product rule 4).
 * Person identity is (contact_id, resident_role, holder_name): the name on the
 * chip (28/11/2026 — for every role; before, a registry role ignored it). No
 * name given = every chip of that role in the apartment.
 * Sorted by status (active first) then issuance date.
 */
export async function getChipsByHolder(
  contactId: string,
  role: ChipResidentRole,
  holderName?: string | null,
): Promise<ChipWithHolder[]> {
  const params: unknown[] = [contactId, role];
  let holderPredicate = '';
  if (holderName?.trim()) {
    params.push(holderName.trim());
    holderPredicate = `and btrim(ch.holder_name) = $${params.length}`;
  }
  const r = await query<ChipWithHolder>(
    `select ${CHIP_COLUMNS_QUALIFIED}, ${CHIP_HOLDER_SELECT}, null::text as match_type
       ${CHIP_FROM_JOINED}
      where ch.contact_id = $1 and ch.resident_role = $2 ${holderPredicate}
      order by case ch.status when 'active' then 0 else 1 end, ch.issued_at desc`,
    params,
  );
  return r.rows;
}

export async function countActiveChipsForContact(contactId: string): Promise<number> {
  const row = await queryOne<{ count: number }>(
    `select count(*)::int as count from public.chips
      where contact_id = $1 and status = 'active'`,
    [contactId],
  );
  return row?.count ?? 0;
}

export async function listChipEvents(chipId: string): Promise<ChipEvent[]> {
  const r = await query<ChipEvent>(
    `select id, chip_id, event_type, old_value, new_value, reason, actor_id, actor_name, created_at
       from public.chip_events
      where chip_id = $1
      order by created_at desc`,
    [chipId],
  );
  return r.rows;
}

export async function getChipsKpis(): Promise<ChipsKpis> {
  const [chips, contacts] = await Promise.all([
    queryOne<{
      active: number;
      app_active: number;
      lost_30d: number;
      lease_followup: number;
    }>(
      `select
         count(*) filter (where status = 'active')::int as active,
         count(*) filter (where chip_type = 'app' and status = 'active')::int as app_active,
         count(*) filter (where deactivation_reason in ('lost','stolen')
                            and deactivated_at >= now() - interval '30 days')::int as lost_30d,
         count(*) filter (where ${LEASE_FOLLOWUP_SQL})::int as lease_followup
       from public.chips ch`,
    ),
    queryOne<{
      apartments_without_active: number;
      apartments_total: number;
      apartments_with_debtor: number;
    }>(
      `select
         count(*)::int as apartments_total,
         count(*) filter (where not exists (
                select 1 from public.chips ch
                 where ch.contact_id = c.id and ch.status = 'active'
              ))::int as apartments_without_active,
         count(*) filter (where exists (
                select 1 from public.debtors d where d.contact_id = c.id
              ))::int as apartments_with_debtor
         from public.contacts c
        where c.unit_type = 'apartment'`,
    ),
  ]);
  return {
    active: chips?.active ?? 0,
    app_active: chips?.app_active ?? 0,
    lost_30d: chips?.lost_30d ?? 0,
    apartments_without_active: contacts?.apartments_without_active ?? 0,
    apartments_total: contacts?.apartments_total ?? 0,
    apartments_with_debtor: contacts?.apartments_with_debtor ?? 0,
    lease_followup: chips?.lease_followup ?? 0,
  };
}

// ── Mutations (each = ONE transaction: chips write + chip_events insert) ──

/**
 * Issue chips to one contact for ONE OR MORE holder groups (multi-person
 * window), all in ONE transaction, all-or-nothing. The contact row is locked
 * FOR UPDATE so the apartment_number snapshot is race-free. There is no limit
 * of active chips per apartment and no override reason (21/11/2026 — the old
 * soft limit of 4 is gone; limit_override_reason stays in the table for the
 * chips issued under it, and is no longer written). A number
 * colliding with another ACTIVE chip — or repeated within/across groups —
 * throws ChipNumberTakenError carrying the offending group index.
 * Returns the created chips in input order (groups then numbers).
 */
export async function issueChipGroups(
  input: IssueChipsInput,
  actor: { id: string; name: string },
): Promise<{ items: ChipWithHolder[]; updated: ChipWithHolder[] }> {
  return withTransaction((client) => issueChipGroupsInTx(client, input, actor));
}

/**
 * The body of issueChipGroups on a transaction the CALLER owns — the chip-order
 * window (20/11/2026) saves the holders of several apartments of one order in
 * ONE transaction, one call per apartment. Same rules, same events, same
 * errors as issueChipGroups.
 */
export async function issueChipGroupsInTx(
  client: PoolClient,
  input: IssueChipsInput,
  actor: { id: string; name: string },
): Promise<{ items: ChipWithHolder[]; updated: ChipWithHolder[] }> {
  // Trim + reject blanks; a repeated number within or ACROSS groups is a
  // conflict (client blocks it too — the server is the authority).
  const seen = new Set<string>();
  const groups: { index: number; numbers: string[] }[] = [];
  for (let i = 0; i < input.groups.length; i++) {
    const numbers: string[] = [];
    for (const raw of input.groups[i].numbers) {
      const num = raw.trim();
      if (!num) continue;
      if (seen.has(num)) throw new ChipNumberTakenError(num, i);
      seen.add(num);
      numbers.push(num);
    }
    if (numbers.length > MAX_CHIPS_PER_GROUP) throw new Error('invalid_chip_numbers');
    if (numbers.length > 0) groups.push({ index: i, numbers });
  }
  // A save may carry only holder edits (no new numbers) — but never nothing.
  const updates = input.updates ?? [];
  if (groups.length === 0 && updates.length === 0) throw new Error('invalid_chip_numbers');

  const contact = (
    await client.query<{
      id: string;
      apartment_number: string;
      unit_type: string;
      owner_name: string | null;
      owner_phone: string | null;
      tenant_name: string | null;
      tenant_phone: string | null;
      operator_name: string | null;
      operator_phone: string | null;
    }>(
      `select id, apartment_number, unit_type,
              owner_name, owner_phone, tenant_name, tenant_phone,
              operator_name, operator_phone
         from public.contacts
        where id = $1
        for update`,
      [input.contact_id],
    )
  ).rows[0];
  if (!contact) throw new Error('contact_not_found');

  // Holder edits of ALREADY-SAVED chips go first, same transaction, so a
  // save is still all-or-nothing. Every edited chip must belong to this
  // contact — the window never edits across apartments.
  const updated: ChipWithHolder[] = [];
  for (const { id, holder_email, lease, lease_end_date, ...patch } of updates) {
    const owner = (
      await client.query<{ contact_id: string }>(
        `select contact_id from public.chips where id = $1`,
        [id],
      )
    ).rows[0];
    if (!owner) throw new Error('chip_not_found');
    if (owner.contact_id !== input.contact_id) throw new Error('chip_not_in_contact');
    let row = await applyChipPatch(client, id, patch, actor);
    // The block's email, lease and lease end date (25/11/2026).
    if (await applyChipHolderDetails(client, id, { holder_email, lease, lease_end_date }, actor)) {
      row = await selectChipWithHolder(client, id);
    }
    if (row) updated.push(row);
  }

  // Chip order lines (13/11/2026): a group may carry the order line its NEW
  // chips are issued for — the holder block that holds the order's "פרטי
  // הזמנה" section; every other group of the same save stays unlinked. The
  // line must be on THIS apartment and its order still open (paid — being
  // assigned — or ready). More chips than the line ordered are allowed (the
  // window warns). The lines AND their orders are locked, in a fixed order,
  // so a rejection running at the same moment cannot slip past the status
  // check.
  const orderItemIds = [...new Set(groups.map((g) => input.groups[g.index].order_item_id).filter((v): v is string => !!v))].sort();
  for (const orderItemId of orderItemIds) {
    const item = (
      await client.query<{ contact_id: string; status: string; staff_order: boolean }>(
        `select i.contact_id, o.status, o.staff_order
           from public.chip_order_items i
           join public.chip_orders o on o.id = i.order_id
          where i.id = $1
          for update of i, o`,
        [orderItemId],
      )
    ).rows[0];
    if (!item || item.contact_id !== input.contact_id) throw new Error('order_item_not_found');
    if (!isOpenChipOrder(item.status as ChipOrderStatus)) throw new Error('order_not_open');
    // An office order still waiting for its chips (15/12/2026, B7) is
    // completed in its own window only — exactly its quantity, with a pickup
    // choice (saveChipOrderWindow moves it to `ready` before it issues).
    if (item.staff_order && item.status === 'paid') throw new Error('order_awaiting_staff_issue');
  }

  const created: ChipWithHolder[] = [];
  for (const { index, numbers } of groups) {
    const group = input.groups[index];
    const orderItemId = group.order_item_id ?? null;

    // Holder identity enforcement (product rule 2, CHECK 074): every chip is
    // issued on a specific person's name. Registry roles snapshot the LIVE
    // registry values (an explicit override is allowed and applies to this
    // group's chips only); snapshot roles must bring their own name.
    const role = group.resident_role;
    let holderName = group.holder_name?.trim() || null;
    let holderPhone = group.holder_phone?.trim() || null;
    if (isSnapshotRole(role)) {
      if (!holderName) throw new Error('holder_name_required');
    } else {
      const liveName = {
        owner: contact.owner_name,
        tenant: contact.tenant_name,
        operator: contact.operator_name,
      }[role]?.trim() || null;
      const livePhone = {
        owner: contact.owner_phone,
        tenant: contact.tenant_phone,
        operator: contact.operator_phone,
      }[role]?.trim() || null;
      holderName = holderName ?? liveName;
      holderPhone = holderPhone ?? livePhone;
      if (!holderName) throw new Error('holder_not_in_registry');
    }

    const fee = group.issuance_fee ?? input.issuance_fee ?? null;
    const feeCharged = group.fee_charged ?? input.fee_charged ?? false;

    // The lease of the ORDER reaches the chips (29/11/2026, Ronen — order
    // 1042): a renter who ordered on the public page uploaded the lease and
    // gave its end date there, and both sit on the order's holder line. The
    // order window's save never passed them on, so the chips had neither and
    // the chips tab said "חסר תאריך". The copy is made HERE, by the one
    // function every path issues through, from the holder line itself — not
    // from what a window chose to send. What the group brings of its own (the
    // reception window: its block's lease and date) wins.
    const fromOrder = await orderLeaseOf(client, group.order_holder_id ?? null, orderItemId, role);
    const lease = group.lease ?? fromOrder.lease;
    const leaseEndDate = group.lease_end_date ?? fromOrder.lease_end_date;

    for (const num of numbers) {
      let chip: Chip;
      try {
        const r = await client.query<Chip>(
          `insert into public.chips
             (chip_number, chip_type, contact_id, apartment_number, resident_role,
              holder_name, holder_phone, issued_by, issued_by_name,
              app_platform, app_invite_status, app_expires_at,
              issuance_fee, fee_charged, notes, order_item_id, order_holder_id,
              holder_email, lease_file_key, lease_file_name, lease_file_mime, lease_file_size, lease_end_date,
              reception_record_id)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
           returning ${CHIP_COLUMNS}`,
          [
            num, group.chip_type, input.contact_id, contact.apartment_number,
            role, holderName, holderPhone,
            actor.id, actor.name,
            group.app_platform ?? null, group.app_invite_status ?? null, group.app_expires_at ?? null,
            fee, feeCharged,
            input.notes ?? null, orderItemId,
            group.order_holder_id ?? null,
            group.holder_email?.trim() || null,
            lease?.key ?? null, lease?.name ?? null, lease?.mime ?? null, lease?.size ?? null,
            leaseEndDate,
            group.reception_record_id ?? null,
          ],
        );
        chip = r.rows[0];
      } catch (err) {
        // Partial unique index chips_number_active_uniq — number held by
        // another ACTIVE chip. The transaction rolls back (all-or-nothing).
        if ((err as { code?: string }).code === '23505') {
          throw new ChipNumberTakenError(num, index);
        }
        throw err;
      }

      await insertChipEvent(client, chip.id, 'issued', actor, {
        newValue: {
          chip_number: chip.chip_number,
          chip_type: chip.chip_type,
          resident_role: chip.resident_role,
          holder_name: chip.holder_name,
          holder_phone: chip.holder_phone,
          ...(orderItemId ? { order_item_id: orderItemId } : {}),
          ...(group.order_holder_id ? { order_holder_id: group.order_holder_id } : {}),
          ...(group.reception_record_id ? { reception_record_id: group.reception_record_id } : {}),
        },
      });
      created.push(await selectChipWithHolder(client, chip.id));
    }
  }
  return { items: created, updated };
}

/**
 * The lease an ORDER holds for the person a chip is issued to: the file and
 * the end date of the holder line (the public form stores them there), then of
 * the person's own line when this one only holds their paid extras
 * (extra_of_holder_id), then — a renter or an operator only — of the apartment
 * line (orders placed before 20/11/2026 kept one lease per apartment). The
 * file's four fields always come from ONE row.
 */
async function orderLeaseOf(
  client: PoolClient,
  holderId: string | null,
  itemId: string | null,
  role: ChipResidentRole,
): Promise<{ lease: ChipLeaseRef | null; lease_end_date: string | null }> {
  if (!holderId && !itemId) return { lease: null, lease_end_date: null };
  const lineToo = role === 'tenant' || role === 'operator';
  const row = (
    await client.query<{ key: string | null; name: string | null; mime: string | null; size: number | null; lease_end_date: string | null }>(
      `select f.key, f.name, f.mime, f.size,
              to_char(coalesce(h.lease_end_date, p.lease_end_date,
                               case when $3::boolean then i.lease_end_date end,
                               case when $3::boolean then pi.lease_end_date end), 'YYYY-MM-DD') as lease_end_date
         from (select $1::uuid as holder_id, $2::uuid as item_id) q
         left join public.chip_order_holders h on h.id = q.holder_id
         left join public.chip_order_holders p on p.id = h.extra_of_holder_id
         left join public.chip_order_items i on i.id = coalesce(h.item_id, q.item_id)
         left join public.chip_order_items pi on pi.id = p.item_id
         left join lateral (
           select v.key, v.name, v.mime, v.size
             from (values
                    (1, h.lease_file_key, h.lease_file_name, h.lease_file_mime, h.lease_file_size),
                    (2, p.lease_file_key, p.lease_file_name, p.lease_file_mime, p.lease_file_size),
                    (3, case when $3::boolean then i.lease_file_key end, i.lease_file_name, i.lease_file_mime, i.lease_file_size),
                    (4, case when $3::boolean then pi.lease_file_key end, pi.lease_file_name, pi.lease_file_mime, pi.lease_file_size)
                  ) as v(rank, key, name, mime, size)
            where v.key is not null and v.name is not null
            order by v.rank
            limit 1
         ) f on true`,
      [holderId, itemId, lineToo],
    )
  ).rows[0];
  if (!row) return { lease: null, lease_end_date: null };
  return {
    lease: row.key && row.name ? { key: row.key, name: row.name, mime: row.mime, size: row.size } : null,
    lease_end_date: row.lease_end_date,
  };
}

/**
 * active -> inactive. Requires a reason (also a CHECK constraint). By default
 * the controller does NOT yet know — controller_synced=false — unless the
 * caller confirms it was synced right away (controllerSynced=true).
 * Null when the chip does not exist; ChipStateError when not active.
 */
export async function deactivateChip(
  id: string,
  opts: { reason: ChipDeactivationReason; note?: string | null; controllerSynced?: boolean },
  actor: { id: string; name: string },
): Promise<ChipWithHolder | null> {
  return withTransaction((client) => deactivateChipInTx(client, id, opts, actor));
}

/**
 * The body of deactivateChip on a transaction the CALLER owns — cancelling a
 * reception order (25/11/2026) disables every chip of the order together with
 * the order's own change, all-or-nothing. Same rule, same chip event, same
 * errors as deactivateChip.
 */
export async function deactivateChipInTx(
  client: PoolClient,
  id: string,
  opts: { reason: ChipDeactivationReason; note?: string | null; controllerSynced?: boolean },
  actor: { id: string; name: string },
): Promise<ChipWithHolder | null> {
  const cur = (
    await client.query<Chip>(
      `select ${CHIP_COLUMNS} from public.chips where id = $1 for update`,
      [id],
    )
  ).rows[0];
  if (!cur) return null;
  if (cur.status !== 'active') throw new ChipStateError();

  const synced = opts.controllerSynced === true;
  await client.query(
    `update public.chips
        set status = 'inactive',
            deactivated_at = now(),
            deactivated_by = $2,
            deactivated_by_name = $3,
            deactivation_reason = $4,
            controller_synced = $5::boolean,
            controller_synced_at = case when $5::boolean then now() else null end
      where id = $1`,
    [id, actor.id, actor.name, opts.reason, synced],
  );

  await insertChipEvent(client, id, 'deactivated', actor, {
    oldValue: { status: 'active' },
    newValue: { status: 'inactive', deactivation_reason: opts.reason, note: opts.note ?? null },
    reason: opts.reason,
  });
  return selectChipWithHolder(client, id);
}

/**
 * inactive -> active — the ONLY way back. The reason is OPTIONAL: the one-click
 * toggle reactivates without one, and chip_events.reason stays null. If the
 * number was re-coded onto another active chip meanwhile, the partial unique
 * index fires → ChipNumberTakenError (routes map to 409). Reactivation always
 * resets controller_synced=false (the controller must learn about it again).
 * Null when the chip does not exist; ChipStateError when not inactive.
 */
export async function reactivateChip(
  id: string,
  opts: { reason?: string | null },
  actor: { id: string; name: string },
): Promise<ChipWithHolder | null> {
  return withTransaction(async (client) => {
    const cur = (
      await client.query<Chip>(
        `select ${CHIP_COLUMNS} from public.chips where id = $1 for update`,
        [id],
      )
    ).rows[0];
    if (!cur) return null;
    if (cur.status !== 'inactive') throw new ChipStateError();
    const lock = (
      await client.query<{ lock: string | null }>(`select ${REACTIVATION_LOCK_SQL} as lock from public.chips ch where ch.id = $1`, [id])
    ).rows[0]?.lock;
    if (lock) throw new ChipReactivationLockedError(lock);

    try {
      await client.query(
        `update public.chips
            set status = 'active',
                deactivated_at = null,
                deactivated_by = null,
                deactivated_by_name = null,
                deactivation_reason = null,
                controller_synced = false,
                controller_synced_at = null
          where id = $1`,
        [id],
      );
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw new ChipNumberTakenError(cur.chip_number);
      }
      throw err;
    }

    await insertChipEvent(client, id, 'reactivated', actor, {
      oldValue: { status: 'inactive' },
      newValue: { status: 'active' },
      reason: opts.reason ?? null,
    });
    return selectChipWithHolder(client, id);
  });
}

/**
 * Whitelisted partial update inside a caller-owned transaction. status is
 * silently dropped (NEVER writable here). A contact_id change is a
 * reassignment: the new apartment snapshot is taken and a 'reassigned' event
 * is written; otherwise the changed keys land in one 'note' event. A
 * chip_number change is a CORRECTION: it must not collide with any other
 * ACTIVE chip (checked explicitly — the partial unique index only guards an
 * active row, so an inactive chip's new number must be verified here) and is
 * logged as its own 'note' event with reason 'תיקון מספר'.
 */
async function applyChipPatch(
  client: PoolClient,
  id: string,
  patch: Record<string, unknown>,
  actor: { id: string; name: string },
): Promise<ChipWithHolder | null> {
  const cur = (
    await client.query<Chip>(
      `select ${CHIP_COLUMNS} from public.chips where id = $1 for update`,
      [id],
    )
  ).rows[0];
  if (!cur) return null;

  const effective: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (CHIP_WRITABLE.has(k) && v !== undefined) effective[k] = v;
  }
  if (Object.keys(effective).length === 0) return selectChipWithHolder(client, id);

  if ('chip_number' in effective) {
    const num = typeof effective.chip_number === 'string' ? effective.chip_number.trim() : '';
    if (!num) throw new Error('invalid_chip_number');
    if (num === cur.chip_number) {
      delete effective.chip_number;
    } else {
      const clash = (
        await client.query(
          `select 1 from public.chips
            where chip_number = $1 and status = 'active' and id <> $2
            limit 1`,
          [num, id],
        )
      ).rows[0];
      if (clash) throw new ChipNumberTakenError(num);
      effective.chip_number = num;
    }
  }

  // Holder identity (CHECK 074): a snapshot role always needs a name.
  const nextRole = (
    typeof effective.resident_role === 'string' ? effective.resident_role : cur.resident_role
  ) as ChipResidentRole;
  const nextName =
    'holder_name' in effective ? (effective.holder_name as string | null) : cur.holder_name;
  if (isSnapshotRole(nextRole) && !(nextName ?? '').trim()) {
    throw new Error('holder_name_required');
  }

  const reassigned =
    typeof effective.contact_id === 'string' && effective.contact_id !== cur.contact_id;
  let newApartment: string | null = null;
  if (reassigned) {
    const contact = (
      await client.query<{ id: string; apartment_number: string }>(
        `select id, apartment_number from public.contacts where id = $1`,
        [effective.contact_id],
      )
    ).rows[0];
    if (!contact) throw new Error('contact_not_found');
    newApartment = contact.apartment_number;
  }

  // Changed-keys diff (for the 'note' event) — unchanged values drop out.
  const curRec = cur as unknown as Record<string, unknown>;
  const diff: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(effective)) {
    if (v !== curRec[k]) diff[k] = v;
  }
  if (!reassigned && Object.keys(diff).length === 0) return selectChipWithHolder(client, id);

  const set: string[] = [];
  const vals: unknown[] = [id];
  for (const [k, v] of Object.entries(effective)) {
    vals.push(v);
    set.push(`${k} = $${vals.length}`); // keys are whitelist members only
  }
  if (reassigned && newApartment !== null) {
    vals.push(newApartment);
    set.push(`apartment_number = $${vals.length}`);
  }

  let updated: Chip;
  try {
    updated = (
      await client.query<Chip>(
        `update public.chips set ${set.join(', ')} where id = $1 returning ${CHIP_COLUMNS}`,
        vals,
      )
    ).rows[0];
  } catch (err) {
    // Race on chips_number_active_uniq between our check and the write.
    if ((err as { code?: string }).code === '23505' && typeof diff.chip_number === 'string') {
      throw new ChipNumberTakenError(diff.chip_number);
    }
    throw err;
  }

  if (reassigned) {
    await insertChipEvent(client, id, 'reassigned', actor, {
      oldValue: { contact_id: cur.contact_id, apartment_number: cur.apartment_number },
      newValue: { contact_id: updated.contact_id, apartment_number: updated.apartment_number },
    });
    return selectChipWithHolder(client, id);
  }

  if ('chip_number' in diff) {
    await insertChipEvent(client, id, 'note', actor, {
      oldValue: { chip_number: cur.chip_number },
      newValue: { chip_number: { old: cur.chip_number, new: updated.chip_number } },
      reason: 'תיקון מספר',
    });
    delete diff.chip_number;
  }
  if (Object.keys(diff).length > 0) {
    await insertChipEvent(client, id, 'note', actor, { newValue: diff });
  }
  return selectChipWithHolder(client, id);
}

/**
 * The holder details the issue window added on 25/11/2026 — the email, a
 * renter's lease and its end date — written to ONE saved chip, inside the
 * save's transaction. `undefined` = untouched; a null lease = taken off the
 * chip (the stored object is not deleted here — the hourly purge deletes a
 * file the window uploaded once nothing saved points at it and it is 24 hours
 * old; see chipLeaseUploads.ts). Kept OUT of CHIP_WRITABLE on
 * purpose: PATCH /api/chips/:id takes a raw body, and a storage key must never
 * be settable there. What changed lands in one 'note' event — the lease by its
 * readable name, never by its key. Returns whether anything was written.
 */
export async function applyChipHolderDetails(
  client: PoolClient,
  id: string,
  details: { holder_email?: string | null; lease?: ChipLeaseRef | null; lease_end_date?: string | null },
  actor: { id: string; name: string },
): Promise<boolean> {
  if (details.holder_email === undefined && details.lease === undefined && details.lease_end_date === undefined) return false;
  const cur = (
    await client.query<{ holder_email: string | null; lease_file_key: string | null; lease_end_date: string | null }>(
      `select holder_email, lease_file_key, to_char(lease_end_date, 'YYYY-MM-DD') as lease_end_date
         from public.chips where id = $1 for update`,
      [id],
    )
  ).rows[0];
  if (!cur) return false;

  const set: string[] = [];
  const vals: unknown[] = [id];
  const diff: Record<string, unknown> = {};
  const put = (column: string, value: unknown) => {
    vals.push(value);
    set.push(`${column} = $${vals.length}`); // column names are literals of this function only
  };
  if (details.holder_email !== undefined) {
    const email = details.holder_email?.trim() || null;
    if (email !== cur.holder_email) {
      put('holder_email', email);
      diff.holder_email = email;
    }
  }
  if (details.lease !== undefined && (details.lease?.key ?? null) !== cur.lease_file_key) {
    const lease = details.lease;
    put('lease_file_key', lease?.key ?? null);
    put('lease_file_name', lease?.name ?? null);
    put('lease_file_mime', lease?.mime ?? null);
    put('lease_file_size', lease?.size ?? null);
    diff.lease_file_name = lease?.name ?? null;
  }
  if (details.lease_end_date !== undefined && (details.lease_end_date ?? null) !== cur.lease_end_date) {
    put('lease_end_date', details.lease_end_date ?? null);
    diff.lease_end_date = details.lease_end_date ?? null;
  }
  if (set.length === 0) return false;
  await client.query(`update public.chips set ${set.join(', ')} where id = $1`, vals);
  await insertChipEvent(client, id, 'note', actor, { newValue: diff });
  return true;
}

/** PATCH /api/chips/:id — one chip, its own transaction. */
export async function updateChip(
  id: string,
  patch: Record<string, unknown>,
  actor: { id: string; name: string },
): Promise<ChipWithHolder | null> {
  return withTransaction((client) => applyChipPatch(client, id, patch, actor));
}
