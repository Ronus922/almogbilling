/**
 * zod request-body schemas for the routes covered by the e2e suite and every
 * route under /api/settings. Messages reproduce the Hebrew strings the routes
 * returned before, so the UI copy is unchanged. New routes: add the schema
 * here and read the body with parseJsonBody (src/lib/http/body.ts).
 */
import { chipNoteSchema, DELIVERY_NOTE_LABEL, GUARD_NOTE_LABEL } from '@/lib/chipOrders/notes';
import { z } from 'zod';
import { normalizeLegalContact, type LegalContact } from '@/lib/validation/legalContact';
import { validatePhone } from '@/lib/validation';
import { CHIP_RESIDENT_ROLES } from '@/lib/constants/chips';
import { CHIP_ORDER_APT_LIMIT_MESSAGE, CHIP_ORDER_LIMITS, HELP_WHATSAPP_RE, PAY_NOTICE_MAX } from '@/lib/chipOrders/model';
import { isPickupPersonKey } from '@/lib/chipOrders/pickup';
import { WHATSAPP_ATTACHMENT_LIMITS, WHATSAPP_MESSAGE_MAX_FILES } from '@/lib/constants/whatsappAttachments';
import { FINANCE_RECEIPT_LIMITS } from '@/lib/constants/finance';
import { SUPPLIERS_LANE_ID } from '@/lib/constants/workItems';
import { DECISION_TYPES } from '@/lib/decisions';
import { isIsoDate, isMonthKey } from '@/lib/finance/period';
import { cleanPhoneField } from '@/lib/whatsapp';
import { WHATSAPP_SEND_MAX_RECIPIENTS } from '@/lib/whatsapp-recipients';
import type { ChipHolderUpdate, ChipLeaseRef, ChipResidentRole } from '@/lib/types/chips';
import type { SupplierContactInput } from '@/lib/types/suppliers';

// POST /api/auth/login
export const loginBodySchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
  remember: z.boolean().optional().default(false),
});

// PUT /api/debtors/:id/legal-status — null clears the status
export const legalStatusBodySchema = z.object({
  status_id: z
    .uuid({ error: (iss) => (iss.input === undefined ? 'missing_status_id' : 'invalid_status_id') })
    .nullable(),
});

// PUT /api/debtors/legal-status/bulk — one status for many apartments. The id
// list is de-duplicated here, so the route (and its row-count assertions)
// work on distinct apartments. The cap is far above the building (~290).
export const BULK_LEGAL_STATUS_MAX_DEBTORS = 500;
export const legalStatusBulkBodySchema = z.object({
  debtor_ids: z
    .array(z.uuid({ error: 'invalid_debtor_id' }), { error: 'missing_debtor_ids' })
    .min(1, { error: 'missing_debtor_ids' })
    .max(BULK_LEGAL_STATUS_MAX_DEBTORS, { error: 'too_many_debtors' })
    .transform((ids) => [...new Set(ids)]),
  status_id: z.uuid({ error: (iss) => (iss.input === undefined ? 'missing_status_id' : 'invalid_status_id') }),
});

// PUT /api/settings/smtp
const GMAIL_RX = /^[^\s@]+@gmail\.com$/i;
export const smtpSettingsBodySchema = z.object({
  fromEmail: z.string({ error: 'חייב להיות חשבון Gmail' }).trim().regex(GMAIL_RX, 'חייב להיות חשבון Gmail'),
  fromName: z
    .string({ error: 'שם השולח חייב להיות באורך 1-50 תווים' })
    .trim()
    .min(1, 'שם השולח חייב להיות באורך 1-50 תווים')
    .max(50, 'שם השולח חייב להיות באורך 1-50 תווים'),
  // App Password: 16 chars once whitespace is removed; omitted/empty = keep the stored one.
  password: z
    .string()
    .optional()
    .transform((v) => (v ?? '').replace(/\s+/g, ''))
    .refine((v) => v === '' || v.length === 16, 'App Password חייב להכיל 16 תווים'),
});

// POST /api/settings/smtp/test
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const smtpTestBodySchema = z.object({
  to: z.string({ error: 'כתובת אימייל לא תקינה' }).trim().regex(EMAIL_RX, 'כתובת אימייל לא תקינה'),
});

// PUT /api/settings/billing — '' / null / missing clears the rate
const FEE_MESSAGE = 'יש להזין מחיר חיובי או להשאיר ריק';
export const billingSettingsBodySchema = z.object({
  managementFeePerSqm: z
    .union([z.null(), z.undefined(), z.literal(''), z.number(), z.string()])
    .transform((raw, ctx): number | null => {
      if (raw === null || raw === undefined || raw === '') return null;
      const n = typeof raw === 'number' ? raw : Number(raw.trim());
      if (!Number.isFinite(n) || n < 0) {
        ctx.addIssue({ code: 'custom', message: FEE_MESSAGE });
        return z.NEVER;
      }
      return n;
    }),
});

// PUT /api/settings/legal-contact — the rules live in normalizeLegalContact
// (shared with the client-side panel); zod turns its per-field errors into
// issues with the field as path.
export const legalContactBodySchema = z
  .object({ email: z.unknown().optional(), name: z.unknown().optional() })
  .transform((raw, ctx): LegalContact => {
    const normalized = normalizeLegalContact(raw);
    if (!normalized.ok) {
      for (const [field, message] of Object.entries(normalized.errors)) {
        if (message) ctx.addIssue({ code: 'custom', path: [field], message });
      }
      return z.NEVER;
    }
    return normalized.value;
  });

