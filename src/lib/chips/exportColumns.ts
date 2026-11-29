import type { ChipWithHolder } from '@/lib/types/chips';
import { CHIP_STATUS_LABEL, CHIP_TYPE_LABEL, RESIDENT_ROLE_SHORT } from '@/lib/constants/chips';
import { exportDate, type ListExport } from '@/lib/export/list-export';
import { DELIVERY_NOTE_SHORT, GUARD_NOTE_SHORT, ORDERER_NOTE_SHORT } from '@/lib/chipOrders/notes';
import { resolveChipHolder } from './holder';
import { chipLeaseState, israelToday, leaseDateLabel, leaseStateText } from './lease';

// The chips tab of /chips as a file (25/11/2026): "הדפסה", "ייצוא לאקסל" and
// "הורדה ל-PDF" write the rows the tab shows — after the status tabs, the
// search and the apartment filter, ALL of them (not only the page on screen),
// in the order on screen — in the table's columns. From 28/11/2026 (Ronen)
// the columns are the table's own, one fact each, in its order:
//   דירה · מחזיק הצ׳יפ · סוג מחזיק · מספר צ׳יפ · סוג צ׳יפ · צ׳יפים למחזיק ·
//   סטטוס · הונפק · סיום שכירות · הזמנה · מנפיק · הערות
// The holder is the person named on the chip (resolveChipHolder); the notes
// are one column, each with its short label, as the table shows them.

/** The lease cell in words: the date, and what it means when it needs a look. */
function leaseText(c: ChipWithHolder): string {
  const st = chipLeaseState(c, israelToday());
  if (st.kind === 'none') return '';
  if (st.kind === 'plain' || st.kind === 'missing') return leaseStateText(st);
  return `${leaseDateLabel(st.date)} · ${leaseStateText(st)}`;
}

function notesText(c: ChipWithHolder): string {
  const o = c.order_ref;
  if (!o) return '';
  const flat = (t: string) => t.replace(/\s*\n\s*/g, ' ');
  return [
    o.orderer_note ? `${ORDERER_NOTE_SHORT}: ${flat(o.orderer_note)}` : null,
    o.guard_note ? `${GUARD_NOTE_SHORT}: ${flat(o.guard_note)}` : null,
    o.delivery_note ? `${DELIVERY_NOTE_SHORT}: ${flat(o.delivery_note)}` : null,
  ].filter(Boolean).join(' · ');
}

export const CHIPS_EXPORT: ListExport<ChipWithHolder> = {
  title: 'צ׳יפים',
  sheet: 'צ׳יפים',
  file: 'chips',
  columns: [
    { header: 'דירה', kind: 'ltr', width: 8, get: (c) => c.apartment_number },
    { header: 'מחזיק הצ׳יפ', kind: 'text', width: 24, get: (c) => resolveChipHolder(c).name },
    { header: 'סוג מחזיק', kind: 'text', width: 10, get: (c) => RESIDENT_ROLE_SHORT[c.resident_role] ?? c.resident_role },
    { header: 'מספר צ׳יפ', kind: 'ltr', width: 16, get: (c) => c.chip_number },
    { header: 'סוג צ׳יפ', kind: 'text', width: 11, get: (c) => CHIP_TYPE_LABEL[c.chip_type] },
    { header: 'צ׳יפים למחזיק', kind: 'number', width: 9, get: (c) => c.holder_chip_count },
    { header: 'סטטוס', kind: 'text', width: 10, get: (c) => CHIP_STATUS_LABEL[c.status] },
    { header: 'הונפק', kind: 'ltr', width: 12, get: (c) => exportDate(c.issued_at) },
    { header: 'סיום שכירות', kind: 'text', width: 20, get: leaseText },
    { header: 'הזמנה', kind: 'ltr', width: 9, get: (c) => (c.order_ref ? String(c.order_ref.order_number) : '') },
    { header: 'מנפיק', kind: 'text', width: 18, get: (c) => c.issued_by_name ?? '' },
    { header: 'הערות', kind: 'text', width: 44, get: notesText },
  ],
};
