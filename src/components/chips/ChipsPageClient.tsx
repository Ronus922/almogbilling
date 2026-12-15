'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ClipboardPlus, Info, KeyRound, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { Chip, ChipOrderRef, ChipWithHolder, ChipsKpis, ChipTab } from '@/lib/types/chips';
import { resolveChipHolder } from '@/lib/chips/holder';
import { chipLeaseState, israelToday } from '@/lib/chips/lease';
import { Pagination } from '@/components/ui/pagination';
import { ChipsKpiRow } from './ChipsKpiRow';
import { ChipsTable, type ChipSort, type ChipSortKey } from './ChipsTable';
import { IssueChipSheet } from './IssueChipSheet';
import { StaffOrderSheet } from './StaffOrderSheet';
import { ChipHolderPanel, type HolderRef } from './ChipHolderPanel';
import { ChipOrdersPanel } from './ChipOrdersPanel';
import { ChipPaymentFailures } from './ChipPaymentFailures';
import { ChipListExports } from './ChipListExports';
import { CHIPS_SEARCH_INPUT, ChipsToolbar } from './ChipsToolbar';
import { CHIPS_EXPORT } from '@/lib/chips/exportColumns';
import type { ChipFailedPaymentRow, ChipOrderRow } from '@/lib/chipOrders/model';
import { chipOrderRowPhone, countOpenChipOrderRows } from '@/lib/chipOrders/orderRows';

// List filter tabs — labels per the chips product spec (ChipTab values).
// "שכירות מסתיימת" (28/11/2026): active renter chips whose lease ends within
// 30 days, has ended, or has no date — with their count on the button.
const TABS: { value: ChipTab; label: string }[] = [
  { value: 'all', label: 'הכל' },
  { value: 'active', label: 'פעילים' },
  { value: 'inactive', label: 'לא פעילים' },
  { value: 'app', label: 'אפליקציה' },
  { value: 'lease', label: 'שכירות מסתיימת' },
];

/** 50 rows a page (28/11/2026, Ronen) — the search, the filters, the sort and
 *  the three files work on the WHOLE result; the pager only shows a slice. */
const PAGE_SIZE = 50;

const byText = new Intl.Collator('he', { numeric: true, sensitivity: 'base' });

/** The order a header click asks for. Ties keep the newest issue first. */
function sortChips(items: ChipWithHolder[], sort: ChipSort, today: string): ChipWithHolder[] {
  const dir = sort.dir === 'asc' ? 1 : -1;
  const issued = (a: ChipWithHolder, b: ChipWithHolder) => b.issued_at.localeCompare(a.issued_at);
  const leaseKey = (c: ChipWithHolder) => {
    const st = chipLeaseState(c, today);
    // A renter with no date is the most urgent; no lease at all goes last.
    return st.kind === 'missing' ? '0000-00-00' : c.lease_end_date ?? null;
  };
  return [...items].sort((a, b) => {
    let d = 0;
    if (sort.key === 'apartment') d = byText.compare(a.apartment_number, b.apartment_number) * dir;
    else if (sort.key === 'holder') d = byText.compare(resolveChipHolder(a).name, resolveChipHolder(b).name) * dir;
    else if (sort.key === 'issued') d = a.issued_at.localeCompare(b.issued_at) * dir;
    else {
      const ka = leaseKey(a);
      const kb = leaseKey(b);
      if (ka === null || kb === null) d = ka === kb ? 0 : ka === null ? 1 : -1; // no lease — last, both ways
      else d = ka.localeCompare(kb) * dir;
    }
    return d !== 0 ? d : issued(a, b);
  });
}

/** Prefill for the issue sheet — every chip click in the app opens the window
 *  of THAT chip's apartment (the only place chips are managed). */
type IssueInitial = {
  contactId: string;
  apartmentNumber: string;
  residentRole?: string | null;
  holderName?: string | null;
  holderPhone?: string | null;
  /** Chip orders (13/11/2026): opened from an Orders-tab row — its line. */
  orderItemId?: string | null;
} | null;