// ── The issue window without an order ("הנפק צ׳יפ", 25/11/2026) ─────────────
// What the window collects besides the chip numbers: the holder's email, a
// renter's lease and its end date (per block), who ordered, and how the new
// chips are paid. Every one of them is optional on the manager's side.

/** A lease already uploaded through POST /api/chips/leases — a save carries
 *  only this reference. The key is the bare `<uuid>.<ext>` that route makes. */
const CHIP_LEASE_KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|jpeg|png|webp)$/;
const chipLeaseRefSchema = z
  .object({
    key: z.string().regex(CHIP_LEASE_KEY_RE, 'קובץ החוזה אינו תקין'),
    name: z.string().trim().min(1, 'קובץ החוזה אינו תקין').max(200, 'שם הקובץ ארוך מדי'),
    mime: z.string().trim().max(100).nullable().optional(),
    size: z.number().int().positive().max(CHIP_ORDER_LIMITS.leaseFileBytes).nullable().optional(),
  })
  .transform((l): ChipLeaseRef => ({ key: l.key, name: l.name, mime: l.mime || null, size: l.size ?? null }));

const chipOptionalEmail = z
  .union([z.literal(''), z.string().trim().toLowerCase().email('כתובת מייל לא תקינה').max(254, 'כתובת מייל לא תקינה')])
  .nullable();

// A day that exists: JavaScript reads 2027-02-30 as the 2nd of March, and
// Postgres refuses it — so the value must come back from a Date as it went in.
const chipDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'תאריך לא תקין')
  .refine((v) => {
    const at = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === v;
  }, 'תאריך לא תקין');

/** The 25/11/2026 fields of ONE group of POST /api/chips (`groups[]`): the
 *  rest of a group is validated by the route as it always was. */
export const chipGroupDetailsSchema = z
  .object({
    holder_email: chipOptionalEmail.optional(),
    lease: chipLeaseRefSchema.nullable().optional(),
    lease_end_date: chipDay.nullable().optional(),
    /** The window's block — the groups of one person share it. */
    block: z.number().int().min(0).max(999).nullable().optional(),
  })
  .transform((g) => ({
    holder_email: g.holder_email || null,
    lease: g.lease ?? null,
    lease_end_date: g.lease_end_date ?? null,
    block: g.block ?? null,
  }));

/** The pickup choice at the end of an issuance (15/12/2026, C1) — absent /
 *  null = none was made; the server decides whether one is required. */
const chipPickupSchema = z
  .enum(['collected', 'ready'], { error: 'יש לבחור „נאסף” או „מוכן לאיסוף”' })
  .nullable()
  .optional();

/** POST /api/chip-orders — "הזמנה חדשה", an order placed in the office
 *  (15/12/2026, section B): the apartment, the resident (role, name, an
 *  optional phone), the quantity, and the payment marking — exactly one of two,
 *  required. No chip number (B4). The amount is what the form SHOWED; the
 *  server computes its own from /settings and refuses a save where they
 *  differ. */
export const staffChipOrderSchema = z
  .object({
    contact_id: z.uuid({ error: 'יש לבחור דירה' }),
    role: z.enum(['owner', 'tenant', 'operator'], { error: 'יש לבחור את הדייר (בעלים, שוכר או מפעיל)' }),
    full_name: z.string().trim().min(2, 'נדרש שם מלא (לפחות שתי אותיות)').max(120, 'השם ארוך מדי'),
    phone: z.string().trim().max(40, 'מספר הטלפון ארוך מדי').nullable().optional(),
    quantity: z.number({ error: 'כמות לא תקינה' }).int('כמות לא תקינה').min(1, 'יש להזמין לפחות צ׳יפ אחד')
      .max(50, 'אפשר להזמין עד 50 צ׳יפים בהזמנה אחת'),
    payment_method: z.enum(['cash', 'bllink'], { error: 'יש לסמן איך שולם: „שולם במזומן” או „שולם בבלינק”' }),
    amount: z.number({ error: 'סכום לא תקין' }).min(0, 'סכום לא תקין').max(10_000_000, 'סכום לא תקין'),
  })
  .transform((b, ctx) => {
    let phone: string | null = null;
    if (b.phone) {
      const v = validatePhone(b.phone);
      if (v.valid) phone = v.normalized;
      else ctx.addIssue({ code: 'custom', path: ['phone'], message: v.error ?? 'מספר טלפון לא תקין' });
    }
    return { ...b, phone };
  });

/** `orderer` + `payment` of POST /api/chips. The amount is what the window
 *  SHOWED; the server computes the real one and refuses a save where the two
 *  differ. "אשראי" is not a value here — it is not active. */
