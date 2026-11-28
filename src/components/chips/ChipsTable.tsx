'use client';

import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChipOrderRef, ChipWithHolder } from '@/lib/types/chips';
import { ChipOrderNotesText } from './ChipOrderNotes';
import { CHIP_STATUS_LABEL, CHIP_TYPE_LABEL, RESIDENT_ROLE_SHORT } from '@/lib/constants/chips';
import { resolveChipHolder } from '@/lib/chips/holder';
import { chipLeaseState, leaseDateLabel, leaseStateText, type ChipLeaseState } from '@/lib/chips/lease';

// The chips tab as a PLAIN, ORDERED table (28/11/2026, Ronen: "less tags and
// decoration, more order; no scrolling inside the table, ever"). One fact per
// column, right to left:
//   דירה · מחזיק הצ׳יפ · סוג מחזיק · מספר צ׳יפ · סוג צ׳יפ · צ׳יפים למחזיק ·
//   סטטוס · הונפק · סיום שכירות · הזמנה · מנפיק · הערות
// Only the status is a coloured tag; everything else is text, and no cell
// holds an icon but the notes' opener (the notes text itself).
//
// NO SCROLL BOX. Until 28/11/2026 the table sat in its own scroll box
// (overflow-x-auto — which makes overflow-y auto too) with a minimum width.
// Reproduced on order 1039's rows at 1280, 1440 and 1570px: the box was 1px
// taller inside than outside (scrollHeight 276 vs 275) — the enlarged hit area
// of the last row's order link (::after, 13px above and below) reached 1px
// under it — so on a screen with classic scrollbars (Windows) a scrollbar
// stood beside a table of three rows; headless browsers hide scrollbars, and
// the old check measured the width only. Now the table is part of the page:
// there is no scroll box at all, no hit area reaches out of its cell, every track is a share of the row with a floor of
// zero — minmax(0, fr), never a bare fr, whose floor is its content — so no
// value can push the row wider than the card, and a long value wraps (the
// notes: one line, cut with an ellipsis; a tap opens them in full). Where the
// card is narrower than the table needs (760px — a phone, a narrow window
// with the menu panel open) each chip is a simple card with the same facts in
// the same order. Both follow the card's width (a container query).

/** The tracks, in the order of the columns. Two have a floor of their own: the
 *  status tag (a single word in a pill) and the issue date (no break in it). */
const COLS =
  'grid-cols-[minmax(0,0.6fr)_minmax(0,1.5fr)_minmax(0,0.65fr)_minmax(0,0.9fr)_minmax(0,0.75fr)_minmax(0,0.6fr)_minmax(70px,0.8fr)_minmax(62px,0.75fr)_minmax(0,0.95fr)_minmax(0,0.55fr)_minmax(0,0.9fr)_minmax(0,1.6fr)]';

export type ChipSortKey = 'apartment' | 'holder' | 'issued' | 'lease';
export interface ChipSort { key: ChipSortKey; dir: 'asc' | 'desc' }

const HEAD = 'text-[12px] font-bold leading-[1.3] text-[var(--chip-ink-soft)] text-start';
const CELL = 'min-w-0 text-[13px] font-medium leading-[1.35] text-[var(--chip-ink)] [overflow-wrap:anywhere]';

const DATE = new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: '2-digit' });
function issuedLabel(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : DATE.format(d);
}

function Dash() {
  return <span className="text-[var(--chip-ink-ghost)]">—</span>;
}

/** The ONE coloured tag of the table. */
export function ChipStatusTag({ status }: { status: ChipWithHolder['status'] }) {
  const active = status === 'active';
  return (
    <span
      data-testid="chips-status-tag"
      className={cn(
        'inline-flex h-[22px] items-center whitespace-nowrap rounded-[6px] px-2 text-[11.5px] font-bold',
        active ? 'bg-[var(--chip-green-soft)] text-[var(--chip-green-ink)]' : 'bg-[var(--chip-red-soft)] text-[var(--chip-red-ink)]',
      )}
    >
      {CHIP_STATUS_LABEL[status]}
    </span>
  );
}

/** "סיום שכירות": the date, or what needs doing — coloured TEXT (amber / red),
 *  never a tag. The date stays under the words. */
