import 'server-only';
import { createHash } from 'node:crypto';
import { query } from '@/lib/db';
import { listActiveAdmins } from '@/lib/db/users';
import { createNotification } from '@/services/notifications';
import { logger } from '@/lib/logger';
import { LEASE_WARN_DAYS, leaseDateLabel } from './lease';

// The bell of a renter's lease (28/11/2026, Ronen): nobody followed up when a
// lease ended, so the hourly run (POST /api/cron/chip-orders-purge) tells every
// active admin — ONCE 30 days before the end ("soon") and ONCE on the end day
// ("ended") — one notification per apartment and holder, never one per chip.
// A lease entered when it is already over gets the "ended" one only. A click
// opens the chips tab filtered to the apartment. Nothing is switched off: the
// staff decide ("הארכת שכירות", or the chip's own switch).
// Once is the notifications' own dedupe key (per admin): the kind, the
// apartment, the holder's name and the end date — so an extended lease (a new
// date) is followed up again from its own 30 days. Never throws.

export interface LeaseNoticeResult {
  /** Apartment + holder groups due a notice in this run. */
  due: number;
  /** Notices attempted (groups × admins); already-sent ones are deduped away. */
  attempted: number;
}

interface DueRow {
  contact_id: string;
  apartment_number: string;
  holder: string;
  holder_key: string;
  lease_end: string;
  days: number;
  chips: number;
}

export async function notifyLeaseEnds(): Promise<LeaseNoticeResult> {
  const r = await query<DueRow>(
    `with due as (
       select ch.contact_id, ch.apartment_number,
              btrim(coalesce(ch.holder_name, '')) as holder_key,
              ch.lease_end_date,
              count(*)::int as chips
         from public.chips ch
        where ch.status = 'active' and ch.resident_role = 'tenant'
          and ch.lease_end_date is not null
          and ch.lease_end_date <= (now() at time zone 'Asia/Jerusalem')::date + $1::int
        group by ch.contact_id, ch.apartment_number, btrim(coalesce(ch.holder_name, '')), ch.lease_end_date
     )
     select d.contact_id, d.apartment_number, d.holder_key, d.chips,
            coalesce(nullif(d.holder_key, ''), nullif(btrim(c.tenant_name), ''), 'שוכר') as holder,
            to_char(d.lease_end_date, 'YYYY-MM-DD') as lease_end,
            (d.lease_end_date - (now() at time zone 'Asia/Jerusalem')::date)::int as days
       from due d
       left join public.contacts c on c.id = d.contact_id
      order by d.lease_end_date, d.apartment_number`,
    [LEASE_WARN_DAYS],
  );
  if (r.rows.length === 0) return { due: 0, attempted: 0 };

  const admins = await listActiveAdmins();
  let attempted = 0;
  for (const row of r.rows) {
    const kind = row.days <= 0 ? 'ended' : 'soon';
    const date = leaseDateLabel(row.lease_end);
    const title = kind === 'soon'
      ? `שכירות מסתיימת בעוד ${row.days === 1 ? 'יום אחד' : `${row.days} ימים`} — דירה ${row.apartment_number}`
      : row.days === 0
        ? `השכירות מסתיימת היום — דירה ${row.apartment_number}`
        : `השכירות הסתיימה — דירה ${row.apartment_number}`;
    const message = `${row.holder} · סיום שכירות ${date} · ${row.chips === 1 ? 'צ׳יפ פעיל אחד' : `${row.chips} צ׳יפים פעילים`}. `
      + 'שום צ׳יפ לא הושבת אוטומטית — בדקו אם החוזה הוארך: „הארכת שכירות” בחלון הדירה, או השבתת הצ׳יפים.';
    const holderHash = createHash('sha256').update(row.holder_key).digest('hex').slice(0, 16);
    for (const admin of admins) {
      attempted += 1;
      try {
        await createNotification({
          userId: admin.id,
          type: 'chip_lease_ending',
          title: title.slice(0, 120),
          message: message.slice(0, 400),
          sourceModule: 'chips',
          sourceEntityType: 'contact',
          sourceEntityId: row.contact_id,
          actionUrl: `/chips?apartment=${encodeURIComponent(row.apartment_number)}`,
          dedupeKey: `chip_lease:${kind}:${row.contact_id}:${holderHash}:${row.lease_end}:${admin.id}`,
        });
      } catch (err) {
        logger.error('[chips] lease notice failed', { kind, err: (err as Error).name });
      }
    }
  }
  return { due: r.rows.length, attempted };
}