export const chipReceptionSchema = z
  .object({
    orderer: z
      .object({
        name: z.string().trim().max(120, 'שם המזמין ארוך מדי').nullable().optional(),
        phone: z.string().trim().max(40, 'מספר הטלפון ארוך מדי').nullable().optional(),
        email: chipOptionalEmail.optional(),
        street: z.string().trim().max(200, 'הכתובת ארוכה מדי').nullable().optional(),
        city: z.string().trim().max(100, 'שם העיר ארוך מדי').nullable().optional(),
        zip: z.string().trim().max(20, 'מיקוד — 7 ספרות').nullable().optional(),
      })
      .nullable()
      .optional(),
    payment: z
      .object({
        method: z.enum(['cash', 'bank_transfer', 'card', 'none'], { error: 'אמצעי התשלום אינו תקין — רעננו את הדף' }),
        amount: z.number({ error: 'סכום לא תקין' }).min(0, 'סכום לא תקין').max(10_000_000, 'סכום לא תקין'),
        /** method 'card' (26/11/2026): the tracking token of the reception
         *  order the window's card payment paid — the save issues onto it. */
        card_token: z.string().regex(/^[A-Za-z0-9_-]{32,64}$/).optional(),
      })
      .nullable()
      .optional(),
    /** How a PAID save ends (15/12/2026, C1): "נאסף" or "מוכן לאיסוף". The
     *  server requires it when the save makes or settles an order. */
    pickup: chipPickupSchema,
  })
  .transform((b, ctx) => {
    const o = b.orderer ?? {};
    const bad = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: ['orderer', field], message });
    // The name has no minimum here: it defaults to the first chip holder's,
    // and a guest may be known by one letter. An ORDER needs two — the save
    // refuses a payment recorded under a shorter name.
    const name = o.name || null;
    let phone: string | null = null;
    if (o.phone) {
      const v = validatePhone(o.phone);
      if (v.valid) phone = v.normalized;
      else bad('phone', v.error ?? 'מספר טלפון לא תקין');
    }
    const street = o.street || null;
    if (street && street.length < 2) bad('street', 'הכתובת קצרה מדי');
    const city = o.city || null;
    if (city && city.length < 2) bad('city', 'שם העיר קצר מדי');
    const zip = o.zip || null;
    if (zip && !/^\d{7}$/.test(zip)) bad('zip', 'מיקוד — 7 ספרות');
    return {
      orderer: { name, phone, email: o.email || null, street, city, zip },
      payment: b.payment ?? null,
      pickup: b.pickup ?? null,
    };
  });

// POST /api/chips — `updates`: holder-snapshot edits of chips ALREADY saved on
// the contact, applied inside the issue transaction. Only the fields present
// are written; phone is normalized here so the db layer stores one format.
const chipHolderUpdateSchema = z
  .object({
    id: z.uuid({ error: 'invalid_chip_id' }),
    holder_name: z.string().trim().nullable().optional(),
    holder_phone: z.string().trim().nullable().optional(),
    resident_role: z
      .string()
      .refine(
        (v) => (CHIP_RESIDENT_ROLES as readonly string[]).includes(v),
        'invalid_resident_role',
      )
      .optional(),
    // 25/11/2026: the block's email, lease (null = taken off) and lease end date.
    holder_email: chipOptionalEmail.optional(),
    lease: chipLeaseRefSchema.nullable().optional(),
    lease_end_date: chipDay.nullable().optional(),
  })
  .transform((u, ctx): ChipHolderUpdate => {
    const out: ChipHolderUpdate = { id: u.id };
    if (u.holder_email !== undefined) out.holder_email = u.holder_email || null;
    if (u.lease !== undefined) out.lease = u.lease;
    if (u.lease_end_date !== undefined) out.lease_end_date = u.lease_end_date;
    if (u.holder_name !== undefined) out.holder_name = u.holder_name || null;
    if (u.holder_phone !== undefined) {
      if (!u.holder_phone) {
        out.holder_phone = null;
      } else {
        const v = validatePhone(u.holder_phone);
        if (!v.valid) {
          ctx.addIssue({ code: 'custom', path: ['holder_phone'], message: v.error ?? 'מספר טלפון לא תקין' });
          return z.NEVER;
        }
        out.holder_phone = v.normalized;
      }
    }
    if (u.resident_role !== undefined) out.resident_role = u.resident_role as ChipResidentRole;
    return out;
  });

export const chipHolderUpdatesSchema = z.array(chipHolderUpdateSchema).max(50, 'too_many_updates');

// POST /api/chips/leases/extend — "הארכת שכירות" of a renter's holder block
// (28/11/2026): the new end date for every chip of that renter, and optionally
// a new lease file (already uploaded through POST /api/chips/leases).
export const chipLeaseExtendSchema = z.object({
  contact_id: z.string().uuid('דירה לא תקינה'),
  chip_ids: z.array(z.string().uuid('צ׳יפ לא תקין')).min(1, 'לא נבחרו צ׳יפים').max(50, 'יותר מדי צ׳יפים'),
  lease_end_date: chipDay,
  lease: chipLeaseRefSchema.nullable().optional(),
});
export type ChipLeaseExtendInput = z.infer<typeof chipLeaseExtendSchema>;

// POST /api/suppliers + PATCH /api/suppliers/:id — `additional_contacts`: the
// supplier's 2nd, 3rd… contact people (the primary one stays in the supplier's
// own fields). The panel always sends the whole list. Same rules as the
// supplier's own phone/email: phone cleaned to one canonical local number
// (cleanPhoneField), email format-checked. A fully blank row is dropped.
// Messages are Hebrew — the supplier panels toast the error as-is.
const SUPPLIER_CONTACTS_MAX = 50;
const supplierContactText = z.string({ error: 'איש קשר נוסף לא תקין' }).trim().default('');
const supplierContactSchema = z
  .object(
    {
      name: supplierContactText,
      phone: supplierContactText,
      email: supplierContactText,
    },
    { error: 'איש קשר נוסף לא תקין' },
  )
  .transform((c, ctx): SupplierContactInput | null => {
    if (!c.name && !c.phone && !c.email) return null;
    let phone = '';
    if (c.phone) {
      const cleaned = cleanPhoneField(c.phone);
      if (!cleaned) {
        ctx.addIssue({ code: 'custom', path: ['phone'], message: 'מספר טלפון לא תקין באיש קשר נוסף' });
        return z.NEVER;
      }
      phone = cleaned;
    }
    if (c.email && !EMAIL_RX.test(c.email)) {
      ctx.addIssue({ code: 'custom', path: ['email'], message: 'כתובת אימייל לא תקינה באיש קשר נוסף' });
      return z.NEVER;
    }
    return { name: c.name, phone, email: c.email };
  });