export function ChipLeaseCell({ state }: { state: ChipLeaseState }) {
  if (state.kind === 'none') return <Dash />;
  const text = leaseStateText(state);
  const date = state.kind === 'soon' || state.kind === 'ended' ? leaseDateLabel(state.date) : null;
  return (
    <span className="flex min-w-0 flex-col" data-testid="chips-row-lease" data-lease={state.kind}>
      <span
        className={cn(
          'chip-num',
          state.kind === 'plain' && 'text-[var(--chip-ink)]',
          (state.kind === 'soon' || state.kind === 'missing') && 'font-bold text-amber-700',
          state.kind === 'ended' && 'font-bold text-red-700',
        )}
      >
        {text}
      </span>
      {date && <span className="chip-num text-[11.5px] text-[var(--chip-ink-soft)]">{date}</span>}
    </span>
  );
}

/** The order the chip was issued for — its number; for a viewer who may open
 *  windows, a link to the order's window (a delivered order lives on here). */
function OrderCell({ order, onOpen }: { order: ChipOrderRef | null | undefined; onOpen?: (order: ChipOrderRef) => void }) {
  if (!order) return <Dash />;
  if (!onOpen) {
    return <span className="chip-num" data-testid="chips-row-order-number">{order.order_number}</span>;
  }
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onOpen(order); }}
      title={`פתיחת חלון הזמנה ${order.order_number}`}
      aria-label={`פתיחת חלון הזמנה ${order.order_number}`}
      data-testid="chips-row-order-link"
      className="chip-num inline-flex min-h-11 cursor-pointer items-center rounded-[4px] font-bold text-[var(--chip-brand-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--chip-brand)]"
    >
      {order.order_number}
    </button>
  );
}

/** The holder's name (a button — the holder's own panel) and, quietly under it,
 *  the registry's name where it differs. */
function HolderCell({ chip, onHolderClick, nameClass }: { chip: ChipWithHolder; onHolderClick: (chip: ChipWithHolder) => void; nameClass: string }) {
  const holder = resolveChipHolder(chip);
  return (
    <span className="flex min-w-0 flex-col">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onHolderClick(chip); }}
        data-testid="chips-row-holder"
        className={cn('min-h-8 cursor-pointer self-start rounded-[4px] text-start font-bold text-[var(--chip-ink)] [overflow-wrap:anywhere] hover:text-[var(--chip-brand)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--chip-brand)]', nameClass)}
      >
        {holder.name}
      </button>
      {holder.registry_name && (
        <span className="text-[11.5px] font-medium text-[var(--chip-ink-soft)] [overflow-wrap:anywhere]" data-testid="chips-row-registry">
          במרשם: {holder.registry_name}
        </span>
      )}
    </span>
  );
}

function SortHead({
  label, sortKey, sort, onSort,
}: { label: string; sortKey: ChipSortKey; sort: ChipSort | null; onSort: (key: ChipSortKey) => void }) {
  const on = sort?.key === sortKey;
  const Icon = !on ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <span role="columnheader" aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="min-w-0">
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        data-testid={`chips-sort-${sortKey}`}
        className={cn(HEAD, 'inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-[4px] hover:text-[var(--chip-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--chip-brand)]', on && 'text-[var(--chip-ink)]')}
      >
        {label}
        <Icon className={cn('h-3.5 w-3.5 shrink-0', !on && 'opacity-40')} aria-hidden />
      </button>
    </span>
  );
}

function Head({ children }: { children: string }) {
  return <span role="columnheader" className={cn(HEAD, 'min-w-0')}>{children}</span>;
}

/** One chip as a card (a narrow card / a phone): the same facts, in the same
 *  order, label and value. */
