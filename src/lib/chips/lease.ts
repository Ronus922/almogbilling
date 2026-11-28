// A renter's lease on the chips tab (28/11/2026, Ronen) — pure, client-safe.
//
// Every chip of a renter carries the lease end date of its order or of the
// issue window. Nothing is switched off when a lease ends (a lease may have
// been renewed, and locking a resident out by mistake is worse than a late
// follow-up): the "סיום שכירות" cell only tells the staff to look —
//   · more than 30 days left  → the date, plain;
//   · 30 days to the end day  → amber, "עוד N ימים" ("מסתיים היום" on the day);
//   · from the day after      → red, "הסתיים", and the whole row light red;
//   · a renter with no date   → amber, "חסר תאריך" (so it gets completed).
// Only an ACTIVE renter chip is followed up: a disabled chip already is what
// the follow-up would lead to, so its date shows plain. Owners, operators and
// guests show nothing.

export const LEASE_WARN_DAYS = 30;

export type ChipLeaseState =
  | { kind: 'none' }
  | { kind: 'plain'; date: string }
  | { kind: 'soon'; date: string; days: number }
  | { kind: 'ended'; date: string }
  | { kind: 'missing' };

const ISRAEL_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit',
});

/** Today in Israel, YYYY-MM-DD. */
export function israelToday(now: Date = new Date()): string {
  return ISRAEL_DAY.format(now);
}

const DAY_MS = 86_400_000;
const utcDay = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));

/** Whole days from `today` to `end` (both YYYY-MM-DD): 0 on the end day,
 *  negative once it passed. */
export function daysUntil(end: string, today: string): number {
  return Math.round((utcDay(end) - utcDay(today)) / DAY_MS);
}

export function chipLeaseState(
  chip: { resident_role: string; status: string; lease_end_date: string | null },
  today: string,
): ChipLeaseState {
  if (chip.resident_role !== 'tenant') return { kind: 'none' };
  const date = chip.lease_end_date;
  if (chip.status !== 'active') return date ? { kind: 'plain', date } : { kind: 'none' };
  if (!date) return { kind: 'missing' };
  const days = daysUntil(date, today);
  if (days < 0) return { kind: 'ended', date };
  if (days <= LEASE_WARN_DAYS) return { kind: 'soon', date, days };
  return { kind: 'plain', date };
}

/** The chips the "שכירות מסתיימת" filter shows: amber or red. */
export function leaseNeedsFollowUp(state: ChipLeaseState): boolean {
  return state.kind === 'soon' || state.kind === 'ended' || state.kind === 'missing';
}

/** "28.11.2026" from YYYY-MM-DD. */
export function leaseDateLabel(ymd: string): string {
  return `${ymd.slice(8, 10)}.${ymd.slice(5, 7)}.${ymd.slice(0, 4)}`;
}

/** The words of the cell (and of the files): the date, or what needs doing. */
export function leaseStateText(state: ChipLeaseState): string {
  switch (state.kind) {
    case 'none': return '';
    case 'plain': return leaseDateLabel(state.date);
    case 'missing': return 'חסר תאריך';
    case 'ended': return 'הסתיים';
    case 'soon':
      if (state.days === 0) return 'מסתיים היום';
      if (state.days === 1) return 'עוד יום אחד';
      return `עוד ${state.days} ימים`;
  }
}