export const supplierContactsSchema = z
  .array(supplierContactSchema, { error: 'רשימת אנשי הקשר הנוספים לא תקינה' })
  .max(SUPPLIER_CONTACTS_MAX, `ניתן להוסיף עד ${SUPPLIER_CONTACTS_MAX} אנשי קשר נוספים`)
  .transform((rows) => rows.filter((r): r is SupplierContactInput => r !== null));

// POST /api/whatsapp/campaigns — `attachment_ids`: staged uploads (upload order
// is the send order). Count is capped here; ownership + total size are checked
// against the rows in the route.
// POST /api/whatsapp/send — `attachment_ids`: files staged through
// /api/whatsapp/messages/attachments, in send order. A single message is capped
// lower than a broadcast (the send is synchronous, inside the request).
export const messageAttachmentIdsSchema = z
  .array(z.uuid({ error: 'מזהה קובץ מצורף לא תקין' }))
  .max(WHATSAPP_MESSAGE_MAX_FILES, `ניתן לצרף עד ${WHATSAPP_MESSAGE_MAX_FILES} קבצים להודעה`)
  .optional()
  .default([]);

// POST /api/whatsapp/send — `recipients`: the NEW multi-recipient form
// (18/10/2026), one or more raw phone strings from the checkbox picker. Each
// is re-normalised and re-validated against the debtor's own candidate set in
// the route (not here — that needs a DB lookup); this schema only bounds the
// shape and count. Absent/empty → the route falls back to the legacy single
// `phone` field, unchanged.
export const whatsappSendRecipientsSchema = z
  .array(z.string().min(1, 'מספר טלפון ריק'))
  .max(WHATSAPP_SEND_MAX_RECIPIENTS, `ניתן לבחור עד ${WHATSAPP_SEND_MAX_RECIPIENTS} נמענים`)
  .optional();

export const campaignAttachmentIdsSchema = z
  .array(z.uuid({ error: 'מזהה קובץ מצורף לא תקין' }))
  .max(WHATSAPP_ATTACHMENT_LIMITS.maxFiles, `ניתן לצרף עד ${WHATSAPP_ATTACHMENT_LIMITS.maxFiles} קבצים לתפוצה`)
  .optional()
  .default([]);

// ── Finance module ("שקיפות כספית") ──────────────────────────────────────────

const finKindSchema = z.enum(['income', 'expense'], { error: 'סוג לא תקין' });
const finSectionSchema = z.enum(['operating', 'renovation_fund'], { error: 'חלק לא תקין' });
const finNameSchema = z
  .string({ error: 'שם הסעיף הוא שדה חובה' })
  .trim()
  .min(1, 'שם הסעיף הוא שדה חובה')
  .max(80, 'שם הסעיף ארוך מדי (עד 80 תווים)');

// POST /api/finance/categories
export const financeCategoryBodySchema = z.object({
  kind: finKindSchema,
  name: finNameSchema,
  section: finSectionSchema.default('operating'),
  is_hot_water: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

// PATCH /api/finance/categories/:id — kind and section are immutable (the
// section is fixed by the tab the category was created from; a `section` key
// in the body is dropped)
export const financeCategoryPatchSchema = z
  .object({
    name: finNameSchema.optional(),
    is_hot_water: z.boolean().optional(),
    is_active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'אין שדות לעדכון');

// PUT /api/finance/categories/order — the full ordered id list of one kind
export const financeCategoryOrderSchema = z.object({
  ids: z.array(z.uuid({ error: 'מזהה סעיף לא תקין' })).min(1, 'רשימה ריקה').max(200, 'רשימה ארוכה מדי'),
});

const finAmountSchema = z
  .number({ error: 'סכום הוא שדה חובה' })
  .positive('הסכום חייב להיות גדול מ-0')
  .max(9_999_999_999, 'הסכום גדול מדי')
  .refine((v) => Math.round(v * 100) / 100 === v, 'עד שתי ספרות אחרי הנקודה');
const finIsoDateSchema = z.string({ error: 'תאריך תשלום הוא שדה חובה' }).refine(isIsoDate, 'תאריך לא תקין');
const finMonthSchema = z.string({ error: 'חודש הוא שדה חובה' }).refine(isMonthKey, 'חודש לא תקין');
const finCategoryIdSchema = z.uuid({ error: 'סעיף הוא שדה חובה' });
const finDocumentIdsSchema = z
  .array(z.uuid({ error: 'מזהה קובץ לא תקין' }))
  .max(FINANCE_RECEIPT_LIMITS.maxFiles, `ניתן לצרף עד ${FINANCE_RECEIPT_LIMITS.maxFiles} קבצים`)
  .default([]);
const finText = (max: number, label: string) => z.string().trim().max(max, `${label} ארוך מדי (עד ${max} תווים)`).default('');

// POST /api/finance/entries · PATCH /api/finance/entries/:id
// `section` = which tab the line is entered from; the category MUST belong to
// it (resolveEntryInput) — a fund line can never sit on an operating category.
export const financeEntryBodySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('expense'),
    section: finSectionSchema.default('operating'),
    category_id: finCategoryIdSchema,
    amount: finAmountSchema,
    payment_date: finIsoDateSchema,
    supplier_id: z.uuid({ error: 'מזהה ספק לא תקין' }).nullable().default(null),
    supplier_name: finText(200, 'שם הספק'),
    invoice_number: finText(100, 'מספר החשבונית'),
    description: finText(500, 'התיאור'),
    internal_note: finText(2000, 'ההערה'),
    document_ids: finDocumentIdsSchema,
  }),
  z.object({
    kind: z.literal('income'),
    section: finSectionSchema.default('operating'),
    category_id: finCategoryIdSchema,
    amount: finAmountSchema,
    month: finMonthSchema,
    description: finText(500, 'התיאור'),
    internal_note: finText(2000, 'ההערה'),
    document_ids: finDocumentIdsSchema,
  }),
], { error: 'סוג לא תקין' });
export type FinanceEntryBody = z.infer<typeof financeEntryBodySchema>;

