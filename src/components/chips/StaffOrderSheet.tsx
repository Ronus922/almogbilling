'use client';

// "הזמנה חדשה" — a chip order placed in the office (15/12/2026, Ronen —
// section B). A staff member records an order that a resident ALREADY paid:
// the apartment, the resident (from the residents register, editable), the
// quantity, and how it was paid — "שולם במזומן" or "שולם בבלינק", one of the
// two, nothing chosen by default. Choosing it IS the confirmation of the sum
// on the screen (as "מזומן" at the reception): a quantity changed afterwards
// asks for it again. There is NO chip-number field (B4): the order waits,
// paid, in the Orders tab ("ממתין לשיוך") until a manager completes it in its
// window — exactly its quantity, then "נאסף" / "מוכן לאיסוף".
//
// The frame, sections, fields, role buttons and payment cards are the issue
// window's own (chip-issue-sheet.css, DESIGN.md "מודול צ׳יפים — חריג מוצהר",
// (ז)); the sum is the reception's PaySummary. A CREATE form, so a side panel
// (DESIGN.md §12), never a dialog.

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useEscapeKey } from '@/lib/hooks/useEscapeKey';
import { validatePhone } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { formatIlsAfter } from '@/lib/chipOrders/model';
import { receptionAmount } from '@/lib/chipOrders/reception';
import {
  STAFF_ORDER_MAX_CHIPS, STAFF_ORDER_PAYMENT_LABEL, STAFF_ORDER_PAYMENT_METHODS, STAFF_ORDER_PAYMENT_SUB,
  type StaffOrderPaymentMethod, type StaffOrderRole,
} from '@/lib/chipOrders/staffOrder';
import {
  AlertIco, BuildingIco, CheckIco, Ico, IssueSheetFooter, IssueSheetFrame, PersonSegment, ROLE_SHORT, RoleSegment, Section, WalletIco,
} from './issue-sheet/parts';
import { PaySummary, UserIco } from './issue-sheet/reception';

interface Apartment { contact_id: string; apartment_number: string }
interface Person { role: StaffOrderRole; name: string | null; phone: string | null }

const ROLE_OPTIONS = (['owner', 'tenant', 'operator'] as const).map((value) => ({ value, label: ROLE_SHORT[value] }));
const CashIco = () => <Ico size={16}><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></Ico>;
const AppPayIco = () => <Ico size={16}><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M12 18h.01M9 7h6M9 11h6" /></Ico>;

