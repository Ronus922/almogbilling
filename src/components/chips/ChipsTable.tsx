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
//
// EVERY VALUE UNDER ITS OWN HEADER (29/11/2026, Ronen — order 1042: the chip
// numbers 100 / 200 stood beside "כרטיס", and "חסר תאריך" beside the order
// number). The header row and every chip row are grids of the SAME tracks,
// with the same side padding, so the cells were always under their headers —
// but what they held was not: `.chip-num` (the numbers' font) also sets
// direction: ltr, and it was put on the CELL itself, a block box as wide as
// its column, so a number, a date and the lease words were pushed to the far
// (left) edge of their column, next to the column after it. Now every cell is
// a right-to-left box that starts at the header's own edge, and `.chip-num`
// is only ever an INLINE run inside it (a number reads left to right, and
// begins where the header's text begins). Hebrew words never take the
// numbers' font. e2e/chip-table-columns.spec.ts measures, for every column,
// the start edge of the header's text against the start edge of what each
// row holds under it.

/** The tracks, in the order of the columns. Three have a floor of their own:
 *  the status tag (a single word in a pill), the issue date and the lease end
 *  date (no break in a date — "10.12.2026" is 78px in the numbers' font; until
 *  29/11/2026 its last digit dropped to a second line at 1280px). */
const COLS =
  'grid-cols-[minmax(0,0.6fr)_minmax(0,1.5fr)_minmax(0,0.65fr)_minmax(0,0.9fr)_minmax(0,0.75fr)_minmax(0,0.6fr)_minmax(70px,0.8fr)_minmax(62px,0.75fr)_minmax(84px,0.95fr)_minmax(0,0.55fr)_minmax(0,0.9fr)_minmax(0,1.6fr)]';

export type ChipSortKey = 'apartment' | 'holder' | 'issued' | 'lease';
export interface ChipSort { key: ChipSortKey; dir: 'asc' | 'desc' }

const HEAD = 'text-[12px] font-bold leading-[1.3] text-[var(--chip-ink-soft)] text-start';
const CELL = 'min-w-0 text-start text-[13px] font-medium leading-[1.35] text-[var(--chip-ink)] [overflow-wrap:anywhere]';

/** The columns, in order — the key each header and each cell carries
 *  (data-col), so a value can be matched to its header. */
type ColKey = 'apartment' | 'holder' | 'role' | 'number' | 'type' | 'count' | 'status' | 'issued' | 'lease' | 'order' | 'issuer' | 'notes';

/** A number or a date: an inline left-to-right run in the numbers' font. */
function Num({ children, className, testId }: { children: ReactNode; className?: string; testId?: string }) {
  return <span className={cn('chip-num', className)} data-testid={testId}>{children}</span>;
}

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
 *  never a tag. The date stays under the words. The words are in the row's own
 *  font, size and weight (29/11/2026, Ronen: "חסר תאריך" as the rest of the
 *  row, only the colour differs) — they are Hebrew, so they never take the
 *  numbers' font; a date does. Both lines start at the cell's start edge. */
export function ChipLeaseCell({ state }: { state: ChipLeaseState }) {
  if (state.kind === 'none') return <Dash />;
  const text = leaseStateText(state);
  const date = state.kind === 'soon' || state.kind === 'ended' ? leaseDateLabel(state.date) : null;
  return (
    <span className="flex min-w-0 flex-col items-start" data-testid="chips-row-lease" data-lease={state.kind}>
      {/* Each line is a right-to-left box of its own; the date is an inline
          run inside it — a flex item that IS the date would be a left-to-right
          block again, and a wrapped date would start at the far edge. */}
      {state.kind === 'plain' ? (
        <span><Num className="whitespace-nowrap">{text}</Num></span>
      ) : (
        <span
          data-testid="chips-row-lease-text"
          className={cn(
            (state.kind === 'soon' || state.kind === 'missing') && 'text-amber-700',
            state.kind === 'ended' && 'text-red-700',
          )}
        >
          {text}
        </span>
      )}
      {date && <span className="text-[11.5px] text-[var(--chip-ink-soft)]"><Num className="whitespace-nowrap">{date}</Num></span>}
    </span>
  );
}

/** The order the chip was issued for — its number; for a viewer who may open
 *  windows, a link to the order's window (a delivered order lives on here). */
