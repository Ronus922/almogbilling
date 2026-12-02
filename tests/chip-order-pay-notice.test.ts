import { describe, expect, it } from 'vitest';
import { DEFAULT_CHIP_ORDER_SETTINGS, DEFAULT_PAY_NOTICE, PAY_NOTICE_MAX, activePayNotice } from '@/lib/chipOrders/model';
import { chipOrderSettingsBodySchema } from '@/lib/validation/requests';

// The office's temporary notice at the top of the payment section (02/12/2026,
// Ronen — while MAX-issued cards are refused at the terminal): a free-text
// line of the chip-order settings, switched on and off from /settings.

const base = { unitPrice: 50, pickupText: '', termsText: '', ordersOpen: false };

describe('the temporary notice of the payment section', () => {
  it('starts with Ronen\'s text, switched off until it is saved on', () => {
    expect(DEFAULT_CHIP_ORDER_SETTINGS.payNotice).toBe(DEFAULT_PAY_NOTICE);
    expect(DEFAULT_PAY_NOTICE).toContain('כרטיסי אשראי של מקס אינם מתקבלים כרגע');
    expect(DEFAULT_CHIP_ORDER_SETTINGS.payNoticeOn).toBe(false);
    expect(activePayNotice(DEFAULT_CHIP_ORDER_SETTINGS)).toBeNull();
  });

  it('is shown only while switched on and not empty — trimmed', () => {
    expect(activePayNotice({ payNotice: '  הודעה  ', payNoticeOn: true })).toBe('הודעה');
    expect(activePayNotice({ payNotice: '   ', payNoticeOn: true })).toBeNull();
    expect(activePayNotice({ payNotice: 'הודעה', payNoticeOn: false })).toBeNull();
  });

  it('the settings route takes it, or nothing (an older /settings tab)', () => {
    const parsed = chipOrderSettingsBodySchema.parse({ ...base, payNotice: '  טקסט  ', payNoticeOn: true });
    expect(parsed.payNotice).toBe('טקסט');
    expect(parsed.payNoticeOn).toBe(true);
    const old = chipOrderSettingsBodySchema.parse(base);
    expect(old.payNotice).toBeUndefined();
    expect(old.payNoticeOn).toBeUndefined();
    expect(chipOrderSettingsBodySchema.safeParse({ ...base, payNotice: '', payNoticeOn: false }).success).toBe(true);
  });

  it('refuses switching it on with no text, and a text past the limit', () => {
    const empty = chipOrderSettingsBodySchema.safeParse({ ...base, payNotice: '   ', payNoticeOn: true });
    expect(empty.success).toBe(false);
    expect(empty.error?.issues[0]?.message).toBe('יש לכתוב את נוסח ההודעה לפני שמפעילים אותה');
    expect(chipOrderSettingsBodySchema.safeParse({ ...base, payNoticeOn: true }).success).toBe(false);
    expect(chipOrderSettingsBodySchema.safeParse({ ...base, payNotice: 'א'.repeat(PAY_NOTICE_MAX + 1) }).success).toBe(false);
  });
});