// PUT /api/finance/settings — the residents switches; at least one of them.
export const financeSettingsBodySchema = z
  .object({
    show_documents_to_residents: z.boolean({ error: 'ערך לא תקין' }).optional(),
    show_bank_balance_to_residents: z.boolean({ error: 'ערך לא תקין' }).optional(),
  })
  .refine((v) => v.show_documents_to_residents !== undefined || v.show_bank_balance_to_residents !== undefined, 'אין מה לשמור');

// PUT /api/finance/month-status — publish / hide one month for residents,
// and/or set (null = clear) its hand-entered month-end bank balance.
export const financeMonthStatusBodySchema = z
  .object({
    month: finMonthSchema,
    published: z.boolean({ error: 'ערך לא תקין' }).optional(),
    bank_balance: z
      .number({ error: 'יתרת הבנק חייבת להיות מספר' })
      .min(-9_999_999_999, 'הסכום קטן מדי')
      .max(9_999_999_999, 'הסכום גדול מדי')
      .refine((v) => Math.round(v * 100) / 100 === v, 'עד שתי ספרות אחרי הנקודה')
      .nullable()
      .optional(),
  })
  .refine((v) => v.published !== undefined || v.bank_balance !== undefined, 'אין מה לשמור');

// PUT /api/finance/fund-settings — the renovation fund collection target
export const financeFundSettingsBodySchema = z.object({
  target_amount: z
    .number({ error: 'יעד הגבייה הוא שדה חובה' })
    .min(0, 'היעד לא יכול להיות שלילי')
    .max(9_999_999_999, 'הסכום גדול מדי')
    .refine((v) => Math.round(v * 100) / 100 === v, 'עד שתי ספרות אחרי הנקודה'),
});

// ── Owners portal ("פורטל בעלי דירות") ──────────────────────────────────────
// The phone arrives as the resident typed it (any Israeli format, or a foreign
// number with its '+' and country code); the routes normalise it with
// toPortalE164 (src/lib/portal/phone.ts). The schema only checks that SOMETHING
// plausible was typed — 8 chars is the shortest E.164 ('+' + 7 digits) — telling
// an unregistered number apart from a malformed one is the route's job, and
// both get the same answer.

// POST /api/portal/otp/request
export const portalOtpRequestBodySchema = z.object({
  phone: z
    .string({ error: 'מספר טלפון לא תקין' })
    .trim()
    .min(8, 'מספר טלפון לא תקין')
    .max(20, 'מספר טלפון לא תקין'),
  // Omitted = the server's own default (SMS once configured, else WhatsApp —
  // otpChannel.ts#resolveDefaultChannel). Explicit 'whatsapp' is "שלח
  // בוואטסאפ במקום"; a resident can never ASK for a channel this route
  // would not otherwise have picked, only fall back to the one still live.
  channel: z.enum(['sms', 'whatsapp']).optional(),
});

// POST /api/portal/otp/verify
export const portalOtpVerifyBodySchema = z.object({
  phone: z
    .string({ error: 'מספר טלפון לא תקין' })
    .trim()
    .min(8, 'מספר טלפון לא תקין')
    .max(20, 'מספר טלפון לא תקין'),
  code: z
    .string({ error: 'הקוד חייב להכיל 6 ספרות' })
    .trim()
    .regex(/^\d{6}$/, 'הקוד חייב להכיל 6 ספרות'),
});

// POST /api/portal/otp/webotp-diag — a fire-and-forget beacon, no PII (see
// the route for why this exists instead of a client-side Sentry breadcrumb).
export const portalOtpWebotpDiagBodySchema = z.object({
  event: z.enum(['start', 'resolve', 'reject']),
  reason: z.string().trim().max(100).optional(),
});

// PATCH /api/apartments/[apartment]/owner-phones — DETACH, the only write the
// admin screen has (decision 5 of the 03/10/2026 audit): a phone reaches the
// portal through the apartment's owner record and nothing else, so there is no
// add, no rename and no re-activation here. `.strict()` rejects any other key.
export const ownerPhoneDetachBodySchema = z
  .object({
    id: z.uuid({ error: 'מזהה לא תקין' }),
    is_active: z.literal(false, { error: 'אפשר רק לנתק שיוך' }),
  })
  .strict();

// POST /api/apartments/[apartment]/portal-unlock
export const portalUnlockBodySchema = z.object({
  phone: z
    .string({ error: 'מספר טלפון לא תקין' })
    .trim()
    .min(8, 'מספר טלפון לא תקין')
    .max(20, 'מספר טלפון לא תקין'),
});

// POST /api/sync/bllink — the body is OPTIONAL: billing-sync.timer posts none at
// all (scripts/run-bllink-sync.sh), so an absent body must read as {} and behave
// exactly as before. `fresh` is the dashboard button asking for a real Bllink
// scrape first, instead of re-copying the morning snapshot.
export const syncBllinkBodySchema = z.object({
  fresh: z.boolean().optional(),
});

// GET /api/contacts/suggestions/replacement?id= — the phones an owner
// replacement would detach, for its confirmation dialog.
export const ownerReplacementQuerySchema = z.object({ id: z.uuid() });