/** The toast of a link (a bell notification) to a chip that no longer exists. */
export const CHIP_LINK_GONE = 'הצ׳יפ שההתראה מפנה אליו כבר לא קיים במערכת';

function issueInitialFromChip(chip: Chip): IssueInitial {
  return {
    contactId: chip.contact_id,
    apartmentNumber: chip.apartment_number,
    residentRole: chip.resident_role,
    holderName: chip.holder_name,
    holderPhone: chip.holder_phone,
  };
}

/** Holder identity of one chip — (contact_id, role, the name on the chip). */
function holderRefFromChip(chip: ChipWithHolder): HolderRef {
  const holder = resolveChipHolder(chip);
  return {
    contactId: chip.contact_id,
    role: chip.resident_role,
    holderName: chip.holder_name?.trim() || null,
    displayName: holder.name,
    apartmentNumber: chip.apartment_number,
    phone: holder.phone,
  };
}

export function ChipsPageClient({
  canViewChips = true,
  canEdit,
  canSeeOrders,
  canManageOrders = false,
  canEditOrders = false,
  canCreateOrders = false,
  canWriteContacts = false,
  canAdminOrders = false,
  canCloseByHand = false,
}: {
  /** chips:view — the chips tab, its KPIs and its table. False for a clerk
   *  who holds only chips_orders_create (15/12/2026): the page is the Orders
   *  list and "הזמנה חדשה", nothing else. */
  canViewChips?: boolean;
  canEdit: boolean;
  /** The Orders list: chips_orders_manage:view, or chips_orders_create:view
   *  (15/12/2026). Absent = canManageOrders, as before. */
  canSeeOrders?: boolean;
  /** chips_orders_manage:view — shows the "הזמנות" view (12/11/2026). Without
   *  it the page is exactly what it was before chip orders existed. */
  canManageOrders?: boolean;
  /** "הזמנה חדשה" (15/12/2026): chips_orders_manage:edit or chips_orders_create:edit. */
  canCreateOrders?: boolean;
  canEditOrders?: boolean;
  /** contacts:edit — "עדכן בכרטיס הדייר" in the orderer's holder block. */
  canWriteContacts?: boolean;
  /** Admin / super admin, by role — in an order's window: "בטל הזמנת קבלה",
   *  "זיכוי" and "הפק חשבונית שוב" (each route asks again: requireAdmin). */
  canAdminOrders?: boolean;
  /** Super admin, by role — "סגירה ידנית" of a stuck "ביטול וזיכוי"
   *  (27/11/2026; the route asks again). */
  canCloseByHand?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // ── Chip orders view (/chips?view=orders) ────────────────────────────────
  const seeOrders = canSeeOrders ?? canManageOrders;
  // "הזמנה חדשה" (15/12/2026) — mounted anew on every open (`staffOrderSeq`),
  // so the form always starts empty.
  const [staffOrderOpen, setStaffOrderOpen] = useState(false);
  const [staffOrderSeq, setStaffOrderSeq] = useState(0);
  const [view, setView] = useState<'chips' | 'orders'>(
    !canViewChips ? 'orders' : seeOrders && searchParams.get('view') === 'orders' ? 'orders' : 'chips',
  );
  const [orders, setOrders] = useState<ChipOrderRow[]>([]);
  /** Web orders still waiting for payment after a failed card attempt (02/12/2026). */
  const [failedPayments, setFailedPayments] = useState<ChipFailedPaymentRow[]>([]);
  const [unfinishedTests, setUnfinishedTests] = useState(0);
  // Morning has a key (26/11/2026): a queued invoice is "בהפקה", not
  // "ממתינה לחיבור מורנינג".
  const [documentsConnected, setDocumentsConnected] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  // The loading skeleton is for the FIRST load only. Every later load — after a
  // quick status button of a row, after an action in the issue window — swaps
  // the rows in place, with no flash of an empty table.
  const ordersLoaded = useRef(false);
  // The rows are reloaded after every change, and two changes may follow each
  // other closely (a chip switched, then "מוכן לאיסוף"): only the newest answer
  // may land, or an older one would draw a ready order as still being assigned.
  const ordersSeq = useRef(0);

  const fetchOrders = useCallback(async () => {
    if (!seeOrders) return;
    const mine = ++ordersSeq.current;
    if (!ordersLoaded.current) setOrdersLoading(true);
    try {
      const res = await fetch('/api/chip-orders', { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        items?: ChipOrderRow[]; unfinishedTestOrders?: number; documentsConnected?: boolean; failedPayments?: ChipFailedPaymentRow[];
      };
      if (ordersSeq.current !== mine) return;
      // `people` and `line_total` joined the rows on 24/11/2026. A tab left open
      // across a rollback to an older build gets rows without them — the search
      // and the Excel file must not break on that. (The payment and invoice
      // fields of 26/11/2026 are optional: a row without them shows "—".)
      const rows = Array.isArray(data.items) ? data.items : [];
      setOrders(rows.map((r) => ({ ...r, people: Array.isArray(r.people) ? r.people : [], line_total: Number(r.line_total ?? 0) })));
      setUnfinishedTests(typeof data.unfinishedTestOrders === 'number' ? data.unfinishedTestOrders : 0);
      setDocumentsConnected(data.documentsConnected === true);
      // Absent from an older build's answer (a tab left open across a rollback).
      setFailedPayments(Array.isArray(data.failedPayments) ? data.failedPayments : []);
      ordersLoaded.current = true;
    } catch (err) {
      if (ordersSeq.current === mine) toast.error(`טעינת ההזמנות נכשלה: ${(err as Error).message}`);
    } finally {
      if (ordersSeq.current === mine) setOrdersLoading(false);
    }
  }, [seeOrders]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  // Open rows (one per apartment of an open order); test orders are never
  // counted (13/11/2026), and neither is a reception order — it is collected
  // the moment it is made, so nothing waits on it (25/11/2026).
  const openOrdersInProgress = countOpenChipOrderRows(orders);

  function switchView(next: 'chips' | 'orders') {
    setView(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'orders') params.set('view', 'orders');
    else params.delete('view');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  /** An Orders-tab row opens the EXISTING issue window on its apartment
   *  (13/11/2026) — the window finds or prefills the orderer's block. */
  function openOrderRow(row: ChipOrderRow) {
    openIssueSheet({
      contactId: row.contact_id,
      apartmentNumber: row.apartment_number,
      holderName: row.full_name,
      holderPhone: chipOrderRowPhone(row) || null,
      orderItemId: row.item_id,
    });
  }

  /** A chip's order number in the chips tab (27/11/2026) — the same window an
   *  Orders-tab row opens; a delivered order is reached this way. */
  function openChipOrder(ref: ChipOrderRef) {
    openIssueSheet({
      contactId: ref.contact_id,
      apartmentNumber: ref.apartment_number,
      holderName: ref.full_name,
      holderPhone: chipOrderRowPhone(ref) || null,
      orderItemId: ref.item_id,
    });
  }

  const [items, setItems] = useState<ChipWithHolder[]>([]);
  const [kpis, setKpis] = useState<ChipsKpis | null>(null);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<ChipTab>('all');
  const [search, setSearch] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');

  // One apartment (28/11/2026): the bell of a renter's lease links to
  // /chips?apartment=<n> — the tab narrowed to that apartment's chips.
  const apartmentParam = searchParams.get('apartment')?.trim() || null;
  const [apartmentFilter, setApartmentFilter] = useState<string | null>(apartmentParam);
  // A new link while the page is open (the bell again): adjust during render,
  // as React recommends for state that follows a prop.
  const [seenApartmentParam, setSeenApartmentParam] = useState(apartmentParam);
  if (apartmentParam !== seenApartmentParam) {
    setSeenApartmentParam(apartmentParam);
    if (apartmentParam) {
      setApartmentFilter(apartmentParam);
      setTab('all');
      setSearch('');
      setView('chips');
    }
  }
  function clearApartmentFilter() {
    setApartmentFilter(null);
    if (searchParams.get('apartment')) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('apartment');
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  }

  // Sort (a header click) and page. null = the server's order: newest issue
  // first, or, while searching, the best match first.
  const [sort, setSort] = useState<ChipSort | null>(null);

  // Panels: the issue window (all chip management) + the read-only holder view
  const [holderPanel, setHolderPanel] = useState<HolderRef | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueInitial, setIssueInitial] = useState<IssueInitial>(null);

  // Partial-registry banner — starts hidden so SSR markup matches, then reveals
  // on mount unless previously dismissed (localStorage flag).
  const [bannerVisible, setBannerVisible] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem('chips_registry_banner_dismissed') !== '1') {
        setBannerVisible(true);
      }
    } catch {
      // Storage blocked — keep the banner hidden for this visit.
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerVisible(false);
    try {
      window.localStorage.setItem('chips_registry_banner_dismissed', '1');
    } catch {
      // Storage blocked — dismissal holds for this session only.
    }
  }, []);

  // Debounce the free-text search (300ms). Tab changes refetch immediately.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchChips = useCallback(async () => {
    // A clerk with the Orders list only (15/12/2026) reads no chip.
    if (!canViewChips) { setLoading(false); return; }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (tab !== 'all') params.set('tab', tab);
      if (debouncedQ) params.set('q', debouncedQ);
      const qs = params.toString();
      const res = await fetch(qs ? `/api/chips?${qs}` : '/api/chips', {
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { items?: ChipWithHolder[] };
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      toast.error(`טעינת הצ׳יפים נכשלה: ${(err as Error).message}`);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedQ, canViewChips]);

  const fetchKpis = useCallback(async () => {
    if (!canViewChips) return;
    try {
      const res = await fetch('/api/chips/kpis', { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { kpis?: ChipsKpis };
      if (data.kpis) setKpis(data.kpis);
    } catch (err) {
      toast.error(`טעינת הנתונים נכשלה: ${(err as Error).message}`);
    }
  }, [canViewChips]);

  useEffect(() => {
    void fetchChips();
  }, [fetchChips]);

  useEffect(() => {
    void fetchKpis();
  }, [fetchKpis]);

  const refetchAll = useCallback(() => {
    void fetchChips();
    void fetchKpis();
  }, [fetchChips, fetchKpis]);

  function openIssueSheet(initial: IssueInitial) {
    setIssueInitial(initial);
    setIssueOpen(true);
  }

  // Deep link: ?chip=<id> (the notifications' actionUrl) resolves the chip and
  // opens the issue window of ITS apartment on mount. Editors only — the
  // window has no read-only mode and every action in it needs chips:edit.
  useEffect(() => {
    const id = searchParams.get('chip');
    if (!id || !canEdit) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/chips/${id}`, { credentials: 'include' });
        const data = (await res.json().catch(() => ({}))) as { chip?: ChipWithHolder; error?: string };
        // A notification may point to a chip that was deleted since (27/11/2026:
        // the toast said "not_found", the server's code, in English).
        if (res.status === 404 || data.error === 'not_found') throw new Error(CHIP_LINK_GONE);
        if (!res.ok || !data.chip) throw new Error(data.error ?? 'טעינת הצ׳יפ נכשלה');
        if (!cancelled) openIssueSheet(issueInitialFromChip(data.chip));
      } catch (e) {
        if (!cancelled) toast.error((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Closing the window clears ?chip= (keeps other params) so a refresh doesn't reopen it.
  const clearChipParam = useCallback(() => {
    if (searchParams.get('chip')) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('chip');
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  }, [router, pathname, searchParams]);

  // Israel's date when the rows arrived — what the lease cells count from.
  const today = useMemo(() => israelToday(), [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const visibleItems = useMemo(() => {
    const rows = apartmentFilter ? items.filter((c) => c.apartment_number.trim() === apartmentFilter) : items;
    return sort ? sortChips(rows, sort, today) : rows;
  }, [items, apartmentFilter, sort, today]);
  // The page belongs to one search, filter and order: any change of them
  // starts again from the first page.
  const pageKey = JSON.stringify([tab, debouncedQ, apartmentFilter, sort]);
  const [pageAt, setPageAt] = useState<{ key: string; page: number }>({ key: pageKey, page: 1 });
  const page = pageAt.key === pageKey ? pageAt.page : 1;
  const setPage = (p: number) => setPageAt({ key: pageKey, page: p });
  const pageCount = Math.max(1, Math.ceil(visibleItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = useMemo(
    () => visibleItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [visibleItems, currentPage],
  );

  function toggleSort(key: ChipSortKey) {
    setSort((cur) => {
      const shown = cur ?? (debouncedQ ? null : { key: 'issued' as const, dir: 'desc' as const });
      if (shown?.key === key) return { key, dir: shown.dir === 'asc' ? 'desc' : 'asc' };
      // Dates open newest first; names and apartments from the start.
      return { key, dir: key === 'issued' ? 'desc' : 'asc' };
    });
  }

  // What narrowed the list, in words — printed under the title of the print
  // view and of the PDF file. A search runs over every status (the server
  // skips the status tab while searching), so the two never appear together.
  const exportFilter = [
    ...(debouncedQ
      ? [`חיפוש: „${debouncedQ}” (בכל הסטטוסים)`]
      : tab !== 'all' ? [`סינון: ${TABS.find((t) => t.value === tab)?.label ?? ''}`] : []),
    ...(apartmentFilter ? [`דירה ${apartmentFilter}`] : []),
  ];

  return (
    <div className="chips-skin space-y-6">
      {/* Top bar — structure §28.9, chips-skin tones (ref) */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-[13px]">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-[var(--chip-brand-soft)] text-[var(--chip-brand)]">
            <KeyRound className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-[27px] font-black tracking-[-0.02em] text-[var(--chip-ink)]">
              צ׳יפי כניסה
            </h1>
            <p className="text-[13.5px] font-medium text-[var(--chip-ink-soft)]">
              ניהול צ׳יפי הכניסה לבניין
              {kpis ? ` · ${kpis.active} פעילים` : ''}
            </p>
          </div>
        </div>

        {(canEdit || canCreateOrders) && (
          <div className="flex flex-wrap items-center gap-2">
            {/* "הזמנה חדשה" (15/12/2026) — an order a resident already paid,
                its chips issued later from the Orders list. */}
            {canCreateOrders && (
              <Button
                type="button"
                variant="outline"
                onClick={() => { setStaffOrderSeq((s) => s + 1); setStaffOrderOpen(true); }}
                data-testid="staff-order-open"
                className="h-[46px] gap-2 rounded-[11px] border-[1.5px] border-[var(--chip-border)] bg-[var(--chip-panel)] px-[22px] text-[15px] font-bold text-[var(--chip-ink)] hover:bg-[var(--chip-hover)]"
              >
                <ClipboardPlus className="h-[17px] w-[17px]" strokeWidth={2.1} />
                הזמנה חדשה
              </Button>
            )}
            {canEdit && (
              <Button
                type="button"
                onClick={() => openIssueSheet(null)}
                className="h-[46px] gap-2 rounded-[11px] bg-[var(--chip-brand)] px-[26px] text-[15px] font-bold text-white hover:bg-[var(--chip-brand-hover)]"
              >
                <Plus className="h-[17px] w-[17px]" strokeWidth={2.3} />
                הנפק צ׳יפ
              </Button>
            )}
          </div>
        )}
      </div>

      {/* View switch — only with the Orders list; without it nothing changes. A
          clerk with the Orders list only (15/12/2026) gets its one tab — with
          the counter of what waits (B6). */}
      {seeOrders && (
        <div role="tablist" aria-label="תצוגה" className="flex flex-wrap items-center gap-2">
          {([
            ...(canViewChips ? [{ value: 'chips', label: 'צ׳יפים' }] as const : []),
            { value: 'orders', label: 'הזמנות' },
          ] as const).map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={view === t.value}
              onClick={() => switchView(t.value)}
              className={cn(
                'inline-flex h-11 cursor-pointer items-center gap-2 rounded-[11px] px-5 text-[14px] transition-colors',
                view === t.value
                  ? 'bg-[var(--chip-ink)] font-bold text-white'
                  : 'border-[1.5px] border-[var(--chip-border)] bg-[var(--chip-panel)] font-semibold text-[var(--chip-ink-muted)] hover:bg-[var(--chip-hover)]',
              )}
            >
              {t.label}
              {t.value === 'orders' && openOrdersInProgress > 0 && (
                <span className="chip-num inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[var(--chip-brand)] px-1.5 text-[11.5px] font-bold text-white">
                  {openOrdersInProgress}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {view === 'orders' && <ChipPaymentFailures rows={failedPayments} />}

      {view === 'orders' && (
        <ChipOrdersPanel
          items={orders}
          loading={ordersLoading}
          onOpen={canEdit ? openOrderRow : undefined}
          canEdit={canEditOrders}
          canAdmin={canAdminOrders}
          unfinishedTests={unfinishedTests}
          onChanged={fetchOrders}
          documentsConnected={documentsConnected}
        />
      )}

      {view === 'chips' && (<>
      {/* Partial-registry info banner — dismissible, remembered in localStorage */}
      {bannerVisible && (
        <div className="flex items-center gap-3 rounded-[11px] border border-[var(--chip-amber-border)] bg-[var(--chip-amber-soft)] px-4 py-3 text-[12.5px] font-semibold text-[var(--chip-amber-ink)]">
          <Info className="h-4 w-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            המרשם עשוי להיות חלקי — ייבא דיירים או הוסף דירות ידנית
            {kpis
              ? ` · במרשם ${kpis.apartments_total} דירות (מתוכן ${kpis.apartments_with_debtor} עם חוב פעיל)`
              : ''}
          </p>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="סגור הודעה"
            className="-my-2 -me-2 grid h-11 w-11 shrink-0 place-items-center rounded-[9px] transition-colors hover:bg-[var(--chip-amber-border)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI row */}
      <ChipsKpiRow kpis={kpis} />

      {/* Single card: toolbar (border-bottom) → table. The toolbar is the one
          of the Orders tab (ChipsToolbar): the status tabs at the start, then
          the search box and the three export buttons. */}
      <div className="overflow-hidden rounded-[16px] border border-[var(--chip-border)] bg-[var(--chip-panel)]">
        <ChipsToolbar
          searchWidth="@min-[1140px]:w-[340px]"
          search={
            // One box, both directions (number → name, name → numbers).
            <Input
              placeholder="חפש לפי מספר צ׳יפ, מספר דירה או שם דייר"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={CHIPS_SEARCH_INPUT}
            />
          }
          exports={
            // "הדפסה" · "ייצוא לאקסל" · "הורדה ל-PDF" — the rows the table shows
            // (the status tab, the search, the one-holder filter), for whoever
            // sees the tab (25/11/2026).
            <ChipListExports
              list={CHIPS_EXPORT}
              rows={visibleItems}
              rowKey={(c) => c.id}
              filter={exportFilter}
              disabled={loading}
              testId="chips"
            />
          }
        >
          {/* Tab pills (RTL start = right) */}
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={tab === t.value}
              onClick={() => setTab(t.value)}
              data-testid={`chips-filter-${t.value}`}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13.5px] transition-colors',
                tab === t.value
                  ? 'bg-[var(--chip-brand)] font-bold text-white'
                  : 'border-[1.5px] border-[var(--chip-border)] bg-[var(--chip-panel)] font-semibold text-[var(--chip-ink-muted)] hover:bg-[var(--chip-hover)]',
              )}
            >
              {t.label}
              {t.value === 'lease' && kpis && (
                <span className="chip-num" data-testid="chips-filter-lease-count">({kpis.lease_followup})</span>
              )}
            </button>
          ))}
          {debouncedQ && (
            <span className="inline-flex h-9 items-center rounded-full bg-[var(--chip-brand-soft)] px-3 text-[12px] font-bold text-[var(--chip-brand-ink)]">
              מציג תוצאות מכל הסטטוסים
            </span>
          )}
        </ChipsToolbar>

        {/* Apartment bar — the link of a lease notification (?apartment=) */}
        {apartmentFilter && (
          <div className="flex items-center gap-3 border-b border-[var(--chip-border)] bg-[var(--chip-brand-soft)] px-[22px] py-[10px]" data-testid="chips-apartment-filter">
            <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-[var(--chip-brand-ink)]">
              מציג את הצ׳יפים של דירה {apartmentFilter}
            </p>
            <button
              type="button"
              onClick={clearApartmentFilter}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--chip-brand-border)] bg-white px-3 text-[12.5px] font-bold text-[var(--chip-brand-ink)] transition-colors hover:bg-[var(--chip-hover)]"
            >
              <X className="h-3.5 w-3.5" />
              ניקוי סינון
            </button>
          </div>
        )}

        <ChipsTable
          items={pageItems}
          loading={loading}
          searchTerm={debouncedQ}
          today={today}
          sort={sort}
          onSort={toggleSort}
          onRowClick={canEdit ? (chip) => openIssueSheet(issueInitialFromChip(chip)) : undefined}
          onHolderClick={(chip) => setHolderPanel(holderRefFromChip(chip))}
          onOrderOpen={canEdit ? openChipOrder : undefined}
        />
        {!loading && (
          <Pagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            total={visibleItems.length}
            onPageChange={setPage}
            label="דפדוף בין עמודי הצ׳יפים"
            className="border-t border-[var(--chip-border)] px-4 py-3"
          />
        )}
      </div>
      </>)}

      {canCreateOrders && (
        <StaffOrderSheet
          key={staffOrderSeq}
          open={staffOrderOpen}
          onOpenChange={setStaffOrderOpen}
          onCreated={() => {
            void fetchOrders();
            if (seeOrders) switchView('orders');
          }}
        />
      )}

      <IssueChipSheet
        open={issueOpen}
        onOpenChange={(o: boolean) => {
          setIssueOpen(o);
          if (!o) {
            setIssueInitial(null);
            clearChipParam();
          }
        }}
        initial={issueInitial}
        onIssued={() => {
          refetchAll();
          void fetchOrders();
        }}
        canEditOrders={canEditOrders}
        canWriteContacts={canWriteContacts}
        canAdminOrders={canAdminOrders}
        canCloseByHand={canCloseByHand}
      />

      {/* Holder view — all chips of one person (name → numbers); a chip row
          opens the issue window of its apartment */}
      <ChipHolderPanel
        holder={holderPanel}
        open={!!holderPanel}
        onOpenChange={(o: boolean) => {
          if (!o) setHolderPanel(null);
        }}
        canViewLeases={canManageOrders}
        canSeeReception={canEdit}
        onChipClick={
          canEdit
            ? (chip: ChipWithHolder) => {
                setHolderPanel(null);
                openIssueSheet(issueInitialFromChip(chip));
              }
            : undefined
        }
      />
    </div>
  );
}
