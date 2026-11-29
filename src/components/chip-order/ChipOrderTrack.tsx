import 'server-only';
import { after } from 'next/server';
import { CalendarClock, CheckCircle2, FileText, MapPin, XCircle } from 'lucide-react';
import { env } from '@/env';
import { checkRateLimit } from '@/lib/auth/rateLimit';
import { lookupCardPayment, lookupConfigFor } from '@/lib/chipOrders/cardPayment';
import { afterOrderPaid, formatDueText } from '@/lib/chipOrders/notify';
import { getChipOrderSettings } from '@/lib/db/appSettings';
import type { TrackView } from '@/lib/db/chipOrders';
import { CHIP_ORDER_REFUND_LABEL, type ChipOrderStatus } from '@/lib/chipOrders/model';
import { ChipOrderShell } from '@/components/chip-order/ChipOrderShell';
import { ChipOrderStatusPill } from '@/components/chips/ChipOrderStatusPill';
import { TrackAutoRefresh } from '@/components/chip-order/TrackAutoRefresh';
import { cn } from '@/lib/utils';

// The PUBLIC tracking page of a chip order — ONE page behind two addresses
// (29/11/2026):
//   · /t/<short code>              — the link of every message since then;
//   · /chip-order/track/<token>    — the long link of the messages sent before
//                                    (and where a payment page returns to).
// Each route finds the order its own way and hands it here; the page shows
// the status, the due date, the pickup details and — once Morning issued it
// (26/11/2026) — the link to the order's invoice / receipt ONLY: no name,
// phone, apartment or amount.

// Three steps since 13/11/2026 — there is no approval step any more; a legacy
// 'approved' row reads as paid.
const STEPS: { status: ChipOrderStatus; label: string }[] = [
  { status: 'paid', label: 'שולם' },
  { status: 'ready', label: 'מוכן לאיסוף' },
  { status: 'collected', label: 'נאסף' },
];
const RANK: Record<ChipOrderStatus, number> = { pending_payment: -1, paid: 0, approved: 0, ready: 1, collected: 2, rejected: -1 };

export async function ChipOrderTrack({
  view: found, reload, paid, cancelled,
}: {
  /** The order, as the route found it. */
  view: TrackView;
  /** Reads the same order again, the route's own way (after a re-check with PayPlus). */
  reload: () => Promise<TrackView | null>;
  /** ?paid=1 / ?cancelled=1 — where a payment page sends the customer back. */
  paid: boolean;
  cancelled: boolean;
}) {
  let view = found;
  // An order that still waits for payment but had a card payment session:
  // PayPlus's callback may have been lost (the customer closed the page). Ask
  // PayPlus about the order's own sessions — the same lookup the order page
  // runs — at most once per 15 seconds per order.
  if (view.status === 'pending_payment' && view.card_env) {
    const slot = await checkRateLimit(`chip-order:reconcile:${view.id}`, { max: 1, windowSec: 15 });
    const cfg = lookupConfigFor(view.card_env);
    if (slot.allowed && cfg) {
      const result = await lookupCardPayment(cfg, { id: view.id, order_number: view.order_number }, 8, 48 * 60).catch(() => null);
      if (result?.kind === 'paid') {
        const orderId = result.orderId;
        if (result.transitioned) after(() => afterOrderPaid(orderId));
        view = (await reload()) ?? view;
      }
    }
  }
  const settings = view.status === 'ready' ? await getChipOrderSettings() : null;
  const support = {
    supportPhone: env.NEXT_PUBLIC_PORTAL_SUPPORT_PHONE ?? null,
    supportEmail: env.NEXT_PUBLIC_PORTAL_SUPPORT_EMAIL ?? null,
  };
  const rank = RANK[view.status];

  return (
    <ChipOrderShell subtitle={`מעקב הזמנה ${view.order_number}`} {...support}>
      <TrackAutoRefresh waitingForPayment={view.status === 'pending_payment' && paid} />
      <section data-testid="chip-order-track" className="flex flex-col gap-5 rounded-[16px] border border-[var(--chip-border)] bg-[var(--chip-panel)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[19px] font-extrabold">הזמנה {view.order_number}</h2>
          <ChipOrderStatusPill status={view.status} />
        </div>

        {view.status === 'pending_payment' && (
          <p className="rounded-[11px] border border-[var(--chip-amber-border)] bg-[var(--chip-amber-soft)] p-4 text-[14px] font-semibold text-[var(--chip-amber-ink)]">
            {cancelled
              ? 'התשלום בוטל. ההזמנה לא נקלטה — אפשר להזמין מחדש.'
              : paid
                ? 'התשלום מתקבל — הדף יתעדכן מעצמו בעוד רגע.'
                : 'ההזמנה עדיין לא שולמה.'}
          </p>
        )}

        {rank >= 0 && (
          <ol className="grid grid-cols-3 gap-2" aria-label="שלבי ההזמנה">
            {STEPS.map((s, i) => (
              <li key={s.status} className="flex flex-col items-center gap-1.5 text-center">
                <span className={cn(
                  'grid h-9 w-9 place-items-center rounded-full border-2 text-[13px] font-bold',
                  i <= rank ? 'border-[var(--chip-green)] bg-[var(--chip-green)] text-white' : 'border-[var(--chip-border-strong)] text-[var(--chip-ink-soft)]',
                )}>
                  {i <= rank ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
                </span>
                <span className={cn('text-[12.5px] font-bold', i <= rank ? 'text-[var(--chip-ink)]' : 'text-[var(--chip-ink-soft)]')}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}

        {(view.status === 'paid' || view.status === 'approved') && view.due_at && (
          <p className="flex items-start gap-2 text-[14.5px] font-semibold">
            <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--chip-brand)]" />
            מועד היעד להכנה: {formatDueText(view.due_at)}
          </p>
        )}

        {view.status === 'ready' && (
          <p className="flex items-start gap-2 text-[14.5px] font-semibold">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--chip-green)]" />
            {settings?.pickupText.trim() ? `מקום ושעות האיסוף: ${settings.pickupText.trim()}` : 'הצ׳יפים מוכנים לאיסוף במשרד חברת הניהול.'}
          </p>
        )}

        {view.invoice_url && /^https:\/\//.test(view.invoice_url) && view.status !== 'pending_payment' && (
          <p className="flex items-start gap-2 text-[14.5px] font-semibold" data-testid="chip-order-track-document">
            <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[var(--chip-brand)]" />
            <a href={view.invoice_url} target="_blank" rel="noopener noreferrer" className="text-[var(--chip-brand)] underline underline-offset-2">
              החשבונית / הקבלה של ההזמנה
            </a>
          </p>
        )}

        {view.status === 'rejected' && (
          <div className="flex items-start gap-2 rounded-[11px] border border-[var(--chip-red-border)] bg-[var(--chip-red-soft)] p-4 text-[14px] font-semibold text-[var(--chip-red-ink)]">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p>ההזמנה נדחתה{view.reject_reason ? `: ${view.reject_reason}` : '.'}</p>
              {view.refund_status && <p className="mt-1">מצב הזיכוי: {CHIP_ORDER_REFUND_LABEL[view.refund_status]}</p>}
            </div>
          </div>
        )}
      </section>
    </ChipOrderShell>
  );
}
