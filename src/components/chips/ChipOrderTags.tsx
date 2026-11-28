import { CHIP_ORDER_TAG_LABEL, type ChipOrderTag } from '@/lib/chipOrders/orderRows';
import { cn } from '@/lib/utils';

// The tags of an Orders-tab row (25/11/2026, Ronen): every flag of a row sits
// in the "תגיות" column — never next to the orderer's name, where rows with
// and without a tag used to look ragged. Kept apart from ChipOrderStatusPill,
// which the public tracking page loads too.
//
// PLAIN TEXT since 28/11/2026 (Ronen: "less tags and decoration, more order"
// — only the status of a row is a coloured tag): the flags are words, one
// after another, with no pill and no icon. The three that need a person —
// PayPlus shows a reversal, the agreement boxes were not recorded, a message
// failed — are bold, in the red of a warning; the rest read as plain text.
// Each keeps its test id and its explanation (the title).

const TAG: Record<ChipOrderTag, { testId: string; title: string; warn: boolean }> = {
  payplus_reversed: { testId: 'chip-order-payplus-reversal', title: 'PayPlus מראה שהחיוב בוטל או זוכה — יש להשלים ב„ביטול וזיכוי”', warn: true },
  consent_missing: { testId: 'chip-order-consent-missing-tag', title: 'התשלום התקבל לפני שתיבות האישור של הטופס נרשמו בשרת — יש לוודא את הפרטים מול המזמין', warn: true },
  closed_by_hand: { testId: 'chip-order-closed-by-hand-tag', title: '„ביטול וזיכוי” נסגר ידנית על ידי סופר אדמין — הפרטים בחלון ההזמנה', warn: false },
  delivered: { testId: 'chip-order-delivered-tag', title: 'ההזמנה נמסרה — מעכשיו היא מופיעה בלשונית „צ׳יפים” דרך הצ׳יפים שלה', warn: false },
  reception: { testId: 'chip-order-reception-badge', title: 'הזמנה שנרשמה בקבלה — שולמה ונמסרה במקום', warn: false },
  extra: { testId: 'chip-order-extra-badge', title: 'צ׳יפים שנוספו להזמנה מהאתר מעבר לכמות ששולמה, ושולמו בקבלה', warn: false },
  test: { testId: 'chip-order-test-badge', title: 'הזמנת בדיקה', warn: false },
  phone_unverified: { testId: 'chip-order-phone-unverified', title: 'הזמנת בדיקה שנוצרה בלי אימות טלפון', warn: false },
  notify_failed: { testId: 'chip-order-notify-failed', title: 'שליחת הודעה נכשלה', warn: true },
};

/** The tags of a row, in their order (chipOrderRowTags), as words. */
export function ChipOrderTags({ tags }: { tags: ChipOrderTag[] }) {
  return (
    <>
      {tags.map((tag, i) => {
        const t = TAG[tag];
        return (
          <span key={tag} className="min-w-0">
            {i > 0 && <span className="text-[var(--chip-ink-ghost)]" aria-hidden> · </span>}
            <span
              data-testid={t.testId}
              title={t.title}
              className={cn('text-[12.5px] leading-[1.35]', t.warn ? 'font-bold text-[var(--chip-red-ink)]' : 'font-semibold text-[var(--chip-ink-muted)]')}
            >
              {CHIP_ORDER_TAG_LABEL[tag]}
            </span>
          </span>
        );
      })}
    </>
  );
}
