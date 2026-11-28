import { describe, expect, it } from 'vitest';
import { DEFAULT_CHIP_ORDER_SETTINGS, whatsappHelpUrl } from '@/lib/chipOrders/model';
import { chipOrderSettingsBodySchema } from '@/lib/validation/requests';

// "נתקעת בתשלום?" under the pay button of /chip-order (28/11/2026, Ronen): the
// number lives in the chip-order settings, 0526628944 by default; empty hides
// the line.

const base = { unitPrice: 50, pickupText: '', termsText: '', ordersOpen: false };

describe('the WhatsApp help line of /chip-order', () => {
  it('defaults to 0526628944 → wa.me/972526628944', () => {
    expect(DEFAULT_CHIP_ORDER_SETTINGS.helpWhatsapp).toBe('0526628944');
    expect(whatsappHelpUrl(DEFAULT_CHIP_ORDER_SETTINGS.helpWhatsapp)).toBe('https://wa.me/972526628944');
  });

  it('turns an Israeli mobile (with or without dashes / spaces) into the international link', () => {
    expect(whatsappHelpUrl('054-123-4567')).toBe('https://wa.me/972541234567');
    expect(whatsappHelpUrl(' 052 662 8944 ')).toBe('https://wa.me/972526628944');
  });

  it('shows no line for an empty setting or anything that is not an Israeli mobile', () => {
    for (const v of ['', '   ', '04-8123456', '972526628944', '+972526628944', '05266289', 'abc']) {
      expect(whatsappHelpUrl(v), v).toBeNull();
    }
  });

  it('the settings route takes an Israeli mobile (cleaned), an empty string, or nothing at all', () => {
    expect(chipOrderSettingsBodySchema.parse({ ...base, helpWhatsapp: '052-662-8944' }).helpWhatsapp).toBe('0526628944');
    expect(chipOrderSettingsBodySchema.parse({ ...base, helpWhatsapp: '' }).helpWhatsapp).toBe('');
    expect(chipOrderSettingsBodySchema.parse(base).helpWhatsapp).toBeUndefined();
  });

  it('the settings route refuses anything else, with a Hebrew message', () => {
    const r = chipOrderSettingsBodySchema.safeParse({ ...base, helpWhatsapp: '048123456' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('מספר וואטסאפ לא תקין — נייד ישראלי (05X) או ריק');
  });
});