// POST /api/contacts/suggestions — approve or reject Bllink proposals by id.
// The client sends every id it means to resolve, "אשר הכל" included, so the
// server never has to guess what "all" was at the moment of the click.
//   • approve with SEVERAL ids ("אשר הכל") resolves only the suggestions that
//     do not change portal access — a phone, a link, an unlink and an owner
//     change are approved one by one (03/10/2026), UNLESS every id names the
//     SAME phone on the SAME field (portal_link/portal_unlink): that is one
//     phone's several apartments, not an unrelated batch, and resolves as one
//     decision (17/10/2026, "פישוט גישת פורטל" — see contact_suggestion_resolve);
//   • approve_rename / approve_replace decide ONE owner-name suggestion: a
//     name fix, or a new owner whose predecessor's phones are detached.
export const contactSuggestionsResolveSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.enum(['approve', 'reject']),
    ids: z.array(z.uuid()).min(1, { error: 'missing_ids' }).max(500),
  }),
  z.object({
    action: z.enum(['approve_rename', 'approve_replace']),
    ids: z.array(z.uuid()).length(1, { error: 'one_owner_name_suggestion' }),
  }),
]);

// PATCH /api/issues/[id]/move — a drop on the issues kanban: the column, and
// the card it now sits directly above (null = the bottom of the column). The
// card itself is the [id]; "בוצע" is not a column here — it is a status, and
// stays the [id] PATCH {status:'closed'}.
export const issueBoardMoveBodySchema = z.object({
  column: z.enum(['awaiting', 'today', 'in_progress'], { error: 'invalid_column' }),
  before_id: z.uuid({ error: 'invalid_before_id' }).nullable(),
});

// PATCH /api/decisions/[id] — the metadata of a decision / protocol / balance.
// The file itself is never replaced (replacing = delete + upload again), so no
// field here touches the object. `published` is sent by the list's switch too,
// which is why it is part of the same schema rather than a route of its own.
export const decisionUpdateBodySchema = z.object({
  title: z.string().trim().min(1, { error: 'יש להזין כותרת' }).max(200),
  summary: z.string().trim().max(2000).nullish().transform((v) => (v ? v : null)),
  doc_type: z.enum(DECISION_TYPES, { error: 'יש לבחור סוג מסמך' }),
  decision_number: z.string().trim().max(40).nullish().transform((v) => (v ? v : null)),
  decided_at: z.iso.date({ error: 'יש לבחור תאריך החלטה' }),
  published: z.boolean(),
});

// PUT /api/user-reminders/order — the ids of the tab the user just dragged
// in, top to bottom. Their positions become 0..n-1 in that user's own order;
// a duplicate would give one reminder two places, so the list is unique.
export const reminderOrderBodySchema = z.object({
  ids: z
    .array(z.uuid({ error: 'invalid_id' }), { error: 'invalid_ids' })
    .min(1, { error: 'invalid_ids' })
    .max(500, { error: 'too_many_ids' })
    .refine((ids) => new Set(ids).size === ids.length, { error: 'duplicate_ids' }),
});

// PUT /api/work-items/[kind]/board-preferences — the exact set of lanes the
// viewer wants shown on their /issues or /tasks board, in order. Each element
// is an employee uuid, or the literal sentinel SUPPLIERS_LANE_ID for the
// combined "ספקים" lane (14/10/2026 — it is now a normal, pinnable lane like
// any employee's, see the migration comment on employee_ids). Empty = show
// only the always-on "ממתינים לשיבוץ" strip. A stale employee id (left the
// roster) is dropped at render time, not rejected here.
export const workBoardOrderBodySchema = z.object({
  employeeIds: z
    .array(z.union([z.uuid(), z.literal(SUPPLIERS_LANE_ID)]), { error: 'invalid_ids' })
    .max(200, { error: 'too_many_ids' })
    .refine((ids) => new Set(ids).size === ids.length, { error: 'duplicate_ids' }),
});

// ── Chip orders (/chip-order, 12/11/2026) ──────────────────────────────────

const chipOrderPhone = z
  .string({ error: 'מספר טלפון לא תקין' })
  .trim()
  .min(9, 'מספר טלפון לא תקין')
  .max(20, 'מספר טלפון לא תקין');

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'תאריך לא תקין');

/** The JSON part ("order") of POST /api/public/chip-order (multipart — the
 *  leases ride beside it as lease_<index> files). The price is NOT in here:
 *  the server computes it. */
