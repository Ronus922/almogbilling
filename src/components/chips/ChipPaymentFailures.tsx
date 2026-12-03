'use client';

// /chips → "הזמנות", above the table (02/12/2026, Ronen): web orders that
// still wait for payment after a failed card attempt. The office calls the
// resident — the phone is a link — and reads why each attempt failed (the
// card company's refusal as PayPlus reported it, with the issuing company;
// or our server failing to open a payment window). Nothing here changes an
// order. Shown only while there is such an order.

import { CircleAlert, Phone } from 'lucide-react';
import type { ChipFailedPaymentRow } from '@/lib/chipOrders/model';
import { formatPhoneDisplay } from '@/lib/phone';

const WHEN = new Intl.DateTimeFormat('he-IL', {
  timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
});
const when = (iso: string) => WHEN.format(new Date(iso));

function Row({ o }: { o: ChipFailedPaymentRow }) {
  const phone = formatPhoneDisplay(o.phone_e164);
  const last = o.attempts.at(-1)?.reason ?? o.last_reason;
  return (
    <li className="flex flex-col gap-2 p-4" data-testid="chip-pay-failure-row">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="chip-num text-[14px] font-bold text-[var(--chip-ink)]">#{o.order_number}</span>
        <span className="text-[13.5px] font-bold text-[var(--chip-ink)]">{o.full_name}</span>
        {o.apartments && <span className="text-[13px] font-semibold text-[var(--chip-ink-muted)]">דירה {o.apartments}</span>}
        <span className="chip-num text-[12.5px] font-medium text-[var(--chip-ink-soft)]">{when(o.created_at)}</span>
        <span className="chip-num text-[12.5px] font-semibold text-[var(--chip-ink-muted)]">{o.total} ₪</span>
      </div>
      {phone && o.phone_e164 && (
        <a
          href={`tel:${o.phone_e164}`}
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full border-[1.5px] border-[var(--chip-border)] px-4 text-[13.5px] font-semibold text-[var(--chip-brand-ink)] transition-colors hover:bg-[var(--chip-hover)]"
          data-testid="chip-pay-failure-phone"
        >
          <Phone className="h-4 w-4" aria-hidden />
          <span className="chip-num">{phone}</span>
        </a>
      )}
      {last && (
        <p className="text-[13px] font-semibold leading-[1.45] text-[var(--chip-red-ink)]" data-testid="chip-pay-failure-reason">
          {last}
        </p>
      )}
      {o.attempts.length > 0 && (
        <details className="text-[12.5px] text-[var(--chip-ink-muted)]">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-[var(--chip-ink)]" data-testid="chip-pay-failure-attempts">
            כל הניסיונות ({o.attempts.length})
          </summary>
          <ol className="flex flex-col gap-1.5 pb-1 ps-1">
            {o.attempts.map((a, i) => (
              <li key={`${a.at}-${i}`} className="flex flex-wrap gap-x-2">
                <span className="chip-num font-medium text-[var(--chip-ink-soft)]">{when(a.at)}</span>
                <span className="font-medium">{a.source === 'server' ? 'תקלה אצלנו' : 'PayPlus'}:</span>
                <span>{a.reason}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
      <p className="text-[12px] font-medium text-[var(--chip-ink-soft)]">
        אם לא תשולם, ההזמנה תימחק אוטומטית ב-<span className="chip-num">{when(o.purge_at)}</span>
      </p>
    </li>
  );
}

export function ChipPaymentFailures({ rows }: { rows: ChipFailedPaymentRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section
      className="overflow-hidden rounded-[16px] border border-[var(--chip-amber-border)] bg-[var(--chip-panel)]"
      aria-labelledby="chip-pay-failures-title"
      data-testid="chip-pay-failures"
    >
      <header className="flex items-start gap-3 border-b border-[var(--chip-border)] bg-[var(--chip-amber-soft)] p-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--chip-panel)] text-[var(--chip-amber-ink)]">
          <CircleAlert className="h-5 w-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="chip-pay-failures-title" className="text-[15.5px] font-extrabold text-[var(--chip-ink)]">
            ממתינות לתשלום — התשלום נכשל <span className="chip-num">({rows.length})</span>
          </h2>
          <p className="text-[12.5px] font-medium leading-[1.45] text-[var(--chip-amber-ink)]">
            הזמנות מהאתר שניסיון התשלום בהן נכשל ועדיין לא שולמו. אפשר להתקשר לדייר ולהציע כרטיס אחר. הכרטיס לא חויב באף אחד מהניסיונות האלה.
          </p>
        </div>
      </header>
      <ul className="divide-y divide-[var(--chip-border)]">
        {rows.map((o) => <Row key={o.order_id} o={o} />)}
      </ul>
    </section>
  );
}