function ChipCard({
  chip, lease, onRowClick, onHolderClick, onOrderOpen,
}: {
  chip: ChipWithHolder;
  lease: ChipLeaseState;
  onRowClick?: (chip: ChipWithHolder) => void;
  onHolderClick: (chip: ChipWithHolder) => void;
  onOrderOpen?: (order: ChipOrderRef) => void;
}) {
  const facts: { label: string; value: ReactNode }[] = [
    { label: 'דירה', value: <span className="chip-num">{chip.apartment_number}</span> },
    { label: 'מחזיק הצ׳יפ', value: <HolderCell chip={chip} onHolderClick={onHolderClick} nameClass="text-[14px]" /> },
    { label: 'סוג מחזיק', value: RESIDENT_ROLE_SHORT[chip.resident_role] ?? chip.resident_role },
    { label: 'מספר צ׳יפ', value: <span className="chip-num">{chip.chip_number}</span> },
    { label: 'סוג צ׳יפ', value: CHIP_TYPE_LABEL[chip.chip_type] },
    { label: 'צ׳יפים למחזיק', value: <span className="chip-num">{chip.holder_chip_count}</span> },
    { label: 'סטטוס', value: <ChipStatusTag status={chip.status} /> },
    { label: 'הונפק', value: <span className="chip-num">{issuedLabel(chip.issued_at)}</span> },
    { label: 'סיום שכירות', value: <ChipLeaseCell state={lease} /> },
    { label: 'הזמנה', value: <OrderCell order={chip.order_ref} onOpen={onOrderOpen} /> },
    { label: 'מנפיק', value: chip.issued_by_name || <Dash /> },
    {
      label: 'הערות',
      value: (chip.order_ref && <ChipOrderNotesText notes={chip.order_ref} testId="chips-card-notes" />) || <Dash />,
    },
  ];
  return (
    <div
      data-testid="chips-card"
      onClick={onRowClick ? () => onRowClick(chip) : undefined}
      className={cn(
        'rounded-[13px] border border-[var(--chip-border)] bg-[var(--chip-panel)] p-4',
        lease.kind === 'ended' && 'bg-red-50/80',
        onRowClick && 'cursor-pointer hover:bg-[var(--chip-hover)]',
      )}
    >
      <dl className="grid grid-cols-[minmax(84px,auto)_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
        {facts.map((f) => (
          <div key={f.label} className="contents">
            <dt className="text-[12px] font-bold text-[var(--chip-ink-soft)]">{f.label}</dt>
            <dd className={cn(CELL, 'flex min-h-6 items-center')}>{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ChipsTable({
  items,
  loading,
  searchTerm,
  today,
  sort,
  onSort,
  onRowClick,
  onHolderClick,
  onOrderOpen,
}: {
  /** The rows of THIS page, already filtered and sorted. */
  items: ChipWithHolder[];
  loading: boolean;
  /** Non-empty while a search is active — switches the empty state. */
  searchTerm: string;
  /** Today in Israel (YYYY-MM-DD) — what the lease cell counts from. */
  today: string;
  /** null = the server's order (newest issue first; while searching, the best
   *  match first). */
  sort: ChipSort | null;
  onSort: (key: ChipSortKey) => void;
  /** Row click → the issue window of the chip's apartment (the ONLY place chips
   *  are managed). Absent for view-only users: rows are then inert. */
  onRowClick?: (chip: ChipWithHolder) => void;
  /** Click on the holder NAME — opens the holder view (name → numbers). */
  onHolderClick: (chip: ChipWithHolder) => void;
  /** Click on a chip's order number — the order's window. Absent: the number
   *  is plain text (no chips:edit, as the rows). */
  onOrderOpen?: (order: ChipOrderRef) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-muted/60" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    // Search-empty is DISTINCT from table-empty (product spec).
    if (searchTerm) {
      return (
        <div className="flex flex-col items-center gap-3 p-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--chip-hover)] text-[var(--chip-ink-soft)]">
            <Search className="h-5 w-5" />
          </span>
          <p className="text-[15px] font-bold text-[var(--chip-ink)]">
            אין תוצאות עבור „{searchTerm}”
          </p>
          <p className="text-[13px] font-medium text-[var(--chip-ink-soft)]">
            נסה מספר דירה או שם — החיפוש מכסה מספרי צ׳יפ, דירות, שמות בעלי הצ׳יפ ושמות המרשם, מכל הסטטוסים
          </p>
        </div>
      );
    }
    return (
      <div className="p-12 text-center text-sm text-[var(--chip-ink-soft)]">
        אין צ׳יפים להצגה.
      </div>
    );
  }

  // The "issued" header shows the server's order as its own when no column was picked.
  const shownSort: ChipSort | null = sort ?? (searchTerm ? null : { key: 'issued', dir: 'desc' });
  const leases = items.map((c) => chipLeaseState(c, today));

  return (
    <div className="@container">
      {/* Table — from a 760px card */}
      <div role="table" aria-label="צ׳יפים" className="hidden @min-[760px]:block" data-testid="chips-table">
        <div role="row" className={cn('grid items-center gap-x-2 border-b border-[var(--chip-border)] bg-[var(--chip-panel-alt)] px-4 py-1', COLS)}>
          <SortHead label="דירה" sortKey="apartment" sort={shownSort} onSort={onSort} />
          <SortHead label="מחזיק הצ׳יפ" sortKey="holder" sort={shownSort} onSort={onSort} />
          <Head>סוג מחזיק</Head>
          <Head>מספר צ׳יפ</Head>
          <Head>סוג צ׳יפ</Head>
          <Head>צ׳יפים למחזיק</Head>
          <Head>סטטוס</Head>
          <SortHead label="הונפק" sortKey="issued" sort={shownSort} onSort={onSort} />
          <SortHead label="סיום שכירות" sortKey="lease" sort={shownSort} onSort={onSort} />
          <Head>הזמנה</Head>
          <Head>מנפיק</Head>
          <Head>הערות</Head>
        </div>

        {items.map((c, i) => {
          const lease = leases[i];
          return (
            <div
              key={c.id}
              role="row"
              data-testid="chips-row"
              data-lease={lease.kind}
              onClick={onRowClick ? () => onRowClick(c) : undefined}
              className={cn(
                'grid min-h-[52px] items-center gap-x-2 border-b border-[var(--chip-border)] px-4 py-1.5 transition-colors last:border-0',
                lease.kind === 'ended' && 'bg-red-50/80',
                onRowClick && (lease.kind === 'ended' ? 'cursor-pointer hover:bg-red-100/70' : 'cursor-pointer hover:bg-[var(--chip-hover)]'),
                COLS,
              )}
            >
              <span role="cell" className={cn(CELL, 'chip-num font-bold')}>{c.apartment_number}</span>
              <span role="cell" className={CELL}><HolderCell chip={c} onHolderClick={onHolderClick} nameClass="text-[13.5px]" /></span>
              <span role="cell" className={CELL}>{RESIDENT_ROLE_SHORT[c.resident_role] ?? c.resident_role}</span>
              <span role="cell" className={cn(CELL, 'chip-num')} data-testid="chips-row-number">{c.chip_number}</span>
              <span role="cell" className={CELL}>{CHIP_TYPE_LABEL[c.chip_type]}</span>
              <span role="cell" className={cn(CELL, 'chip-num')} data-testid="chips-row-count">{c.holder_chip_count}</span>
              <span role="cell" className={CELL}><ChipStatusTag status={c.status} /></span>
              <span role="cell" className={cn(CELL, 'chip-num text-[var(--chip-ink-muted)]')}>{issuedLabel(c.issued_at)}</span>
              <span role="cell" className={CELL}><ChipLeaseCell state={lease} /></span>
              <span role="cell" className={CELL}><OrderCell order={c.order_ref} onOpen={onOrderOpen} /></span>
              <span role="cell" className={cn(CELL, 'text-[var(--chip-ink-muted)]')}>{c.issued_by_name || <Dash />}</span>
              <span role="cell" className={cn(CELL, 'flex')} data-testid="chips-row-notes-cell">
                {(c.order_ref && <ChipOrderNotesText notes={c.order_ref} testId="chips-row-notes" />) || <Dash />}
              </span>
            </div>
          );
        })}
      </div>

      {/* Cards — a card narrower than 760px */}
      <div className="space-y-2 p-4 @min-[760px]:hidden" data-testid="chips-cards">
        {items.map((c, i) => (
          <ChipCard key={c.id} chip={c} lease={leases[i]} onRowClick={onRowClick} onHolderClick={onHolderClick} onOrderOpen={onOrderOpen} />
        ))}
      </div>
    </div>
  );
}
