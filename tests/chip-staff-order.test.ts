import { describe, expect, it } from 'vitest';
import {
  CHIP_PICKUP_LABEL, STAFF_ORDER_PAYMENT_LABEL, receptionOrderCancellable, staffOrderAwaitingIssue, staffOrderCountReason,
} from '@/lib/chipOrders/staffOrder';
import { chipOrderRowPayment, chipOrderRowPaymentText, countOpenChipOrderRows } from '@/lib/chipOrders/orderRows';
import { STORED_PAYMENT_LABEL } from '@/lib/chipOrders/reception';
import { canCreateChipOrder, canViewChipOrders, hasPermission } from '@/lib/permissions/check';
import { DEFAULT_MANAGER, DEFAULT_VIEWER, DEFAULT_WORKER, MODULES, type ModulePermission } from '@/lib/permissions/constants';
import { chipOrderWindowSaveSchema, chipReceptionSchema, staffChipOrderSchema } from '@/lib/validation/requests';
import { filterNav } from '@/components/app-shell/nav';

// Chip orders placed in the office, and the pickup choice (15/12/2026, Ronen —
// sections B, C and P). The pure half: the rules the server and the screens
// share. The DB half — the order, its completion, the rejections, the routes'
// permissions — is tests/chip-staff-order-db.test.ts.

const CLERK: ModulePermission[] = [{ module: 'chips_orders_create', canView: true, canEdit: true }];

describe('the office order — what it is and when it is complete', () => {
  it('waits for its chips only while it is an office order in `paid`', () => {
    expect(staffOrderAwaitingIssue({ staff_order: true, status: 'paid' })).toBe(true);
    for (const status of ['ready', 'collected', 'rejected', 'pending_payment']) {
      expect(staffOrderAwaitingIssue({ staff_order: true, status })).toBe(false);
    }
    // A web order, or a reception order of the issue window, never is one.
    expect(staffOrderAwaitingIssue({ staff_order: false, status: 'paid' })).toBe(false);
    expect(staffOrderAwaitingIssue({ status: 'paid' })).toBe(false);
  });

  it('its completion holds EXACTLY the ordered quantity (B7) — fewer and more are both refused, in words', () => {
    expect(staffOrderCountReason(3, 3)).toBeNull();
    expect(staffOrderCountReason(2, 3)).toBe('הוזמנו 3 צ׳יפים — חסר מספר צ׳יפ אחד');
    expect(staffOrderCountReason(0, 3)).toBe('הוזמנו 3 צ׳יפים — חסרים 3 מספרי צ׳יפ');
    expect(staffOrderCountReason(4, 3)).toBe('הוזמנו 3 צ׳יפים בלבד — הוזנו 4 מספרים. יש להזין בדיוק את הכמות שהוזמנה');
  });

  it('the two markings and the two endings carry the owner\'s words', () => {
    expect(STAFF_ORDER_PAYMENT_LABEL).toEqual({ cash: 'שולם במזומן', bllink: 'שולם בבלינק' });
    expect(CHIP_PICKUP_LABEL).toEqual({ collected: 'נאסף', ready: 'מוכן לאיסוף' });
    // "ממתין לאיסוף" of the prompt IS the existing `ready` ("מוכן לאיסוף") — no new label anywhere.
    expect(Object.values(CHIP_PICKUP_LABEL)).not.toContain('ממתין לאיסוף');
  });

  it('a Bllink payment reads "בלינק" in the Orders tab, its exports and the order window', () => {
    expect(STORED_PAYMENT_LABEL.bllink).toBe('בלינק');
    expect(chipOrderRowPayment({ is_test: false, payment_method: 'bllink' })).toBe('bllink');
    expect(chipOrderRowPaymentText({ is_test: false, payment_method: 'bllink' })).toBe('בלינק');
  });

  it('the Orders-tab counter counts an office order waiting for chips and a reception order ready for pickup (B6, C3)', () => {
    expect(countOpenChipOrderRows([
      { is_test: false, status: 'paid' },      // an office order, waiting for its chips
      { is_test: false, status: 'ready' },     // a reception order left ready for pickup
      { is_test: false, status: 'collected' }, // handed over — nothing waits
      { is_test: true, status: 'paid' },       // a test order — never counted
    ])).toBe(2);
  });

  it('"ביטול וזיכוי" of a reception order: also when it is ready, and an office order still waiting — never a pending one', () => {
    const base = { payment_method: 'cash', card_status: null };
    expect(receptionOrderCancellable({ ...base, status: 'collected' })).toBe(true);
    expect(receptionOrderCancellable({ ...base, status: 'ready' })).toBe(true);
    expect(receptionOrderCancellable({ ...base, status: 'paid', staff_order: true })).toBe(true);
    expect(receptionOrderCancellable({ payment_method: 'bllink', card_status: null, status: 'paid', staff_order: true })).toBe(true);
    // As before 15/12/2026: a card paid with no chips, yes; a reception order merely paid, no.
    expect(receptionOrderCancellable({ payment_method: 'card', card_status: 'paid', status: 'paid' })).toBe(true);
    expect(receptionOrderCancellable({ ...base, status: 'paid' })).toBe(false);
    expect(receptionOrderCancellable({ ...base, status: 'pending_payment' })).toBe(false);
    expect(receptionOrderCancellable({ ...base, status: 'rejected' })).toBe(false);
  });
});