function OrderCell({ order, onOpen }: { order: ChipOrderRef | null | undefined; onOpen?: (order: ChipOrderRef) => void }) {
  if (!order) return <Dash />;
  if (!onOpen) {
    return <Num testId="chips-row-order-number">{order.order_number}</Num>;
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
  label, sortKey, col, sort, onSort,
}: { label: string; sortKey: ChipSortKey; col: ColKey; sort: ChipSort | null; onSort: (key: ChipSortKey) => void }) {
  const on = sort?.key === sortKey;
  const Icon = !on ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <span role="columnheader" data-col={col} aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="min-w-0 text-start">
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

function Head({ col, children }: { col: ColKey; children: string }) {
  return <span role="columnheader" data-col={col} className={cn(HEAD, 'min-w-0')}>{children}</span>;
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
    { label: 'דירה', value: <Num>{chip.apartment_number}</Num> },
    { label: 'מחזיק הצ׳יפ', value: <HolderCell chip={chip} onHolderClick={onHolderClick} nameClass="text-[14px]" /> },
    { label: 'סוג מחזיק', value: RESIDENT_ROLE_SHORT[chip.resident_role] ?? chip.resident_role },
    { label: 'מספר צ׳יפ', value: <Num>{chip.chip_number}</Num> },
    { label: 'סוג צ׳יפ', value: CHIP_TYPE_LABEL[chip.chip_type] },
    { label: 'צ׳יפים למחזיק', value: <Num>{chip.holder_chip_count}</Num> },
    { label: 'סטטוס', value: <ChipStatusTag status={chip.status} /> },
    { label: 'הונפק', value: <Num>{issuedLabel(chip.issued_at)}</Num> },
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
            <dt className="text-start text-[12px] font-bold text-[var(--chip-ink-soft)]">{f.label}</dt>
            {/* The value sits in a right-to-left box of its own: a number that
                were the flex item itself would be a left-to-right block, and a
                long one that wraps would start at the far edge. */}
            <dd className={cn(CELL, 'flex min-h-6 items-center justify-start')} data-testid="chips-card-value"><span className="min-w-0">{f.value}</span></dd>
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
        <div role="row" data-testid="chips-head" className={cn('grid items-center gap-x-2 border-b border-[var(--chip-border)] bg-[var(--chip-panel-alt)] px-4 py-1', COLS)}>
          <SortHead label="דירה" sortKey="apartment" col="apartment" sort={shownSort} onSort={onSort} />
          <SortHead label="מחזיק הצ׳יפ" sortKey="holder" col="holder" sort={shownSort} onSort={onSort} />
          <Head col="role">סוג מחזיק</Head>
          <Head col="number">מספר צ׳יפ</Head>
          <Head col="type">סוג צ׳יפ</Head>
          <Head col="count">צ׳יפים למחזיק</Head>
          <Head col="status">סטטוס</Head>
          <SortHead label="הונפק" sortKey="issued" col="issued" sort={shownSort} onSort={onSort} />
          <SortHead label="סיום שכירות" sortKey="lease" col="lease" sort={shownSort} onSort={onSort} />
          <Head col="order">הזמנה</Head>
          <Head col="issuer">מנפיק</Head>
          <Head col="notes">הערות</Head>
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
              <span role="cell" data-col="apartment" className={cn(CELL, 'font-bold')}><Num>{c.apartment_number}</Num></span>
              <span role="cell" data-col="holder" className={CELL}><HolderCell chip={c} onHolderClick={onHolderClick} nameClass="text-[13.5px]" /></span>
              <span role="cell" data-col="role" className={CELL}>{RESIDENT_ROLE_SHORT[c.resident_role] ?? c.resident_role}</span>
              <span role="cell" data-col="number" className={CELL} data-testid="chips-row-number"><Num>{c.chip_number}</Num></span>
              <span role="cell" data-col="type" className={CELL}>{CHIP_TYPE_LABEL[c.chip_type]}</span>
              <span role="cell" data-col="count" className={CELL} data-testid="chips-row-count"><Num>{c.holder_chip_count}</Num></span>
              <span role="cell" data-col="status" className={CELL}><ChipStatusTag status={c.status} /></span>
              <span role="cell" data-col="issued" className={cn(CELL, 'text-[var(--chip-ink-muted)]')}><Num>{issuedLabel(c.issued_at)}</Num></span>
              <span role="cell" data-col="lease" className={CELL}><ChipLeaseCell state={lease} /></span>
              <span role="cell" data-col="order" className={CELL}><OrderCell order={c.order_ref} onOpen={onOrderOpen} /></span>
              <span role="cell" data-col="issuer" className={cn(CELL, 'text-[var(--chip-ink-muted)]')}>{c.issued_by_name || <Dash />}</span>
              <span role="cell" data-col="notes" className={cn(CELL, 'flex')} data-testid="chips-row-notes-cell">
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