const chipOrderPersonName = z.string({ error: 'נדרש שם מלא' }).trim().min(2, 'נדרש שם מלא').max(120, 'השם ארוך מדי')
  .regex(/^[\p{L}\p{M}\s'׳"״.\-]+$/u, 'השם יכול להכיל אותיות בלבד')
  .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, 'נדרש שם מלא — שם פרטי ושם משפחה');

const chipOrderEmail = z.string({ error: 'כתובת מייל לא תקינה' }).trim().toLowerCase().email('כתובת מייל לא תקינה').max(254);

/** The JSON part ("order") of POST /api/public/chip-order (multipart — every
 *  renter row's lease rides beside it as lease_<row index>). Redesigned
 *  20/11/2026: every row is ONE PERSON who will hold chips (role, name,
 *  apartment, quantity, phone, email); several rows may share an apartment.
 *  The contact block (phone = the OTP target, email, address in three parts)
 *  belongs to whoever places the order. The price is NOT in here: the server
 *  computes it, per apartment over all its rows. */
export const chipOrderSubmitSchema = z.object({
  phone: chipOrderPhone,
  email: chipOrderEmail,
  addressStreet: z.string({ error: 'נדרשת כתובת מגורים' }).trim().min(2, 'נדרשת כתובת מגורים').max(200, 'הכתובת ארוכה מדי'),
  addressCity: z.string({ error: 'נדרשת עיר' }).trim().min(2, 'נדרשת עיר').max(100, 'שם העיר ארוך מדי'),
  addressZip: z.string({ error: 'מיקוד — 7 ספרות' }).trim().regex(/^\d{7}$/, 'מיקוד — 7 ספרות'),
  /** The order the same browser saved before (26/11/2026: the form saves its
   *  order as soon as the details are complete, and saves it again when they
   *  change before the payment). Absent = a new order. */
  trackingToken: z.string().regex(/^[A-Za-z0-9_-]{32,64}$/).optional(),
  /** The agreement boxes sit under the payment fields and gate the PAYMENT
   *  (the pay button, the wallet buttons) — not the save. Recorded when ticked. */
  acceptTerms: z.boolean().optional(),
  acceptRenterTerms: z.boolean().optional(),
  rows: z
    .array(
      z.object({
        role: z.enum(['owner', 'tenant'], { error: 'נדרש לבחור: בעלים או שוכר' }),
        fullName: chipOrderPersonName,
        apartment: z.string({ error: 'נדרש לבחור דירה' }).trim().min(1, 'נדרש לבחור דירה').max(20, 'נדרש לבחור דירה'),
        chipsCount: z.number({ error: 'כמות לא תקינה' }).int('כמות לא תקינה').min(1, 'כמות לא תקינה')
          .max(CHIP_ORDER_LIMITS.maxChipsPerApartment, CHIP_ORDER_APT_LIMIT_MESSAGE),
        phone: chipOrderPhone,
        email: z.union([z.literal(''), chipOrderEmail]).optional(),
        leaseEndDate: isoDay.nullable().optional(),
        /** A renter row of an order saved before keeps the lease the server
         *  already holds for it (the key it answered with) instead of sending
         *  the file again. The server accepts only a key of THAT order. */
        leaseKey: z.string().regex(/^[0-9a-f-]{36}(\.[a-z0-9]{1,10})?$/, 'invalid_lease_key').optional(),
      }),
    )
    .min(1, 'נדרשת לפחות שורה אחת')
    .max(20, 'עד 20 שורות בהזמנה אחת'),
  /** "הערות" — optional; stored as "הערת המזמין" (orderer_note, 27/11/2026). */
  note: z.string().trim().max(CHIP_ORDER_LIMITS.customerNoteMax, `ההערה ארוכה מדי — עד ${CHIP_ORDER_LIMITS.customerNoteMax} תווים`).optional(),
});

/** PUT /api/settings/chip-orders — one flat price per chip (21/11/2026). */
export const chipOrderSettingsBodySchema = z.object({
  // ≥ ₪1: a free chip would make a ₪0 order, which no processor charges (and the DB refuses).
  // ₪1 is allowed on purpose — the first real charge is a ₪1 test (26/11/2026).
  unitPrice: z.number({ error: 'מחיר לא תקין' }).min(1, 'המחיר חייב להיות לפחות ₪1').max(10_000, 'מחיר לא תקין'),
  pickupText: z.string().trim().max(500, 'הטקסט ארוך מדי'),
  termsText: z.string().trim().max(4000, 'הטקסט ארוך מדי'),
  ordersOpen: z.boolean(),
  // "נתקעת בתשלום?" (28/11/2026): an Israeli mobile, or empty to hide the line.
  // Optional: a /settings tab opened before it existed saves without it.
  helpWhatsapp: z.string().trim().transform((v) => v.replace(/[\s-]/g, ''))
    .refine((v) => v === '' || HELP_WHATSAPP_RE.test(v), 'מספר וואטסאפ לא תקין — נייד ישראלי (05X) או ריק')
    .optional(),
  // The temporary notice of the payment section (02/12/2026). Optional, like
  // the help number: an older tab saves without them.
  payNotice: z.string().trim().max(PAY_NOTICE_MAX, `ההודעה ארוכה מדי — עד ${PAY_NOTICE_MAX} תווים`).optional(),
  payNoticeOn: z.boolean().optional(),
}).refine((v) => v.payNoticeOn !== true || (v.payNotice ?? '').length > 0, {
  message: 'יש לכתוב את נוסח ההודעה לפני שמפעילים אותה',
  path: ['payNotice'],
});

/** POST /api/chip-orders/test-mode — switch the test mode of /chip-order. */
export const chipOrderTestModeBodySchema = z.object({
  action: z.enum(['enable', 'regenerate', 'disable']),
});

/** POST /api/public/chip-order/test-finish — "סיים הזמנת בדיקה". */
export const chipOrderTestFinishBodySchema = z.object({
  trackingToken: z.string().regex(/^[A-Za-z0-9_-]{32,64}$/),
});

/** POST /api/public/chip-order/payplus/session and …/status — the card payment
 *  of an order the browser just created. The tracking token is the only thing
 *  the browser sends: the amount is never read from it. */
export const chipOrderCardBodySchema = z.object({
  trackingToken: z.string().regex(/^[A-Za-z0-9_-]{32,64}$/),
});

/** POST /api/chip-orders/items/[itemId]/registry — "עדכן בכרטיס הדייר": the
 *  holder block's name and phone, as typed in the issue window. */
export const chipOrderRegistryBodySchema = z.object({
  name: z.string().trim().max(120, 'השם ארוך מדי').nullable().optional(),
  phone: z.string().trim().max(40, 'מספר הטלפון ארוך מדי').nullable().optional(),
  /** The block's role (20/11/2026 — one block per person, each with its own
   *  role). Absent = the order's role, as before. */
  role: z.enum(['owner', 'tenant', 'operator']).optional(),
});

/** POST /api/chip-orders/[id]/holders — "שמור שינויים" of the order window
 *  (20/11/2026): every person block (edits + new chip numbers) and the
 *  order's internal note. (The window-global fee fields left on 25/11/2026.) */
export const chipOrderWindowSaveSchema = z.object({
  holders: z.array(z.object({
    id: z.uuid().nullable(),
    item_id: z.uuid(),
    legacy: z.boolean().optional(),
    role: z.enum(['owner', 'tenant', 'operator', 'other', 'staff'], { error: 'תפקיד לא תקין' }),
    full_name: z.string().trim().max(120, 'השם ארוך מדי'),
    phone: z.string().trim().max(40, 'מספר הטלפון ארוך מדי').nullable(),
    email: z.union([z.literal(''), z.string().trim().toLowerCase().email('כתובת מייל לא תקינה').max(254)]).nullable(),
    new_chips: z.array(z.object({
      number: z.string().trim().min(1, 'מספר צ׳יפ ריק').max(64, 'מספר צ׳יפ ארוך מדי'),
      chip_type: z.enum(['physical', 'app']),
    })).max(50, 'יותר מדי מספרים בבלוק אחד בשמירה אחת'),
  })).max(40),
  /** Staff holders removed in the window (only one with no chips is removed). */
  removed_holder_ids: z.array(z.uuid()).max(40).optional(),
  note: z.string().max(2000, 'ההערה ארוכה מדי').nullable().optional(),
  /** "הערה לשומר" (27/11/2026) — absent = untouched. */
  guard_note: chipNoteSchema(GUARD_NOTE_LABEL),
  /** 25/11/2026 — how the EXTRA chips of the save are settled (new numbers
   *  beyond what an apartment line paid for online), as at the reception:
   *  cash or a bank transfer (26/11/2026: two options) makes a reception
   *  order, "ללא חיוב" makes none. The amount is what the window SHOWED; the
   *  server computes the real one. "אשראי" is not a value here — card payment
   *  at the reception is the issue window's ("הנפק צ׳יפ"). */
  extra_payment: z
    .object({
      method: z.enum(['cash', 'bank_transfer', 'none'], { error: 'אמצעי התשלום אינו תקין — רעננו את הדף' }),
      amount: z.number({ error: 'סכום לא תקין' }).min(0, 'סכום לא תקין').max(10_000_000, 'סכום לא תקין'),
    })
    .nullable()
    .optional(),
  /** The completion of an office order (15/12/2026, B7 / C1): "נאסף" or "מוכן
   *  לאיסוף" — required by the server then, refused on any other save. */
  pickup: chipPickupSchema,
});

/** POST /api/chip-orders/[id]/reject */
export const chipOrderRejectBodySchema = z.object({
  reason: z.string({ error: 'נדרשת סיבת דחייה' }).trim().min(2, 'נדרשת סיבת דחייה').max(500, 'הסיבה ארוכה מדי'),
});

/** POST /api/chip-orders/[id]/cancel — "ביטול וזיכוי" of any order
 *  (27/11/2026; "בטל הזמנת קבלה" and "זיכוי" before). The reason is required the first
 *  time; a retry of the remaining steps keeps the reason it was started with
 *  (one sent again is ignored). */
export const chipOrderCancelBodySchema = z.object({
  reason: z.string({ error: 'נדרשת סיבת ביטול' }).trim().min(2, 'נדרשת סיבת ביטול').max(500, 'הסיבה ארוכה מדי').optional(),
});

/** POST /api/chip-orders/[id]/close-by-hand — "סגירה ידנית" (27/11/2026): why
 *  the stuck "ביטול וזיכוי" is closed by hand. Required. */
export const chipOrderCloseByHandBodySchema = z.object({
  reason: z.string({ error: 'נדרשת סיבה לסגירה הידנית' }).trim().min(2, 'נדרשת סיבה לסגירה הידנית').max(500, 'הסיבה ארוכה מדי'),
});

/** POST /api/chip-pickup/[id]/handover — "נמסר" of the guard's pickup screen:
 *  the person of the order who showed an ID (a holder line id, or the
 *  orderer). Required here; whether it is a person of THIS order is checked
 *  against the database, never against the request. */
export const chipPickupHandoverBodySchema = z.object({
  person: z.string({ error: 'יש לבחור מי אסף את הצ׳יפים' }).trim().refine(isPickupPersonKey, 'יש לבחור מי אסף את הצ׳יפים'),
  /** "הערת מסירה" (27/11/2026) — optional. */
  delivery_note: chipNoteSchema(DELIVERY_NOTE_LABEL),
});

/** POST /api/chip-orders/[id]/collected — "נאסף" of the management: the same
 *  person, OPTIONAL (a bare POST, as before, names nobody). */
export const chipOrderCollectedBodySchema = z.object({
  person: z.string().trim().refine(isPickupPersonKey, 'האדם שנבחר אינו חלק מההזמנה').nullable().optional(),
  /** "הערת מסירה" (27/11/2026) — optional. */
  delivery_note: chipNoteSchema(DELIVERY_NOTE_LABEL),
});

/** POST /api/chip-orders/[id]/guard-note — "הערה לשומר" on its own (the
 *  reception window's line of a web order, 27/11/2026). */
export const chipOrderGuardNoteBodySchema = z.object({
  guard_note: chipNoteSchema(GUARD_NOTE_LABEL),
});