describe('the requests — what the server refuses before it reads a row', () => {
  const order = {
    contact_id: '00000000-0000-4000-8000-000000000001', role: 'owner', full_name: 'דייר בדיקה', phone: '0521234567',
    quantity: 2, payment_method: 'cash', amount: 100,
  };

  it('"הזמנה חדשה" needs the payment marking — exactly "cash" or "bllink" (B2)', () => {
    expect(staffChipOrderSchema.safeParse(order).success).toBe(true);
    expect(staffChipOrderSchema.safeParse({ ...order, payment_method: 'bllink' }).success).toBe(true);
    const missing = staffChipOrderSchema.safeParse({ ...order, payment_method: undefined });
    expect(missing.success).toBe(false);
    expect(missing.error?.issues[0]?.message).toBe('יש לסמן איך שולם: „שולם במזומן” או „שולם בבלינק”');
    // No third option — not "paid by link", not a card, not a transfer.
    for (const m of ['link', 'card', 'bank_transfer', 'none', '']) {
      expect(staffChipOrderSchema.safeParse({ ...order, payment_method: m }).success).toBe(false);
    }
  });

  it('"הזמנה חדשה" takes no chip number (B4): a number in the body is dropped, never stored', () => {
    const parsed = staffChipOrderSchema.parse({ ...order, chip_numbers: ['111'], numbers: ['222'] });
    expect(parsed).not.toHaveProperty('chip_numbers');
    expect(parsed).not.toHaveProperty('numbers');
  });

  it('"הזמנה חדשה" — a resident of the apartment, a name, a sane quantity, a valid phone or none', () => {
    expect(staffChipOrderSchema.safeParse({ ...order, role: 'other' }).success).toBe(false);
    expect(staffChipOrderSchema.safeParse({ ...order, full_name: 'א' }).success).toBe(false);
    for (const quantity of [0, -1, 51, 1.5]) expect(staffChipOrderSchema.safeParse({ ...order, quantity }).success).toBe(false);
    expect(staffChipOrderSchema.safeParse({ ...order, phone: '12' }).success).toBe(false);
    expect(staffChipOrderSchema.parse({ ...order, phone: null }).phone).toBeNull();
    expect(staffChipOrderSchema.parse({ ...order, phone: '052-123-4567' }).phone).toBe('0521234567');
  });

  it('the pickup choice is "collected" or "ready" — nothing else, on both saves (C1)', () => {
    expect(chipReceptionSchema.parse({ payment: null }).pickup).toBeNull();
    expect(chipReceptionSchema.parse({ payment: null, pickup: 'ready' }).pickup).toBe('ready');
    expect(chipReceptionSchema.safeParse({ payment: null, pickup: 'waiting' }).success).toBe(false);
    expect(chipOrderWindowSaveSchema.parse({ holders: [], pickup: 'collected' }).pickup).toBe('collected');
    expect(chipOrderWindowSaveSchema.safeParse({ holders: [], pickup: 'later' }).success).toBe(false);
  });
});

describe('P1–P3 — the narrower, order-only permission', () => {
  it('exists, in the admin group, and is held by NO role by default (P3: the owner grants it)', () => {
    expect(MODULES.find((m) => m.key === 'chips_orders_create')).toMatchObject({ group: 'admin', label: 'יצירת הזמנות צ׳יפים' });
    for (const matrix of [DEFAULT_MANAGER, DEFAULT_VIEWER, DEFAULT_WORKER]) {
      expect(hasPermission('manager', matrix, 'chips_orders_create', 'view')).toBe(false);
      expect(canCreateChipOrder('manager', matrix)).toBe(false);
    }
    expect(canCreateChipOrder('guard', CLERK)).toBe(false);
  });

  it('a clerk holding it may place an order and see the list — and nothing of the chips themselves (P2)', () => {
    expect(canCreateChipOrder('viewer', CLERK)).toBe(true);
    expect(canViewChipOrders('viewer', CLERK)).toBe(true);
    // Every action past the order keeps its own guard, which the clerk never passes.
    expect(hasPermission('viewer', CLERK, 'chips', 'edit')).toBe(false);               // issue (POST /api/chips), the window's save
    expect(hasPermission('viewer', CLERK, 'chips_orders_manage', 'edit')).toBe(false); // chip numbers, "מוכן לאיסוף", "נאסף"
    expect(hasPermission('viewer', CLERK, 'chips_orders_manage', 'view')).toBe(false); // opening an order, its lease
    expect(hasPermission('viewer', CLERK, 'chips', 'view')).toBe(false);               // the chips tab
  });

  it('the existing permission is unchanged and covers ordering too (P1)', () => {
    const manager: ModulePermission[] = [
      { module: 'chips', canView: true, canEdit: true }, { module: 'chips_orders_manage', canView: true, canEdit: true },
    ];
    expect(canCreateChipOrder('manager', manager)).toBe(true);
    expect(canViewChipOrders('manager', manager)).toBe(true);
    expect(canCreateChipOrder('admin', [])).toBe(true);
    expect(canCreateChipOrder('super_admin', [])).toBe(true);
    // View only of the old key: the list, not the form.
    expect(canCreateChipOrder('manager', [{ module: 'chips_orders_manage', canView: true, canEdit: false }])).toBe(false);
    expect(canViewChipOrders('manager', [{ module: 'chips_orders_manage', canView: true, canEdit: false }])).toBe(true);
  });

  it('the clerk sees "צ׳יפים" in the menu; nobody else gains it', () => {
    const can = (perms: ModulePermission[]) => (module: string, action: 'view' | 'edit') => hasPermission('viewer', perms, module, action);
    const hrefs = (perms: ModulePermission[]) => filterNav('viewer', can(perms)).categories.flatMap((c) => c.items.map((i) => i.href));
    expect(hrefs(CLERK)).toContain('/chips');
    expect(hrefs(DEFAULT_VIEWER)).not.toContain('/chips');
    expect(filterNav('guard', () => false).categories.flatMap((c) => c.items.map((i) => i.href))).not.toContain('/chips');
  });
});