export function StaffOrderSheet({ open, onOpenChange, onCreated }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** An order was placed — the Orders tab loads again. */
  onCreated: () => void;
}) {
  const [ctx, setCtx] = useState<{ apartments: Apartment[]; unit_price: number } | null>(null);
  const [ctxTick, setCtxTick] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [apartment, setApartment] = useState<Apartment | null>(null);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [role, setRole] = useState<StaffOrderRole | null>(null);
  const [personAt, setPersonAt] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [qtyText, setQtyText] = useState('1');
  const [method, setMethod] = useState<StaffOrderPaymentMethod | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  // Fresh on every open: the page mounts the form anew each time (its `key`).

  // The register's apartments and the price per chip — again after the server
  // said the price moved.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/chip-orders/staff-form', { credentials: 'include' })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { apartments?: Apartment[]; unit_price?: number; error?: string };
        if (!res.ok || !Array.isArray(data.apartments) || typeof data.unit_price !== 'number') throw new Error(data.error ?? `HTTP ${res.status}`);
        if (!cancelled) setCtx({ apartments: data.apartments, unit_price: data.unit_price });
      })
      .catch((e: Error) => { if (!cancelled) setLoadError(`טעינת הטופס נכשלה: ${e.message}`); });
    return () => { cancelled = true; };
  }, [open, ctxTick]);

  // The residents the register knows for the chosen apartment.
  useEffect(() => {
    if (!open || !apartment) return;
    let cancelled = false;
    fetch(`/api/chip-orders/staff-form?contact_id=${apartment.contact_id}`, { credentials: 'include' })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { people?: Person[] };
        if (!cancelled) setPeople(res.ok && Array.isArray(data.people) ? data.people : []);
      })
      .catch(() => { if (!cancelled) setPeople([]); });
    return () => { cancelled = true; };
  }, [open, apartment]);

  const results = useMemo(() => {
    const q = query.trim();
    const all = ctx?.apartments ?? [];
    return (q ? all.filter((a) => a.apartment_number.includes(q)) : all).slice(0, 60);
  }, [ctx, query]);

  const ofRole = (r: StaffOrderRole | null) => (people ?? []).filter((p) => p.role === r && (p.name ?? '').trim() !== '');

  function chooseApartment(a: Apartment) {
    setApartment(a);
    setPickerOpen(false);
    setQuery('');
    setPeople(null);
    setRole(null);
    setPersonAt(null);
    setName('');
    setPhone('');
    setPhoneTouched(false);
    setDirty(true);
    setServerError(null);
  }

  function fillFrom(p: Person | undefined, at: number | null) {
    setPersonAt(at);
    setName(p?.name?.trim() ?? '');
    setPhone(p?.phone?.trim() ?? '');
    setPhoneTouched(false);
  }

  function chooseRole(v: string) {
    const r = v as StaffOrderRole;
    setRole(r);
    setDirty(true);
    setServerError(null);
    const list = ofRole(r);
    fillFrom(list[0], list.length > 0 ? 0 : null);
  }

  // ── Derived ──────────────────────────────────────────────────────────────
  const qty = /^\d{1,3}$/.test(qtyText.trim()) ? Number(qtyText.trim()) : NaN;
  const qtyOk = Number.isInteger(qty) && qty >= 1 && qty <= STAFF_ORDER_MAX_CHIPS;
  const unitPrice = ctx?.unit_price ?? null;
  const amount = unitPrice === null || !qtyOk ? null : receptionAmount(qty, unitPrice);
  const phoneCheck = phone.trim() ? validatePhone(phone) : null;
  const phoneBad = phoneCheck !== null && !phoneCheck.valid;

  /** Why "צור הזמנה" cannot go yet — the first thing missing, in order. */
  const reason = !apartment ? 'יש לבחור דירה'
    : !role ? 'יש לבחור את הדייר — בעלים, שוכר או מפעיל'
    : name.trim().length < 2 ? 'נדרש שם מלא (לפחות שתי אותיות)'
    : phoneBad ? (phoneCheck?.error ?? 'מספר טלפון לא תקין')
    : !qtyOk ? `כמות — בין 1 ל-${STAFF_ORDER_MAX_CHIPS} צ׳יפים`
    : unitPrice === null ? 'המחיר לצ׳יפ לא נטען — סגרו את החלון ופתחו אותו שוב'
    : (amount ?? 0) <= 0 ? 'המחיר לצ׳יפ בהגדרות הוא 0 — אין סכום לרשום'
    : !method ? 'יש לסמן איך שולם: „שולם במזומן” או „שולם בבלינק”'
    : null;
  const canSubmit = reason === null && !submitting && ctx !== null;

  useEscapeKey(open && !confirmClose && !pickerOpen, () => requestClose());
  useEscapeKey(open && pickerOpen, () => setPickerOpen(false));

  function requestClose() {
    if (submitting) return;
    if (dirty) setConfirmClose(true);
    else onOpenChange(false);
  }

  async function submit() {
    if (!canSubmit || !apartment || !role || !method || amount === null) return;
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch('/api/chip-orders', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact_id: apartment.contact_id,
          role,
          full_name: name.trim(),
          phone: phone.trim() || null,
          quantity: qty,
          payment_method: method,
          // The sum the form showed — the server computes its own and compares.
          amount,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string; code?: string; order?: { order_number: number; total: number; chips: number };
      };
      if (!res.ok || !data.order) {
        if (data.code === 'amount_mismatch') {
          // The price per chip moved while the form was open: load it, and
          // ask for the payment marking again — it confirmed the old sum.
          setMethod(null);
          setCtxTick((t) => t + 1);
        }
        setServerError(data.error ?? 'יצירת ההזמנה נכשלה');
        return;
      }
      toast.success(`הזמנה ${data.order.order_number} נרשמה — ממתינה להנפקה`, {
        description: `${data.order.chips === 1 ? 'צ׳יפ אחד' : `${data.order.chips} צ׳יפים`} · ${formatIlsAfter(data.order.total)} · ${STAFF_ORDER_PAYMENT_LABEL[method]}`,
      });
      onCreated();
      onOpenChange(false);
    } catch {
      setServerError('יצירת ההזמנה נכשלה');
    } finally {
      setSubmitting(false);
    }
  }

  const roleList = ofRole(role);
  const off = submitting;

  return (
    <>
      <IssueSheetFrame
        open={open}
        onRequestClose={requestClose}
        closeDisabled={submitting}
        title="הזמנת צ׳יפים"
        subtitle="הזמנה שהדייר כבר שילם · הצ׳יפים יונפקו מרשימת ההזמנות"
        footer={
          <IssueSheetFooter onSave={() => void submit()} saveDisabled={!canSubmit} saving={submitting}
            onClose={requestClose} closeDisabled={submitting} saveLabel="צור הזמנה" />
        }
      >
        {loadError && <div className="ci-alert" role="alert">{loadError}</div>}

        <Section icon={<BuildingIco />} title="דירה">
          <div className="ci-fld" data-testid="staff-order-apartment">
            <span className="ci-lbl">בחירת דירה <span className="ci-req">*</span></span>
            <Popover open={pickerOpen} onOpenChange={(o) => { if (!off) { setPickerOpen(o); if (!o) setQuery(''); } }}>
              <PopoverTrigger id="staff-order-contact" disabled={off || !ctx} className="ci-aptbtn">
                <BuildingIco />
                <span className={cn('truncate', !apartment && 'text-[#b4bacb]')}>
                  {apartment ? <>דירה <span className="ci-num">{apartment.apartment_number}</span></> : ctx ? 'בחר דירה…' : 'טוען…'}
                </span>
                <ChevronsUpDown className="ci-chev h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent align="start" sideOffset={6} className="w-(--anchor-width) min-w-72 p-0">
                <div dir="rtl" className="chips-skin flex flex-col">
                  <div className="flex items-center gap-2 border-b border-[var(--chip-border)] px-3">
                    <Search className="h-4 w-4 shrink-0 text-[var(--chip-ink-soft)]" />
                    <input
                      autoFocus
                      value={query}
                      inputMode="numeric"
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && results.length > 0) {
                          e.preventDefault();
                          chooseApartment(results[0]);
                        }
                      }}
                      placeholder="מספר דירה…"
                      aria-label="חיפוש דירה לפי מספר"
                      className="h-11 w-full bg-transparent text-sm text-[var(--chip-ink)] outline-none placeholder:text-[var(--chip-ink-ghost)]"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto p-1">
                    {results.length === 0 ? (
                      <p className="px-3 py-6 text-center text-sm text-[var(--chip-ink-soft)]">לא נמצאה דירה במספר הזה</p>
                    ) : results.map((a) => {
                      const sel = a.contact_id === apartment?.contact_id;
                      return (
                        <button key={a.contact_id} type="button" onClick={() => chooseApartment(a)}
                          className={cn(
                            'flex min-h-11 w-full items-center gap-2 rounded-[9px] px-2 py-2 text-start text-sm transition-colors',
                            sel ? 'bg-[var(--chip-brand-soft)] text-[var(--chip-brand-ink)]' : 'text-[var(--chip-ink-muted)] hover:bg-[var(--chip-hover)]',
                          )}>
                          <Check className={cn('h-4 w-4 shrink-0', sel ? 'text-[var(--chip-brand)] opacity-100' : 'opacity-0')} />
                          <span className="chip-num font-bold text-[var(--chip-ink)]">{a.apartment_number}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </Section>

        <Section icon={<UserIco />} title="הדייר" sub="מתוך מרשם הדיירים · אפשר לתקן שם וטלפון">
          <RoleSegment label="הדייר" options={ROLE_OPTIONS} value={role} onChange={chooseRole} disabled={off || !apartment || people === null} />
          {roleList.length > 1 && (
            <PersonSegment
              label="מי מהם"
              people={roleList.map((p, i) => ({ id: String(i), name: p.name ?? '' }))}
              value={personAt === null ? null : String(personAt)}
              onChange={(id) => { setDirty(true); fillFrom(roleList[Number(id)], Number(id)); }}
              disabled={off}
            />
          )}
          <div className="ci-frow">
            <div className="ci-fld">
              <label htmlFor="staff-order-name">שם מלא <span className="ci-req">*</span></label>
              <input id="staff-order-name" type="text" value={name} disabled={off || !role} placeholder="שם מלא" maxLength={120}
                onChange={(e) => { setDirty(true); setName(e.target.value); setPersonAt(null); }} />
            </div>
            <div className="ci-fld">
              <label htmlFor="staff-order-phone">טלפון נייד</label>
              <input id="staff-order-phone" type="tel" inputMode="tel" value={phone} disabled={off || !role} maxLength={40}
                className={cn('ci-num ci-ltr', phoneTouched && phoneBad && 'ci-bad')}
                onChange={(e) => { setDirty(true); setPhone(e.target.value); }} onBlur={() => setPhoneTouched(true)} />
              {phoneTouched && phoneBad && <span className="ci-err">{phoneCheck?.error ?? 'מספר טלפון לא תקין'}</span>}
            </div>
          </div>
        </Section>

        <Section icon={<WalletIco />} tone="green" title="כמות ותשלום" sub="בלי מספרי צ׳יפ — הם מוזנים בהנפקה, מרשימת ההזמנות">
          <div className="ci-frow">
            <div className="ci-fld">
              <label htmlFor="staff-order-qty">כמות צ׳יפים <span className="ci-req">*</span></label>
              <input id="staff-order-qty" type="number" inputMode="numeric" min={1} max={STAFF_ORDER_MAX_CHIPS} step={1}
                value={qtyText} disabled={off} className={cn('ci-num', !qtyOk && qtyText.trim() !== '' && 'ci-bad')}
                onChange={(e) => {
                  setDirty(true);
                  setQtyText(e.target.value);
                  // The marking confirmed the sum that was on the screen.
                  setMethod(null);
                }} />
            </div>
          </div>
          <div className="mt-[14px]">
            <PaySummary chips={qtyOk ? qty : 0} unitPrice={unitPrice} emptyText="יש להזין כמות" />
          </div>
          <div className="ci-fld ci-payfld">
            <span className="ci-lbl ci-strong" id="staff-order-pay-label">
              איך שולם <span className="ci-req">*</span>
            </span>
            <div className="ci-payseg" role="radiogroup" aria-labelledby="staff-order-pay-label">
              {STAFF_ORDER_PAYMENT_METHODS.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={method === m} className={cn(method === m && 'ci-on')}
                  disabled={off || amount === null || amount <= 0} data-testid={`staff-order-pay-${m}`}
                  onClick={() => { setDirty(true); setServerError(null); setMethod(m); }}>
                  <span className="ci-payic">{method === m ? <CheckIco /> : m === 'cash' ? <CashIco /> : <AppPayIco />}</span>
                  <span className="ci-paytxt">
                    <b>{STAFF_ORDER_PAYMENT_LABEL[m]}</b>
                    <small>
                      {method === m && amount !== null
                        ? <>אישור: שולמו <span className="ci-num">{formatIlsAfter(amount)}</span></>
                        : STAFF_ORDER_PAYMENT_SUB[m]}
                    </small>
                  </span>
                </button>
              ))}
            </div>
            {reason && (
              <p className="ci-reason ci-flat" role="status" data-testid="staff-order-reason">
                <AlertIco size={13} />
                <span>{reason}</span>
              </p>
            )}
          </div>
        </Section>

        {serverError && <div className="ci-alert" role="alert">{serverError}</div>}
      </IssueSheetFrame>

      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent dir="rtl" className="p-6">
          <AlertDialogHeader>
            <AlertDialogTitle>לצאת בלי ליצור את ההזמנה?</AlertDialogTitle>
            <AlertDialogDescription>הפרטים שהוזנו לא יישמרו, ושום תשלום לא יירשם.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11 px-4">המשך עריכה</AlertDialogCancel>
            <AlertDialogAction className="h-11 bg-destructive px-4 text-white hover:bg-destructive/90"
              onClick={() => { setConfirmClose(false); onOpenChange(false); }}>
              צא בלי לשמור
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
