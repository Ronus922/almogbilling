# DESIGN.md — מערכת עיצוב מאסטר (ALMOG CRM)

> **מסמך זה הוא מקור האמת לכל אלמנט UI חדש בפרויקט.**
> כל קומפוננטה ויזואלית חדשה (כפתור, dialog, alert, toast,
> form, card, table, sidebar, וכו') חייבת להתאים לדפוסים
> כאן. בעת אי-ודאות — חזור למסמך, לא להמציא וריאציה חדשה.

**Stack**: Next.js 16 + Tailwind 4 + shadcn/ui + lucide-react.
**שפה**: עברית מלאה, RTL.
**פונט**: Heebo (self-hosted, `src/fonts/` — Fontsource, OFL; מ-03/10/2026 בלי Google Fonts).

---

## 1. עקרונות

1. **RTL-aware**: השתמש ב-`start-*` / `end-*` / `ms-*` / `me-*` / `pe-*` / `ps-*` — לא ב-`left-*` / `right-*` (אלא אם פיזי קריטי, למשל border על קצה הפאנל).
2. **shadcn קודם**: השתמש ברכיבי `@/components/ui/*` הקיימים. בקש להתקין רכיב חדש (`npx shadcn@latest add ...`) רק אם אין מתאים.
3. **Tailwind tokens, לא inline-style**: למעט במקרים של dynamic colors מ-DB (סטטוסים).
4. **Heebo לטקסט, Inter למספרים**: כל טקסט עברי/אנגלי ב-Heebo. **Inter** הוא פונט המספרים המאושר, חשוף דרך ה-utility **`font-num`** (מחווט ב-`layout.tsx` + `globals.css`: `--font-num: var(--font-inter)`) — לשימוש עם `tabular-nums` על סכומים, טלפונים, שעות, ו-tokens מסוג `{{var}}`. אין להחדיר פונט **אחר** (Roboto/Arial וכו').
5. **רוחב קונטיינר**: עמודים בתוך `(app)` משתמשים ב-`max-w-3xl` (טפסים) או full-width (טבלאות / dashboard).

---

## 2. Color Palette

### Semantic

| תפקיד | Token |
|---|---|
| Primary action | `blue-600` (hover `blue-700`) |
| Destructive | `red-600` / `destructive` (hover `red-700`) |
| Success | `emerald-600` (hover `emerald-700`) |
| Warning | `amber-600` |
| Info | `blue-600` / `sky-600` |
| Foreground | `text-foreground`, `text-slate-900` |
| Muted | `text-muted-foreground`, `text-slate-500` |
| Card background | `bg-white` / `bg-card` |
| Page background | `bg-background` / `bg-slate-50/60` (פנים-פאנל) |

### Skin tokens ("ניהול אלמוג" — מוגדרים ב-`globals.css @theme`)

מערכת הסקין הויזואלית. ערכים ליטרליים → Tailwind מייצר utilities (`bg-brand`, `text-ink-2`, `border-line`, `shadow-soft-md` וכו'). **זהו הברנד הקנוני** לצד ה-`blue-600` הסמנטי; השתמש בו בפאנלים מודרניים.

| קבוצה | Utility | Hex |
|---|---|---|
| **Brand** | `bg-brand` / `text-brand` | `#3d5afe` |
| | `bg-brand-dark` | `#2c44e0` |
| | `bg-brand-soft` | `#ecefff` |
| | `border-brand-border` | `#cfd7ff` |
| | `text-brand-text` | `#243bb5` |
| **Ink (טקסט)** | `text-ink` | `#1a2233` |
| | `text-ink-2` | `#5b6479` |
| | `text-ink-3` | `#8a92a6` |
| | `text-ink-ghost` (placeholder/רפאים) | `#b4bacb` |
| **Lines** | `border-line` | `#e8eaf2` |
| | `border-line-soft` | `#eff1f7` |
| | `border-line-strong` | `#d9ddea` |
| **Surfaces** | `bg-app` | `#f5f9fd` |
| | `bg-surface-2` (משטח משני) | `#fafbfe` |
| | `bg-row-hover` | `#f5f7fc` |
| **Shadows** | `shadow-soft-xs` / `shadow-soft-sm` / `shadow-soft-md` | צללים רכים בגוון כחלחל |

**Focus ring מותגי** (שדות בפאנלים מודרניים): `focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-[rgba(61,90,254,0.12)]`.
**אדום חובה/שגיאה** (כוכבית שדה): `#e5484d` (זהה ל-severity האדום ב-§5b).

### Tone Variants (עבור Status / KPI / Sections)

מבסיס Tailwind, באותו patterning של `{tone}-50/100/200/600/700`:

| Tone | bg-soft | text-strong |
|---|---|---|
| **rose** | `bg-rose-50` / `bg-rose-100` | `text-rose-600` / `text-rose-700` |
| **blue** | `bg-blue-50` / `bg-blue-100` | `text-blue-600` / `text-blue-700` |
| **violet** | `bg-violet-50` / `bg-violet-100` | `text-violet-600` |
| **purple** | `bg-purple-50` / `bg-purple-100` | `text-purple-600` |
| **amber** | `bg-amber-50` / `bg-amber-100` | `text-amber-600` / `text-amber-700` |
| **emerald** | `bg-emerald-50` / `bg-emerald-100` | `text-emerald-600` |
| **sky** | `bg-sky-50` | `text-sky-600` |
| **slate** | `bg-slate-50` / `bg-slate-100` | `text-slate-500` / `text-slate-600` |

### Status colors מ-DB (statuses table)

לסטטוסים משפטיים — צבע hex נשמר ב-`statuses.color` ונרנדר עם inline `style={{ backgroundColor: hex }}`. טקסט תמיד `text-slate-900`. **לא** מחליפים ל-Tailwind tokens.

### Category colors מ-DB (reminder_categories table)

אותו עיקרון: צבע קטגוריית תזכורת נשמר ב-`reminder_categories.color` (hex שהמשתמש בוחר) — **דאטה, לא טוקן עיצוב**. נרנדר עם inline `style={{ backgroundColor: hex }}` כנקודת-צבע ברשימת הקטגוריות וכפס-צד (side-stripe) על כרטיס התזכורת. בורר הצבע מציע פלטה מותגית (`REMINDER_CATEGORY_COLORS` ב-`@/lib/constants/userReminders`) **וגם** קלט hex חופשי. תזכורת ללא קטגוריה → פס ניטרלי `UNCATEGORIZED_COLOR` (`#e8eaf2`, תואם `border-line`). אין להמיר את צבעי הקטגוריות ל-Tailwind tokens.

---

## 3. Typography

### Page-level

| שימוש | className |
|---|---|
| Page title | `text-2xl font-extrabold` |
| Section heading (in panel) | `text-[26px] font-semibold text-slate-900` |
| Card title | `text-lg font-bold` / `text-base font-semibold` |
| Subheading | `mt-1 text-sm text-muted-foreground` |
| Toolbar title | `text-xl font-bold text-slate-800` + `text-sm text-slate-400` count |

### Body / Inline

| שימוש | className |
|---|---|
| Body | `text-sm` |
| Caption / chip | `text-xs` |
| Form label | `text-base font-medium text-muted-foreground` (פאנל) / `text-sm font-medium` (auth) |
| Numeric data | `font-num tabular-nums` (Inter — חובה לכסף, טלפונים, שעות, ו-tokens `{{var}}`) |

**Font weights**: `font-extrabold` (800) > `font-bold` (700) > `font-semibold` (600) > `font-medium` (500) > `font-normal` (400).

---

## 4. Spacing

Stack rhythms בשימוש בפרויקט: `gap-1.5` / `gap-2` / `gap-3` / `gap-4` / `gap-5` / `gap-6` / `gap-8`.
Padding nominals: `p-3` / `p-4` / `p-5` / `p-6` / `p-8` / `p-10`.
**העדף `space-y-{n}` בין סקשנים, `gap-{n}` בתוך flex/grid.**

---

## 5. Buttons

> **עודכן 15/06/2026 — מערכת הכפתורים הקנונית היא ה"מערכת השטוחה" (Flat).**
> ראה הסקשן **"כפתורים / Buttons — מערכת שטוחה (Flat System)"** בתחתית המסמך —
> הוא מקור-האמת לצבעים, גבהים, רדיוסים ו-variants של כל כפתור. הצבעים/הגבהים
> שמתוארים כאן ב-§5 (למשל `bg-blue-600`, `h-9`) **הוחלפו** על-ידי המערכת השטוחה
> (primary = `#3D5AFE` flat, גובה ברירת-מחדל 44px). הדפוסים המבניים שב-§5 (icon
> button + tooltip, floating-round send, disabled placeholder) **עדיין תקפים**.

### Primary (default Button variant)

```tsx
<Button type="submit" className="gap-2 bg-blue-600 text-white hover:bg-blue-700">
  <Save className="h-4 w-4" /> שמור שינויים
</Button>
```

- גובה default = `h-9` (sm) / Button של shadcn.
- Full-width בטפסים: `className="w-full"`.

### Secondary / Outline

```tsx
<Button variant="outline">סגור</Button>
```

### Destructive

```tsx
<Button className="bg-destructive text-white hover:bg-destructive/90">צא ללא שמירה</Button>
```

או דרך `<AlertDialogAction>`.

### Icon buttons (square, w/ tooltip)

```tsx
<Tooltip>
  <TooltipTrigger render={<span className="block" />}>
    <Button type="button" variant="outline" size="icon" disabled aria-label="הדפסה">
      <Printer className="h-4 w-4" />
    </Button>
  </TooltipTrigger>
  <TooltipContent>בקרוב</TooltipContent>
</Tooltip>
```

### Plain icon (no border, e.g. row actions)

- צבעים סמנטיים: Archive=`text-orange-500`, WhatsApp=`text-green-500`, Comment=`text-slate-400`
- Hover: גוון כהה יותר (`hover:text-orange-600`).
- Disabled: שמור צבע + `disabled:cursor-default`. תוצמד `<Tooltip>` "בקרוב".

### Special — disabled placeholder action (עתידי)

**אסור** להשתמש ב-`bg-blue-500 disabled:opacity-80` שגורם לכפתור להיראות clickable בזמן disabled. במקום:

```tsx
<button
  disabled aria-disabled
  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400 ring-1 ring-slate-200 cursor-not-allowed"
>
  <Send className="h-4 w-4" /> שלח ווטסאפ
  <Lock className="h-3 w-3 ms-auto opacity-70" />
</button>
```

עם Tooltip "בקרוב — Slice X".

### Floating round (Send בתוך Textarea)

```tsx
<button
  className={cn(
    'absolute bottom-2 end-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition-colors',
    canSend ? 'bg-blue-600 text-white hover:bg-blue-700'
            : 'bg-slate-200 text-slate-400 cursor-not-allowed',
  )}
>
  <Send className="h-4 w-4" />
</button>
```

---

## 5b. Sync & Import indicator (LastImportIndicator pattern)

אינדיקטור טריות-נתונים לדשבורד. מציג **שני טיימסטמפים מובחנים** (עודכן 11/09/2026):
**נתוני בלינק נכונים ל-** (`sync_runs.source_run_at` של הסנכרון המוצלח האחרון — הרגע
שבו בלינק נסרק בפועל; **מניע את ה-severity**) ו**סנכרון אחרון** (הריצה האחרונה מ-`sync_runs`,
עם תוצאתה: הצליח / נכשל + השלב). לעולם לא מציגים את זמן ההעתקה כאילו הוא זמן הנתון —
מ-25/08 עד 11/09/2026 המחוון הראה "סונכרן לפני דקה" על snapshot בן 17 יום.

### Container — כרטיס לבן, צל רך, צבע לפי severity

```tsx
<div className={cn('flex flex-col gap-3 rounded-2xl border px-5 py-3.5 shadow-soft-xs md:flex-row md:items-center md:justify-between', styles.wrap)}>
```

| Severity | תנאי (גיל הנתון במקור) | bg | border |
|---|---|---|---|
| `ok`     | < 24h                          | `bg-white`        | `border-line` |
| `yellow` | 24h – `BLLINK_MAX_SNAPSHOT_AGE_HOURS` (36) | `bg-[#fff6e6]` | `border-[#e08700]/30` |
| `red`    | מעל הסף / אין סנכרון מוצלח     | `bg-[#feefef]`    | `border-[#e5484d]/30` |

### באנר אדום קבוע (SyncHealthBanner) — מעל ה-KPI, לכל המשתמשים, ללא סגירה

מוצג כשהריצה האחרונה נכשלה, כשהנתון של הסנכרון המוצלח האחרון ישן מהסף, או כשלא
הצליח סנכרון מעולם (`computeSyncHealth`). פלטת danger של §8:
`rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900`, אייקון
`AlertTriangle` ב-chip `bg-white/70 text-[#e5484d]`, `role="alert"`.

**נוסח (11/09/2026) — שלוש שורות קבועות, זהות בכל המצבים (כשל / ישן / מעולם), הטקסטים
ב-`@/lib/dashboard/syncCopy`:**

1. כותרת (`font-bold`): `הסנכרון מול בלינק נכשל — הנתונים אינם מעודכנים`
2. `עדכון אחרון: <source_run_at של הסנכרון המוצלח האחרון, dd.mm.yyyy HH:mm ב-font-num>` — ואם לא היה
   סנכרון מוצלח מעולם: `עדכון אחרון: אין`
3. `אנא נסה שנית בעוד כמה דקות. אם התקלה ממשיכה להופיע, אנא פנה למנהל המערכת, רונן משולם.`

**לא מציגים למשתמש** את השלב, את מקור ההפעלה (ידני/אוטומטי) או את ההודעה הטכנית של ה-CRM —
הם נשמרים ב-`sync_runs` ומוצגים בפאנל ההיסטוריה. **admin בלבד** (`isAdmin`): מתחת לשורה 3 קישור קטן
`פרטים טכניים` — `<details>` נייטיב סגור כברירת מחדל, `<summary>` בסגנון קישור
(`text-xs font-semibold underline underline-offset-2`, `min-h-[44px]` ל-touch target, בלי marker) — שפותח
בלוק `bg-white/60 px-3 py-2 text-xs`: מתי נכשל + מקור, השלב (`SYNC_STAGE_LABELS`), וההודעה המלאה
ב-`dir="auto"` + `[unicode-bidi:plaintext]`. למשתמש שאינו admin הבלוק לא נמצא ב-HTML בכלל.

### צד ימין (start ב-RTL) — chip + שני טיימסטמפים

- chip לוח-שנה: `grid h-10 w-10 place-items-center rounded-xl {iconBg} {iconFg}` (`CalendarSync`).
- שורה ראשית (`font-semibold`): `נתוני בלינק נכונים ל-<תאריך ב-font-num>` או `טרם בוצע סנכרון מוצלח`.
- שורה משנית (`text-sm text-ink-2`): אייקון `RefreshCw` זעיר + `סנכרון אחרון: <תאריך ב-font-num> · הצליח` / `· נכשל — <שלב>` (אדום `#b01b20`) / `טרם בוצע סנכרון` (`text-ink-3`).
- הערת severity (`text-xs opacity-80`) רק כש-severity != `ok`.

### Button — "סנכרן עכשיו" (ירוק gradient, צל ירוק רך)

```tsx
<Button className="h-9 gap-2 rounded-lg bg-gradient-to-l from-[#16a34a] to-[#0c7a37] px-4 text-sm font-bold text-white shadow-[0_4px_14px_rgba(22,163,74,0.3)] hover:brightness-105">
  <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} />
  <span>{syncing ? 'מסנכרן…' : 'סנכרן עכשיו'}</span>
</Button>
```

קורא ל-`POST /api/sync/bllink` (same-origin, admin-only); נרשם ב-`sync_runs`; בכל תוצאה — מרענן מ-`GET /api/sync/status` + `router.refresh()` (כדי שהבאנר יופיע/ייעלם). הצלחה: `toast.success('סונכרנו N דירות')`. כישלון: `toast.error(SYNC_FAILURE_TITLE)` — אותה כותרת כמו הבאנר, בלי טקסט טכני; לעולם לא "הופעל בהצלחה" על כשל.

### Button — "היסטוריה" (admin בלבד)

`<Button variant="secondary" size="sm" className="h-9 gap-2 rounded-lg px-4 text-sm">` עם `History` — פותח את
`SyncHistorySheet` (Sheet §12, `side="left"`): טבלה §9 של 30 הריצות האחרונות ב-4 עמודות שנכנסות ב-55vw בלי גלילה —
זמן + מתחתיו מי הפעיל (מייל / "סנכרון אוטומטי", `text-xs text-slate-500`), תוצאה (pill emerald/rose + מתחתיו
השלב שנכשל או "N דירות" שנכתבו), הודעה (`line-clamp-2` + `title`, `dir="auto"` + `[unicode-bidi:plaintext]` כי טקסט ה-CRM מעורב
עברית/אנגלית), נתון נכון ל-. פאנל קריאה-בלבד: footer עם "סגור" יחיד.

### Button — "ייבוא נתונים" (כחול brand)

```tsx
<Button className="h-9 gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark">
  <Upload className="h-4 w-4" /> <span>ייבוא נתונים</span>
</Button>
```

- מוצג **רק** כש-`isAdmin && severity != 'ok'`. במצב OK אין צורך לדחוף את המשתמש לייבוא.

---

## 5c. Toolbar export / print buttons (Printer · Excel · PDF)

כפתורי-אייקון מרובעים (34px) בטולבר טבלה לייצוא/הדפסה של **כל הסט המסונן הנוכחי**
(טאב + חיפוש + מיון), לא רק העמוד הנראה. בנויים על `Button variant="outline"
size="icon"` עם override של גודל ו-tone, עטופים ב-`Tooltip`, ומציגים `Loader2`
מסתובב בזמן עבודה.

| פעולה | אייקון (lucide) | Tone |
|---|---|---|
| הדפסה | `Printer` | ניטרלי `text-ink-2 hover:bg-row-hover hover:text-ink` |
| ייצוא Excel | `FileSpreadsheet` | ירוק `text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700` |
| ייצוא PDF | `FileText` | אדום `text-red-600 hover:bg-red-50 hover:text-red-700` |

```tsx
<Tooltip>
  <TooltipTrigger render={<span />}>
    <Button type="button" variant="outline" size="icon" onClick={onClick}
      disabled={busy} aria-label={label}
      className={cn('h-[34px] w-[34px] rounded-lg border-line bg-surface-2', tone)}>
      {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
    </Button>
  </TooltipTrigger>
  <TooltipContent>{label}</TooltipContent>
</Tooltip>
```

- **Excel** = ExcelJS (`exceljs`; החליף את SheetJS); כספים כ-numbers אמיתיים (לסיכום באקסל), טלפון כ-string; שם גיליון "חייבים"; קובץ `debtors_YYYY-MM-DD.xlsx`. **באקסל בלבד** (לא ב-PDF/הדפסה) שתי עמודות טקסט נוספות, כל אחת מיד אחרי עמודת הסכום שלה: "חודשים שלא שולמו — דמי ניהול" (אחרי "דמי ניהול") ו-"חודשים שלא שולמו — מים חמים" (אחרי "מים חמים") — נגזרות מ-`monthly_debt` ומפריטי "מים חמים" ב-`details` (`src/lib/export/unpaid-months.ts`), תא ריק כשאין; `numFmt '@'` כדי ש-"01-02/26" לא יהפוך לתאריך.
- **PDF** = `jspdf` + `jspdf-autotable` + **Heebo מוטמע** (`src/lib/pdf-heebo.ts`, base64 subset). jsPDF ללא bidi → היפוך תווי-עברית ידני (מחרוזת שמכילה עברית בלבד) + היפוך סדר העמודות ל-RTL; מספרים/תאריך כ-LTR (התאריך ב-`text()` נפרד כדי לא להתהפך). קובץ `debtors_YYYY-MM-DD.pdf`.
- **הדפסה** = `@media print` (`app/styles/print.css`) שמסתיר `body > *:not(#debtors-print-root)` ומציג רק קומפוננטת print (portal ל-`document.body`); כותרת "טבלת חייבים" + "סה״כ N רשומות" + תאריך + טבלה נקייה (עמודות §6 ללא "פעולות"), `₪` + `tabular-nums`, A4 landscape.
- `toast.success('הקובץ יוצא')` / `toast.error` בכל ייצוא.
- **מודול הצ׳יפים (`/chips`, שתי הלשוניות) — לא הכפתורים האלה ולא ה-PDF הזה:** שם שלושה כפתורי טקסט בעיצוב המודול („הדפסה” · „ייצוא לאקסל” · „הורדה ל-PDF”), וה-PDF נבנה ב-`src/lib/export/list-pdf.ts` — אותן ספריות ואותו Heebo מוטמע, אבל עם ה-bidi של מסמכי הרכש ובלי `jspdf-autotable` (שורה שיש בה עברית ומספר לא יוצאת נכון דרכו). ראו „מודול צ׳יפים — חריג מוצהר”, (ד). ייצוא חדש של רשימה צריך להיבנות על `list-export.ts` / `list-pdf.ts`, לא על ההיפוך הידני שכאן.

## 6. Form Fields

### Input (default size)

- Default: `h-8` (shadcn). **בפאנלים מודרניים השתמש ב-`h-10`** (40px) לאחידות עם Select.
- Number/phone: `dir="ltr"` + `tabular-nums`.
- Padding for icons: `pe-9` (icon end) או `ps-9` (icon start). **חובה לרפד את הצד של האייקון** — אחרת הטקסט/placeholder יושב מתחת לאייקון. אייקון ב-`start-3` ⇒ `ps-9`; אייקון ב-`end-3` ⇒ `pe-9`.
- Focus state: ירש מ-shadcn (ring blue).
- Error state: `border-red-400 bg-red-50 focus:ring-red-200`.

### Clearable search input (חיפוש עם X)

שדה חיפוש עם אייקון `Search` ב-start וכפתור ניקוי `X` ב-end שמופיע **רק כשיש ערך**.
ריפוד משני הצדדים כשה-X נוכח כדי שהטקסט לא יחפוף לאף אלמנט.

```tsx
<div className="relative">
  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
  <Input value={value} onChange={(e) => onChange(e.target.value)}
    className={cn('ps-9', value && 'pe-9')} />
  {value && (
    <button type="button" aria-label="נקה חיפוש" onClick={() => onChange('')}
      className="absolute end-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
      <X className="h-4 w-4" />
    </button>
  )}
</div>
```

- `ps-9` תמיד (אייקון החיפוש); `pe-9` רק כשיש ערך (כפתור ה-X).
- ניקוי מאפס את הסינון של אותו שדה (מחזיר לתצוגה לא-מסוננת לפיו).

### Select (shadcn)

```tsx
<SelectTrigger className="w-full data-[size=default]:h-10">
  <SelectValue placeholder="...">
    {(value) => /* render label, not raw value */}
  </SelectValue>
</SelectTrigger>
```

**חובה**: `SelectValue` עם children-function כשה-`SelectItem` מכיל JSX (לא רק string), אחרת ה-trigger יציג את ה-value הגולמי (UUID).

### Textarea

- shadcn default `min-h-16`.
- אם יש כפתור absolute בפינה (Send) — תוסיף padding בכיוון מתאים: `pb-14` (כפתור תחתון).

### Date Input

- `<Input type="date">`.
- **חובה**: `onClick` שקורא ל-`showPicker()` כדי שלחיצה על כל השדה תפתח את ה-picker (לא רק על האייקון הזעיר):

```tsx
onClick={(e) => {
  const el = e.currentTarget as HTMLInputElement & { showPicker?: () => void };
  try { el.showPicker?.(); } catch { /* fallback to native icon click */ }
}}
className="h-10 cursor-pointer"
```

**חריג יחיד:** סינון טווח התאריכים ברשימות הרכש (`ListFilters`) הוא `DateRangePicker` של הסקיל `datePicker` ולא `<Input type="date">`
— ראו "חריגים מוצהרים". כל שדה תאריך אחר, כולל הטפסים של הזמנת רכש ובקשה להצעת מחיר, נשאר כאן.

### Label

```tsx
<Label htmlFor="..." className="text-base font-medium text-muted-foreground">
  תיאור פעולה
</Label>
```

---

## 7. Validation — מספרי טלפון

### Source of truth

- `src/lib/validation.ts` → `validatePhone(input)` (תוצאה עשירה)
- `src/lib/phone.ts` → `formatPhoneDisplay`, `getPrimaryPhone`, `phoneTelHref` (lenient — מעבד גם נתוני import legacy)

### Rules

| Type | Pattern | דוגמה |
|---|---|---|
| Mobile | 10 ספרות, `/^05[0-9]{8}$/` | `0541234567` |
| Landline | 9–10 ספרות, `/^0[2-9][0-9]{7,8}$/` | `031234567` / `0721234567` |
| International | `/^\+972[0-9]{9}$/` | `+972541234567` |

### `validatePhone(input)` returns

```ts
{ valid: boolean; normalized: string; type: 'mobile'|'landline'|'international'|null; error?: string }
```

Error messages (עברית):

- `'שדה טלפון ריק'`
- `'מספר בינלאומי לא תקין'`
- `'מספר הטלפון קצר מדי'`
- `'מספר הטלפון ארוך מדי'`
- `'מספר טלפון חייב להתחיל ב-0'`
- `'מספר טלפון לא תקין'`

### UI Pattern (in EditPhoneDialog וכל טופס דומה)

```tsx
<Input
  value={phoneInput}
  onChange={(e) => setPhoneInput(e.target.value)}
  placeholder="052-1234567"
  inputMode="tel"
  autoComplete="tel"
  className={cn(error && 'border-red-400 focus-visible:ring-red-200 bg-red-50')}
/>
{error && (
  <p className="mt-1 text-[12px] font-semibold text-red-500 text-right">
    ⚠️ {error}
  </p>
)}
```

### Storage

- ב-DB תמיד **normalized** (digits בלבד, או `+972...` אם בינלאומי).
- ב-UI תמיד דרך `formatPhoneDisplay`.
- בתאי טבלה: `<TableCell dir="ltr" className="tabular-nums">`.

### Validation scope mismatch — נמנע

**אין** ליצור פער בין `isValidPhone` (אישור שמירה) לבין `formatPhoneDisplay` (אישור הצגה). פער כזה גורם לטלפונים שנשמרים ב-DB אך מוצגים כ-"אין", ויוצר רושם של באג שמירה.

---

## 8. Cards & Sections

### Generic Card (shadcn)

```tsx
<Card className="ring-1 ring-slate-200/70 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
  ...
</Card>
```

- Border עדין: `ring-1 ring-slate-200/70` (לא `border` מובהק).
- Shadow מינימלי: `shadow-[0_1px_2px_rgba(15,23,42,0.04)]` — לא `shadow-lg`/`shadow-2xl`.
- Radius: `rounded-xl` (Card default).

### Section עם אייקון בפינה (פאנלים)

ראה `src/components/tenant-detail-panel/Section.tsx` — אייקון-chip בפינה, headerSlot אופציונלי.

```tsx
<div className="flex items-center justify-between gap-2 px-4">
  <h3 className="text-[26px] font-semibold text-slate-900">{title}</h3>
  <div className="flex items-center gap-2">
    {headerSlot}
    <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-lg', ICON_TONES[iconTone])}>
      <Icon className="h-4 w-4" />
    </span>
  </div>
</div>
```

### Auth-style center card

```tsx
<Card className="w-full max-w-md justify-self-center p-8 md:p-10 shadow-xl">
```

### Info / hint banner (in import wizard)

```tsx
<div className="rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">...</div>
```

פלטה: `border-{tone}-200 bg-{tone}-50 text-{tone}-900` עם tone מתאים (blue=info, emerald=success, amber=warning, red=danger).

---

## 9. Tables

מבנה אמיתי מ-`DebtorsTable.tsx`:

### Wrapper

```tsx
<div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
  <Table>...</Table>
</div>
```

### Header row

- `<TableHeader>` עם `[&_tr]:border-b [&_tr]:border-slate-200`
- `<TableRow className="bg-slate-50 hover:bg-slate-50">`
- `<TableHead className="h-11 px-4 text-{align} text-sm font-semibold text-slate-500">`
  - Sort active / hover: `text-slate-700`
  - Special tone (נושא הראשי): `text-orange-500 hover:text-orange-600`

### Sortable header

כפתור `inline-flex items-center gap-1` בתוך `<TableHead>`. אייקון `ArrowUp` / `ArrowDown` עם `opacity-0 group-hover:opacity-40` כשלא פעיל, `opacity-100` כשפעיל.

### Body rows

```tsx
<TableRow className="cursor-pointer border-b border-slate-100 hover:bg-slate-50 h-12">
```

- Border בין שורות: `border-slate-100` (דק יותר מהheader).
- Hover: `bg-slate-50`.

### Cells

- `px-4 py-3 text-{align} text-sm`
- Numeric: `tabular-nums dir="ltr"` + `text-{tone}-{600/700} font-bold`
- Text bold: `font-bold text-slate-900` (apartment number) / `font-medium text-slate-800` (name)
- Muted: `text-slate-500`
- Action cell: `onClick={(e) => e.stopPropagation()}` כדי שמלחיץ אייקון לא יפתח את ה-row click

### Numeric format (₪)

```tsx
const numFmt = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 0 });
const ils = (v: number) => `₪ ${numFmt.format(v)}`;
```

תא: `dir="ltr" className="text-center text-sm font-bold text-{tone}-{600/700} tabular-nums"`.

### Pagination row

- מתחת לטבלה: `flex items-center justify-between text-sm`.
- כפתורי "הקודם / הבא" עם `<ChevronRight />` ו-`<ChevronLeft />` (לוגי-RTL).
- **מ-12/11/2026 טבלה חדשה (או כזו שעוברת לדפדוף שרת) משתמשת ברכיב המשותף `Pagination` — ראה „בקרת עמודים” בסוף הסעיף.** המימושים הנקודתיים שקדמו לו (חייבים, התראות, היסטוריית תפוצות, סריקות) לא הוחלפו — אין שינוי בהם.

---

### טבלה בתוך כרטיס גולל (12/11/2026) — `PortalLogTable contained`, `DebtorsTable`

הפאנל הפתוח של הניווט (§14) משאיר לתוכן ~920px ב-1280, ~650px ב-1024 ו-~460px ב-768, ולכן טבלה רחבה (התחברויות לפורטל ~1250px, חייבים ~1245px) גולשת מכרטיסה בכל רוחבי הלפטופ והטאבלט. הכלל, למסכים האלה ולכל טבלה רחבה שתצטרף:

- **קופסת גלילה אחת, והיא הכרטיס עצמו:** `max-h-[70dvh] overflow-auto rounded-* border` (+ `role="region"`, `aria-label`, `tabIndex={0}` — אזור גולל חייב להיות נגיש במקלדת). הגבלת הגובה ל-70% מהחלון היא מה שמביא את פס הגלילה האופקי למסך: בלעדיה הוא ישב מתחת ל-50 עד 200 השורות. **לא עוטפים `<Table>` של `ui/table.tsx`** — הוא עוטף את ה-`<table>` ב-div `overflow-x-auto` משלו (גלילה כפולה, והכותרת הדביקה נתפסת בו ולא בקופסה); כאן `<table data-slot="table">` חשופה, עם אותם `TableHeader/Row/Head/Cell`.
- **כותרת דביקה על ה-`th`** (לא על ה-`tr`): `sticky top-0 z-10 bg-{הצבע של הכותרת}` ובמקום הקו התחתון `shadow-[inset_0_-1px_0_var(--color-line)]` — ב-`border-collapse` גבול לא נודד עם תא דביק.
- **ערך ארוך נחתך:** `block truncate max-w-*` (בעלים 14–15rem; דירות ו-IP 10rem) ו-`title` עם הערך המלא. ב-`PortalLogTable` זה רק כש-`contained`. **מ-12/11/2026 (סבב שני) גם לשונית "התחברויות לפורטל" בכרטיס הדירה (`PortalLoginsTab`) מפעילה `contained`** — קודם היא נשארה בכוונה על המבנה הישן (`ui/Table` בתוך div גולל שני, פס הגלילה האופקי מתחת ל-200 השורות). הלשונית מציגה **את 200 האירועים האחרונים של הדירה ואינה מדופדפת** (בכוונה; `listPortalEvents` עם התקרה שלו) — הכותרת „200 אירועים אחרונים”. גוף הפאנל גולל אנכית בעצמו, ולכן הקופסה (עד 70% מהחלון) יושבת בתוכו כגלילה פנימית אחת בלבד.
- **עמודת "פעולות" דביקה בטבלת החייבים:** `@container` על הקופסה, ו-`@min-[640px]:sticky left-0` על ה-`th` האחרון ועל התא האחרון בכל שורה (שמאל = קצה הסוף ב-RTL). התא אטום (השורות גוללות מתחתיו) וגוון ה-hover/בחירה שלו הוא הגוון של השורה כבר מעורבב על לבן (`group-hover`). בקופסה צרה מ-640px היא גוללת כמו כל עמודה — אחרת היא תאכל יותר משליש מהרוחב בטאבלט.
- **פילטרים, לשוניות וסרגל כלים מתעטפים לפי רוחב הכרטיס ולא לפי רוחב החלון:** `@container` על עוטף + `@min-[Npx]:` (Tailwind 4), לא `sm:`/`md:`/`lg:`. סיבה: ב-1024px `lg:` כבר דלוק אבל הכרטיס ~650px. ספים: פילטרי הפורטל 340→2 עמודות, 520→3, 820→5; לשוניות החייבים 560→3, 900→6; סרגל החייבים שורה אחת מ-920; חיפוש+טווח ברכש שורה אחת מ-640. `@container` יושב על עוטף דק ולא על כרטיס שיש בו צאצא `fixed`/`sticky` (container-type יוצר containing block).
- **מונחי רצפה בטבלת הרכש** (`DocumentsTable`): `min-w-[900px]` בקשה, `min-w-[820px]` הזמנה — ב-1280 הכרטיס ~918px (~904px עם פס גלילה קלאסי של Windows).
- שומר רגרסיה: `e2e/table-display.spec.ts` (1440/1280/1024/768 — אין גלילת עמוד אופקית, קופסת גלילה אחת, גובה ≤70%, הכותרת דביקה, "פעולות" נגישה, פילטרים/לשוניות לא נחתכים, רכש ב-1280 ללא חריגה, ולשונית הפורטל בכרטיס הדירה: קופסה אחת, בלי עוטף `ui/Table`, כותרת דביקה, ellipsis + `title`).

### בקרת עמודים — `Pagination` (12/11/2026)

`src/components/ui/pagination.tsx` (החישובים הטהורים: `src/lib/pagination.ts`). היום בשימוש במסך „התחברויות לפורטל” (`/admin/portal-log`, **50 שורות לעמוד** — הכרעת רונן); כל טבלה חדשה עם דפדוף שרת משתמשת בו ולא בונה בקרת עמודים משלה.

- **מבנה:** שורת כיתוב + שורת בקרות, מתחת לכרטיס הטבלה (`space-y-4`), `<nav aria-label="דפדוף בין עמודים">`. הכיתוב: **„מציג 51–100 מתוך 398”** (`tabular-nums`, `text-sm text-slate-600`; המספרים הם הסך האמיתי אחרי הסינון). הבקרות: **הקודם · מספרי עמודים · הבא**.
- **RTL:** סדר ה-DOM הוא הקודם, 1…N, הבא — ולכן „הקודם” בימין (קצה ההתחלה) ועמוד 1 מימין לעמוד 2; בכל כפתור ה-chevron מצביע לכיוון שאליו הוא הולך (`ChevronRight` להקודם, `ChevronLeft` להבא, כמו בשורת העמודים שלמעלה).
- **כפתורים:** `<Button>` בגובה 44px (§ כפתורים). הקודם/הבא `secondary`; מספר עמוד — ריבוע 44×44 (`size="icon"`), הנוכחי `default` (מלא, מותג) עם `aria-current="page"`, האחרים `secondary`. עמוד נוכחי לא לוחץ. הקודם מושבת בעמוד 1, הבא בעמוד האחרון.
- **7 משבצות קבועות:** עד 7 עמודים — כולם; יותר — תמיד 7 משבצות כך שהבקרה לא משנה רוחב תוך כדי דפדוף: `1 2 3 4 5 … N` (קרוב להתחלה), `1 … 9 10 11 … N` (באמצע), `1 … N-4 … N` (קרוב לסוף). ה„…” אינו כפתור (`aria-hidden`).
- **לפי רוחב הכרטיס, לא החלון** (container queries, `@container` על עוטף דק): מתחת ל-600px — הקודם · „עמוד 2 מתוך 8” · הבא, והכיתוב מעל; מ-600px — מספרי העמודים; מ-760px — הכיתוב והבקרות בשורה אחת. **בטלפון אין כפתורי מספרים** (שבעה ריבועי 44px לא נכנסים ב-390px) — הקודם/הבא וכיתוב המיקום.
- **מוסתר** כשהכול נכנס בעמוד אחד (`total ≤ pageSize`).
- **חוזה שרת:** `?page=N` (1-מבוסס; כל ערך לא תקין = 1, תקרה 100,000), `limit`/`offset` ב-SQL, `order by created_at desc, id desc` (ה-`id` שובר שוויון — `created_at` אינו ייחודי, ובלעדיו OFFSET מציג שורה פעמיים ומדלג על אחרת), והתשובה `{ events, total, page, page_size }` עם **`total` = כל השורות שהמסננים מתאימים להן** (שאילתת `count(*)` עם אותו `WHERE`). עמוד מעבר לסוף = רשימה ריקה עם ה-`total` האמיתי, והמסך מעביר לעמוד האחרון.
- **במסך (לקוח):** ה-`page` יושב ב-URL לצד הפילטרים (קישור, רענון, Back). מעבר עמוד נעשה ב-`window.history.replaceState` (Next מסנכרן אותו ל-`useSearchParams`) ולא ב-`router.replace` — הדף זהה ורק הנתונים משתנים, אז אין סיבה להריץ מחדש את רכיב השרת (`force-dynamic` עם שליפת סשן) על כל לחיצה; הכיתוב, הכפתורים והשליפה זזים יחד. **שינוי פילטר תמיד חוזר לעמוד 1**; מעבר עמוד שומר את הפילטרים **המופעלים** (אלה שב-URL) ולא נוגע בטופס שהמשתמש באמצע למלא. מעבר עמוד מחזיר את גלילת קופסת הטבלה לראשה ומביא את הקופסה לתצוגה אם גללו מתחתיה. בקשות שהוחזרו שלא לפי הסדר נזרקות (רק הבקשה האחרונה נוחתת).
- **הפינה של כפתור העוזר:** `AgentFab` (קבוע `fixed bottom-6 left-6`, 56px — מוצג לכל איש צוות) יושב על הפינה השמאלית-תחתונה, ובדף שהבקרה היא האלמנט האחרון בו, כשהדף גלול עד הסוף, הוא היה מכסה את „הבא” (הכפתור שנמצא בקצה השמאלי ב-RTL) — נתפס בצילום ב-1440 וב-390. לכן **בדף שהבקרה בסופו מקבלת `className="pb-16"`** (כך שהיא נעצרת מעל ה-FAB), וה-e2e מודד שאף בקרה לא מכוסה בסוף הדף (`elementFromPoint` על פינות הכפתור). בקרה בתוך Sheet/דיאלוג לא צריכה את זה (ה-FAB מאחורי ה-overlay).
- שומרי רגרסיה: `tests/pagination.test.ts` (החישובים), `tests/portal-log-paging.test.ts` (DB אמיתי: 230 שורות, מעל התקרה הישנה — כיסוי מלא פעם אחת ובסדר יציב, סינון וסך על כל הלוג, עמוד מעבר לסוף, ו-`listPortalEvents` של הלשונית עדיין ≤200), `e2e/portal-log-paging.spec.ts`.

---

## 9b. Entity List Cards

תצוגת רשימה של ישויות (משתמשים, ספקים, וכו') בקלפי-שורה במקום
טבלה. השתמש כשיש metadata עשיר (avatar + badges + status) שלא
מתאים לעמודות של טבלה.

### Container

```tsx
<div className="space-y-2">
  {items.map((item) => <Card key={item.id} {...} />)}
</div>
```

### Single card (clickable row)

```tsx
<button
  type="button"
  onClick={() => onSelect(item.id)}
  className="w-full rounded-lg border border-slate-200 bg-white p-4 text-start
             hover:bg-slate-50 transition-colors cursor-pointer
             flex items-center gap-3"
>
  {/* Avatar — sect 23 */}
  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full
                   bg-blue-100 text-blue-700 text-xs font-bold">
    {initials}
  </span>

  {/* Details — center, takes remaining space */}
  <div className="min-w-0 flex-1">
    <div className="text-base font-semibold text-slate-900 truncate">
      {primaryText}
    </div>
    <div dir="ltr" className="text-sm text-muted-foreground tabular-nums truncate text-start">
      {secondaryText}
    </div>
  </div>

  {/* Status dot + label (sect 23 active-dot) */}
  <div className="flex items-center gap-1.5 text-xs text-slate-600 shrink-0">
    <span className={cn('h-1.5 w-1.5 rounded-full',
      isActive ? 'bg-emerald-500' : 'bg-slate-400')} />
    {isActive ? 'פעיל' : 'מושבת'}
  </div>

  {/* Role/category badge */}
  <span className="inline-flex items-center rounded-full px-2.5 py-0.5
                   text-xs font-medium bg-{tone}-100 text-{tone}-700 shrink-0">
    {roleLabel}
  </span>
</button>
```

### Non-clickable variant

אם הקלף אינו לחיץ (למשל הזמנה ממתינה — רק כפתורי inline פעולה
פעילים), השתמש ב-`<div>` במקום `<button>`, וסיר את `cursor-pointer` /
`hover:bg-slate-50`. הצמד את האייקונים ב-cell ייחודי עם
`onClick={(e) => e.stopPropagation()}`.

### Action variant (with inline icon buttons)

בקלף שדורש פעולות inline (resend / cancel וכו'), הוסף את האייקונים
בקצה השמאלי (end ב-RTL) ב-cell עם `stopPropagation`:

```tsx
<div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
  <Tooltip>
    <TooltipTrigger render={<button type="button" className="p-1.5 rounded
                                     text-blue-600 hover:text-blue-700
                                     hover:bg-blue-50 transition-colors" />}>
      <RotateCw className="h-4 w-4" />
    </TooltipTrigger>
    <TooltipContent>שלח שוב</TooltipContent>
  </Tooltip>
  {/* X icon similar with rose tone */}
</div>
```

### Loading state

‏5×–10× שורות `h-20 rounded-lg bg-muted/60 animate-pulse` כתחליף לקלפים
הריאליים (גובה תואם בערך לקלף 1-line של avatar 9×9 + padding 4).

---

## 10. Badges & Pills

### Status pill (config-driven, hex from DB)

```tsx
<span
  className="inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold text-slate-900"
  style={{ backgroundColor: status.color ?? '#e5e7eb' }}
>
  {status.name}
</span>
```

- Default ("רגיל") → `bg-slate-100 text-slate-500` + טקסט "—" אם לא רוצים להבליט.

### Status badge עם אייקון (Header pill)

ראה `StatusBadge.tsx`: `gap-1.5` + `<Scale className="h-3.5 w-3.5" />` אם `showIcon`.

### Counter badge (next to a tab/icon)

```tsx
<span className="inline-flex items-center justify-center text-xs font-bold px-1.5 py-0.5 rounded-full {tone}">
  {count}
</span>
```

### Notification dot (sidebar bell)

```tsx
<span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
  +9
</span>
```

ספירת unread: מציגים את המספר; כש-`unread > 9` מציגים `+9`.

### Notification row (פעמון + דף /notifications)

שורת התראה אחידה — אייקון-chip לפי **`type`** (לא לפי priority), כותרת bold + הודעה
muted + זמן יחסי, ונקודת unread. ה-`type → icon/tone` מגיע **אך ורק** מה-registry
המרכזי `@/lib/notifications/registry` (`getNotificationVisual`) — אין למפות אייקונים/צבעים
ידנית בקומפוננטה. ה-tone ממופה ל-tokens של §2 דרך `TONE_ICON`
(`info`→blue, `warning`→amber, `danger`→rose, `default`→slate); עדיפות → pill דרך
`PRIORITY_PILL` (§10). זמן יחסי דרך `formatRelativeTime` (date-fns + locale `he`).
השורה היא `<li>` flex עם **שני אחים** (אסור button בתוך button): כפתור-תוכן ראשי
(`flex-1`, לחיצה → מסמן נקרא + ניווט) וכפתור **מחיקה** (`Trash2`) בקצה הלוגי. ה-hover
וה-`bg-blue-50/40` עוברים ל-`<li>` עצמו (`group`) כדי שכל השורה תידלק יחד.

```tsx
const v = getNotificationVisual(n.type); const Icon = v.icon;
<li className={cn('group flex items-stretch transition-colors hover:bg-slate-50', !n.is_read && 'bg-blue-50/40')}>
  <button onClick={...} className="flex min-w-0 flex-1 items-start gap-2.5 px-4 py-3 text-start">
    <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', v.toneClass, n.is_read && 'opacity-60')}>
      <Icon className="h-4 w-4" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold text-slate-900">{n.title}</span>
      <span className="block truncate text-xs text-slate-500">{n.message}</span>
      <span className="mt-0.5 block text-[11px] text-slate-400">{formatRelativeTime(n.created_at)}</span>
    </span>
    {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />}
  </button>
  {/* מחיקה (soft-clear שורה בודדת) — touch target w-11, danger tone ב-hover */}
  <button type="button" aria-label="מחק התראה" onClick={() => clearOne(n.id)}
    className="grid w-11 shrink-0 place-items-center text-slate-300 hover:text-rose-600 focus-visible:text-rose-600">
    <Trash2 className="h-4 w-4" />
  </button>
</li>
```

- שורה **נקראה** מוצגת מעומעמת וללא הנקודה הכחולה: כותרת `text-slate-500`, הודעה
  `text-slate-400`, ה-icon-chip `opacity-60`. רקע `bg-blue-50/40` רק ללא-נקראה.
- **לחיצה על שורה = מסמנת נקרא** (`is_read=true`, השורה נדלקת מעומעמת **במקום**); ניווט
  ל-`action_url` + סגירת הפאנל **רק אם יש** url, אחרת הפאנל נשאר פתוח כדי שהחיווי ייראה.
- **מחיקת שורה בודדת** = soft-clear (`PATCH /api/notifications/[id]/clear` → `cleared_at=now()`),
  אופטימי (השורה נעלמת מיד) + עדכון badge מה-`unreadCount` שחוזר. אייקון `Trash2` בגוון
  `text-slate-300` שהופך `rose-600` ב-hover (גוון danger §2). **אין מחיקה קשה** — עקבי עם "נקה הכל".
- בטבלת `/notifications` (§9) אותו `getNotificationVisual` מזין את עמודת "סוג"
  (icon-chip `h-7 w-7` + תווית), המקור הוא pill ניטרלי `bg-slate-100 text-slate-600`,
  והעדיפות `PRIORITY_PILL`. שורה לא-נקראה → `bg-blue-50/40`. עמודת **"מחיקה"** אחרונה
  (`w-16`, מיושרת מרכז) — כפתור `Trash2` (`h-9 w-9 rounded-md`, `stopPropagation` כדי לא
  להפעיל את בחירת השורה) → אותו `/[id]/clear` + toast "ההתראה נמחקה".

### Notification panel (פאנל הפעמון — Popover עם טאבים + 2 פעולות)

ה-Popover של הפעמון הוא ה**חריג המאושר** למוסכמת ה-Side Panel (§12) — נשאר Popover,
רק עשיר יותר. רוחב `w-[380px]`, `dir="rtl"`, `align="end"`, `p-0`. מבנה אנכי:

1. **כותרת + 2 פעולות** (`flex justify-between border-b px-4 py-3`): "התראות" (start);
   ב-end שתי פעולות טקסטואליות — **"סמן הכל כנקרא"** (`text-blue-600`, אייקון `CheckCheck`,
   מוצג כש-`unread>0` → `/read-all`) ו-**"נקה הכל"** (`text-slate-500`, אייקון `Eraser`,
   מוצג כשיש פעילות → `/clear-all`). שתי הפעולות **נפרדות**: read ≠ clear.
2. **רצועת טאבים** (`flex flex-wrap items-center gap-1.5 border-b px-2 py-2`) —
   **גולשת ל-2 שורות** (לא גלילה אופקית) כדי שכל 7 הטאבים יישארו גלויים ב-`w-[380px]`:
   הכל · לא נקראו `[badge unread]` · משימות · תקלות · יומן · וואטסאפ · צ׳אט פנימי.
   ברירת מחדל "הכל". טאב נבחר `bg-blue-50 font-semibold text-blue-700`, אחר
   `text-slate-500 hover:bg-slate-50`; כל טאב = `rounded-md px-3 py-1.5 text-xs whitespace-nowrap`.
   תוויות המודולים מגיעות מ-`SOURCE_MODULE_LABEL`; כל טאב טוען מ-`/api/notifications?tab=<value>`.
3. **רשימה** (`max-h-96 overflow-y-auto`) — שורות לפי הדפוס למעלה; ריק → "אין התראות חדשות"
   (טאב לא-נקראו) / "אין התראות" (אחר).
4. **Footer** (`border-t px-4 py-2.5`): קישור מרוכז "צפה בכל ההתראות" → `/notifications`.

- **סמנטיקת אופציה א'** (ראה Decisions Log): לחיצה/סימון-נקרא → `is_read=true` (השורה נשארת
  בפעיל, יוצאת מטאב "לא נקראו"); "נקה הכל" → `cleared_at=now()` (soft-clear, נעלם מכל
  הטאבים, השורה נשמרת ב-DB); **מחיקת שורה בודדת** (פח בכל שורה) → אותו `cleared_at=now()`
  לשורה אחת (`/[id]/clear`). אין מחיקה קשה בשום מסלול.

---

## 11. KPI Cards

מבנה (`KpiCard.tsx` בDashboard):

```tsx
<Card className="p-5">
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <div className="text-sm text-muted-foreground">{title}</div>
      <div className="mt-2 text-2xl font-extrabold tracking-tight">{value}</div>
      {subtitle && <div className="mt-1 text-xs text-muted-foreground">{subtitle}</div>}
    </div>
    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full', toneBgFg)}>
      <Icon className="h-5 w-5" />
    </span>
  </div>
</Card>
```

**Tone variants**: `bg-{tone}-50 text-{tone}-600`. ראה רשימה ב-Section 2.

### KPI Mini-cards בתוך פאנל (פירוט חובות)

שונה — gradient + ring inset + `tabular-nums text-2xl font-bold`. ראה `tenant-detail-panel/KpiCard.tsx`.

---

## 12. Modals / Sheets / Dialogs

### When to use Sheet vs Dialog

**Project rule (overrides side-panel skill triggers)**: any **CREATE or
EDIT** operation on an entity (user, debtor, supplier, task, status,
etc.) opens in a **Sheet (side panel)** — not a Dialog — even if the
form is simple.

| Pattern | Use |
|---|---|
| **Sheet (side panel)** | All CRUD on entities: create / edit / details / list-of-related |
| **Dialog (modal)** | Confirmation prompts (Confirm/Alert) — destructive actions • Single-field quick edits (e.g. `EditPhoneDialog`) • Static info (about / help) |

This rule supersedes the side-panel skill's "trigger" criteria around
form complexity. Consistency of CRUD UX wins over the cost of a
heavier panel for a 3-field create form. If you find yourself
reaching for `<Dialog>` to build a Create/Edit form, stop and use
`<Sheet>` instead — even for trivial 2-field forms.

### Sheet (full-side panel)

דפוס מלא ב-skill `~/.claude/skills/side-panel/SKILL.md`. עיקרי:

- `<SheetContent side="left" dir="rtl" showCloseButton={false} className="w-full max-w-full p-0 sm:w-[92vw] md:w-[80vw] lg:w-[55vw] lg:min-w-[720px] flex flex-col gap-0 overflow-hidden bg-white">`
- **סולם הרוחב (responsive)** — ‏`55vw` נשאר התנהגות **הדסקטופ**, אבל רק מ-`lg` ומעלה:

  | רוחב מסך | רוחב הפאנל | למה |
  |---|---|---|
  | `<640` | `w-full` | בטלפון הפאנל **הוא** המסך |
  | `640–767` | `92vw` | רמז של backdrop — עדיין נקרא כפאנל, לא כעמוד |
  | `768–1023` | `80vw` | ‏614px ב-768. ‏`min-w-[720px]` כאן היה נותן 94% מהמסך |
  | `≥1024` | `55vw`, רצפה `720px` | התנהגות הדסקטופ המקורית, ללא שינוי |

  הרצפה בפיקסלים (`min-w`) יושבת מאחורי `lg:` בכוונה — ב-`md:` היא הייתה גדולה
  מהמסך עצמו. `max-w-full` מבטיח שהפאנל לעולם לא חורג מה-viewport.
- Header gradient: `bg-gradient-to-bl from-slate-900 via-blue-950 to-blue-900 px-6 py-6 text-white`
- Custom X: `h-11 w-11 rounded-lg border border-white/25 bg-white/5 hover:bg-white/15`
- Body scroll: `flex-1 overflow-y-auto bg-slate-50/60 p-5`
- Footer sticky: `flex-none border-t border-slate-200 bg-white px-5 py-3` + ריווח תחתון
  `pb-[max(0.75rem,env(safe-area-inset-bottom))]`, ובמובייל שתי קבוצות הפעולות
  נערמות (`flex-col-reverse` → שמירה למעלה, ליד האגודל) וחוזרות לשורה אחת מ-`sm`.

### Sheet animation params (in `src/components/ui/sheet.tsx`)

- Overlay: `bg-slate-950/40 transition-opacity duration-[400ms] ease-out`
- Content: `shadow-2xl shadow-slate-900/30 transition duration-[1200ms] ease-[cubic-bezier(0.16,0.84,0.26,1)]`
- Translate: `-translate-x-full` (full off-screen entrance)
- Opacity: `0.4 → 1`

### Dialog (modal centered)

shadcn defaults — `sm:max-w-md` for forms.

```tsx
<Dialog open={...} onOpenChange={...}>
  <DialogContent dir="rtl" className="sm:max-w-md">
    <DialogHeader><DialogTitle>...</DialogTitle></DialogHeader>
    <div className="space-y-3">...</div>
    <DialogFooter className="gap-2">
      <Button variant="outline">ביטול</Button>
      <Button>שמור</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### AlertDialog (confirm דרך destructive)

```tsx
<AlertDialog open={...} onOpenChange={...}>
  <AlertDialogContent dir="rtl">
    <AlertDialogHeader>
      <AlertDialogTitle>האם לצאת ללא שמירה?</AlertDialogTitle>
      <AlertDialogDescription>...</AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>ביטול</AlertDialogCancel>
      <AlertDialogAction onClick={...} className="bg-destructive text-white hover:bg-destructive/90">
        צא ללא שמירה
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

---

## 13. Toasts (Sonner)

mounted ב-`src/app/layout.tsx`: `<Toaster richColors position="top-center" />`.

```tsx
import { toast } from 'sonner';
toast.success('הסטטוס עודכן');
toast.error(`שמירה נכשלה: ${msg}`);
toast.info('...');
```

- **תמיד** עברית קצרה (2-4 מילים).
- **תמיד** ב-success/error אחרי async mutations (PATCH/PUT/POST).
- **אסור** לשלוח `toast.success` בתוך פונקציה שגם יכולה לזרוק — תמיד `try/catch` + ערכים ידועים.

---

## 14. Sidebar — פס קטגוריות + פאנל (11/11/2026)

**מקור-האמת העיצובי: `ref/sidebar-rail/` ("Sidebar B - Rail.html" — מחייב 1:1; ה-README והצילום מלווים אותו).** הסעיף הזה (ואזכורי ה-brand block ב-§15/§32) מחליף את תפריט הצד הקודם — רשימה שטוחה אחת, 266px, עם מצב מכווץ 80px. זה שינוי **ניווט ועיצוב בלבד**: כל פריט שהיה קיים נשאר עם אותו `href`/`module`/`action`/gate לפי תפקיד; מטריצת ההרשאות, ה-route guards ו-`user_permissions` לא נגעו.

תפריט דו-שכבתי: **פס** אייקונים כהה של קטגוריות (72px) ולידו **פאנל** לבן (236px) שמציג את פריטי קטגוריה **אחת**. הקבצים (`src/components/app-shell/`): **קטגוריה שנשאר בה למשתמש פריט מורשה אחד בלבד (כמו „ראשי” ו„הגדרות”, ו„אבטחה” אצל השומר) היא „קטגוריית קישור”: כפתור הפס שלה הוא קישור ישיר לעמוד, בלי פאנל — ראה „קטגוריית קישור” למטה.** קטגוריה עם שני פריטים ומעלה היא „קטגוריית פאנל”.

| קובץ | תפקיד |
|---|---|
| `nav.tsx` | **מקור אמת יחיד** לרשימה ולסינון — `NAV_CATEGORIES` (מזהה, תווית בפס, כותרת, תיאור, אייקון, פריטים), `filterNav(role, can, counts)` → `{ categories }`, `findActive(categories, pathname)`. נצרך ע״י הדסקטופ והמובייל — אסור שתי רשימות. ו-`categoryKind(category)` — הפונקציה היחידה שקובעת אם קטגוריה היא קישור או פאנל (אחרי הסינון), משותפת לדסקטופ ולמובייל. |
| `navIcons.tsx` | אייקוני הניווט (ראה "אייקונים"). |
| `NavRail.tsx` | הרינדור המשותף: `NavRail` (פס + פאנל), `RailButton` (קטגוריית פאנל), `RailLink` (קטגוריית קישור), `NavPanel`, `PanelItem`. |
| `useNavPanel.ts` | ההתנהגות: איזו קטגוריית פאנל מוצגת, האם הפאנל מוצג, פתוח/סגור ושמירה ב-localStorage; `selectCategory` (פאנל) ו-`openLink` (קישור). |
| `useTabletNav.ts` | טאבלט (768–1023px): `useIsTablet` (זיהוי הטווח) ו-`useTabletOverlay` (איזו קטגוריה מוצגת ב-overlay, סגירה ב-Esc ובשינוי route). לא נוגע ב-`almog:sidebar-collapsed`. |
| `Sidebar.tsx` | מעטפת הדסקטופ (`hidden shrink-0 md:flex`). |
| `MobileNav.tsx` | המבורגר + `Sheet` (§15). |

### הקטגוריות (תווית בפס · כותרת הפאנל · שורת התיאור · פריטים לפי הסדר)

| # | בפס | כותרת | תיאור | פריטים |
|---|---|---|---|---|
| 1 | ראשי | ראשי | מבט-על ופעולות מהירות | לוח מחוונים |
| 2 | כספים | כספים וחיובים | חיובים, גבייה ושקיפות כספית | ניהול חיובים · ניהול סטטוס חיובים · סקירה חודשית · סעיפים והגדרות |
| 3 | דיירים | דיירים ותקשורת | דיירים, צ׳אטים וחניות | רשימת דיירים · צ׳אט וואטסאפ · צ׳אט פנימי · חניות ומחסנים |
| 4 | תפוצה | תפוצה | שליחת הודעות לדיירים | תפוצה חדשה · תבניות · היסטוריית תפוצות |
| 5 | תפעול | תפעול ואחזקה | תקלות, משימות ולו"ז | תקלות · משימות · תזכורות · יומן · ניהול אזורים |
| 6 | רכש | רכש וספקים | הצעות מחיר, הזמנות ומסמכים | בקשות והזמנות · ספקים · מסמכים |
| 7 | פורטל | פורטל בעלי דירות | שקיפות והרשאות לבעלי הדירות | החלטות ופרוטוקולים · התחברויות לפורטל · משתמשים |
| 8 | אבטחה | אבטחה וביטחון | בקרת כניסה ומעקב | סריקת כניסה · מסירת צ׳יפים · צ׳יפים |
| 9 | הגדרות (מקובעת בתחתית הפס) | הגדרות | הגדרות מערכת | הגדרות כלליות |
| — | יציאה (בתחתית הפס, בלי פאנל) | | | התנתקות מיידית, `aria-label="התנתק"` |

- שינויי תווית מול התפריט הקודם: „היסטוריה” → „היסטוריית תפוצות”; „הגדרות” (הפריט) → „הגדרות כלליות” (הקטגוריה נקראת „הגדרות”). כותרות העמודים לא השתנו. הגרשיים בתוויות נשארו `׳` (כמו בכל הפרויקט).
- **„צ׳יפים” עבר מ„כספים” ל„אבטחה” (הכרעת רונן, 24/11/2026).** הפריט בלבד זז: אותו `href` (`/chips`) ואותו gate (המודול `chips`) — ההרשאות לא השתנו. התוצאה לפי מי שרואה: **השומר** לא מחזיק אף מודול, ולכן עדיין רואה ב„אבטחה” פריט אחד („סריקת כניסה”) — הקטגוריה נשארת אצלו קישור ישיר ל-`/visitors`; **מי שרואה את שני הפריטים** (אדמין / סופר אדמין) מקבל פאנל רגיל; **מי שמחזיק את מודול הצ׳יפים בלי סריקת הכניסה** (למשל מנהל במטריצת ברירת המחדל) רואה ב„אבטחה” פריט אחד — קישור ישיר ל-`/chips`. „כספים” נשארת עם ארבעה פריטים. נעול ב-`tests/nav-category-kind.test.ts`, ב-`tests/nav-rail-parity.test.ts` וב-e2e (`nav-rail.spec.ts`, `chip-orders.spec.ts` — „the menu: …”).
- **„מסירת צ׳יפים” (`/chip-pickup`) נוסף ל„אבטחה” (הכרעת רונן, 25/11/2026)** — מסך המסירה של השומר (§45), בין „סריקת כניסה” ל„צ׳יפים”, אייקון `ItemHandover` (יד מושיטה). ה-gate **לפי תפקיד**, כמו סריקת הכניסה: `canHandOverChips` (`CHIP_PICKUP_ROLES` — שומר, אדמין, סופר אדמין), לא מודול. **מה שמשתנה לשומר:** יש לו עכשיו שני פריטים ב„אבטחה”, ולכן הקטגוריה היא אצלו **פאנל** עם שני קישורים ולא קישור ישיר (מה שנכתב למעלה ולמטה על „קישור ישיר ל-`/visitors`” אצל השומר נכון עד 24/11/2026). „צ׳יפים” עצמו לא מצטרף אצלו לעולם — זה מודול, ושומר אינו מחזיק מודולים. אדמין וסופר אדמין רואים שלושה פריטים; מי שמחזיק את מודול הצ׳יפים בלי שני מסכי התפקיד עדיין מקבל קישור ישיר ל-`/chips`. נעול ב-`tests/nav-rail-parity.test.ts`, `tests/nav-category-kind.test.ts`, `e2e/nav-rail.spec.ts`, `e2e/visitors.spec.ts`, `e2e/chip-pickup.spec.ts`.
- **קטגוריה מוצגת בפס רק אם נשאר בה פריט מורשה** (כולל „הגדרות”); אין קטגוריות → אין פאנל. הסינון זהה לקודם: `visible` (תפקיד) גובר על `module`+`action`. שומר רואה רק „אבטחה”; צופה (מטריצת ברירת המחדל) רק „כספים”; „משתמשים” (אדמין/סופר אדמין, `canOpenUsersScreen`) תחת „פורטל”. נעולים ב-`tests/nav-rail-parity.test.ts` (שוויון מלא מול הרשימה הישנה, פריט-פריט ולפי תפקיד) וב-`e2e/nav-rail.spec.ts`.
- יכולות פריט שנשמרו: `badge` (רק עם `count` אמיתי — היום רק „בקשות והזמנות”; **בלי מספרי demo, ובלי badge חדש על כפתור קטגוריה**), פריט בלי `href` = „בקרוב” (עמום, Tooltip). פריט פעיל ב-`aria-current="page"`.
- **אין** עוד: כותרת „ניהול אלמוג”, כפתור כיווץ עגול על הקצה, מצב 80px עם tooltips, כותרות-סקשן ברשימה. ללוגו אין התנהגות לחיצה (כמו קודם).

### התנהגות — דסקטופ (md ומעלה)

„קטגוריית המסלול” = הקטגוריה שמכילה את פריט העמוד הנוכחי (`findActive`: הנתיב ומה שתחתיו; **כששני פריטים מתאימים — ה-`href` הארוך גובר**, כך ש-`/settings/users` הוא „משתמשים” ולא גם „הגדרות כלליות”; `exact` נשמר ל-`/finance`).

„הקטגוריה המוצגת” = קטגוריית הפאנל שהפאנל מציג. „העדפת הכיווץ” = הערך ב-`almog:sidebar-collapsed`.

1. בטעינה ובכל שינוי route: עמוד של **קטגוריית פאנל** — היא הקטגוריה המוצגת והפאנל מוצג (אלא אם העדפת הכיווץ אומרת „סגור”); עמוד של **קטגוריית קישור** — הפאנל לא מוצג, והעדפת הכיווץ לא משתנה; עמוד בלי קטגוריה — המצב נשאר כפי שהיה (בטעינה ראשונה: הפאנל לא מוצג).
2. **לחיצה על קטגוריית פאנל לא מנווטת — רק מחליפה את רשימת הפאנל**: פאנל לא מוצג → נפתח ומציג אותה; מציג אחרת → מתחלף; מציג אותה → נסגר. כפתור הכיווץ (חץ כפול, `title="כיווץ תפריט"`) סוגר. **לחיצה על קטגוריית קישור מנווטת ישר לעמוד**; הפאנל מוסתר (גם כשהעמוד כבר הוא העמוד הזה — ההסתרה היא של הלחיצה, לא של ה-route), והעדפת הכיווץ לא משתנה.
3. סימון בפס: פאנל מוצג → הקטגוריה המוצגת; לא מוצג → קטגוריית המסלול, בין שהיא קישור ובין שהיא פאנל (או כלום). סימון בפאנל: **רק** פריט העמוד הנוכחי — בקטגוריה שהעמוד לא שייך אליה אף פריט לא מסומן (לא „הראשון כברירת מחדל”).
4. לחיצה על פריט מנווטת; הפאנל נשאר פתוח; ניווט לא פותח פאנל שהעדפת הכיווץ סגרה.
5. העדפת הכיווץ נשמרת ב-`localStorage` במפתח הקיים `almog:sidebar-collapsed` (`'1'` = סגור; ברירת מחדל פתוח) דרך `useSyncExternalStore` — השרת וה-hydration רואים „פתוח”, הלקוח קורא אחר כך (בלי hydration mismatch). **היא נכתבת רק בפעולת משתמש על קטגוריית פאנל או על כפתור הכיווץ** — סגירה שומרת „סגור”, פתיחה שומרת „פתוח” — ולעולם לא בניווט ולא בלחיצה על קטגוריית קישור. האנימציה (רוחב הפאנל, אותה אנימציה גם בפתיחה וסגירה בעקבות ניווט) נדלקת בלחיצה הראשונה או בשינוי ה-route הראשון, כך ששחזור מצב סגור אחרי רענון לא „מתקפל” לעיני המשתמש.
6. **מ-1024px ומעלה** הפאנל **דוחף** את התוכן (אין overlay) — לא נוגעים ב-`AppShell`/`<main>`. הרוחב המשותף 308px (72+236) מול 266px שהיה: התוכן צר ב-42px כשהפאנל פתוח. **בטווח 768–1023px הפאנל הוא overlay — ראה „טאבלט” למטה.**

### טאבלט (768–1023px) — הפאנל כשכבה (12/11/2026)

**הכרעת רונן.** עם פאנל פתוח כברירת מחדל התוכן קיבל 460px ב-768 (592px ב-900), וה-Header — שזקוק ל-≈636px — איבד את תפריט המשתמש והפעמונים מעבר לקצה. בטווח `md` עד פחות מ-`lg` (בדיוק `md:max-lg:` של Tailwind, 48rem ≤ רוחב < 64rem — ב-media query ה-`rem` הוא 16px של הדפדפן, לא 17px של `<html>`) התפריט מתנהג כך:

- **רק הפס (72px) קבוע בפריסה.** הפאנל סגור כברירת מחדל — **בלי קשר** לבחירה השמורה של המחשב ובלי קשר לכך שהעמוד שייך לקטגוריית פאנל. התוכן מקבל את כל השאר: 696px ב-768, 828px ב-900, 951px ב-1023.
- **לחיצה על קטגוריית פאנל פותחת את הפאנל כשכבה מעל התוכן** (`position:absolute` צמוד לפס, גובה מלא, 236px, `shadow-soft-md`, fade-in 150ms) מעל scrim `bg-slate-950/40` (כמו שכבת ה-Sheet). **התוכן לא זז**, ה-URL לא משתנה. לחיצה על קטגוריה אחרת מחליפה את הרשימה; על אותה קטגוריה — סוגרת.
- **סגירה:** לחיצה על פריט (מנווט וסוגר), לחיצה מחוץ לפאנל (על ה-scrim — הלחיצה לא מגיעה למה שמתחתיו), `Esc` (מחזיר את הפוקוס לכפתור הקטגוריה שפתח), כפתור הסגירה בפאנל (`title="סגירת תפריט"`, אותו כפתור 28×28 של הכיווץ), וכל שינוי route. **Tab החוצה מהסיידבר** (פוקוס שנוחת על משהו מחוץ ל-`aside`) סוגר גם הוא — ה-scrim מעמעם את התוכן, והמקלדת לא אמורה להמשיך לתוכו; `blur` בלי יעד (החלון איבד פוקוס, לחיצה על ה-scrim) אינו Tab החוצה. יציאה מהטווח (שינוי גודל חלון) סוגרת.
- **נשמרות הכרעות 11/11/2026:** לחיצה על קטגוריית פאנל לא מנווטת; קטגוריה עם פריט מורשה אחד (ראשי, הגדרות, ואבטחה אצל השומר…) מנווטת ישר, בלי פאנל; תווית 12px/600; אותה רשימה ואותם gates (`nav.tsx`).
- **`almog:sidebar-collapsed` לא נקרא ולא נכתב בטאבלט.** מצב הפאנל שנשמר למשתמש במחשב נשאר כפי שהיה גם אחרי שימוש באייפד (הלחיצות שם לא מגיעות ל-`useNavPanel`; ה-overlay הוא state זמני ב-`useTabletOverlay`).
- **ידוע, לא תוקן:** כפתור העוזר הצף (`AgentFab`, `z-50`, רק בדשבורד וברשימת הדיירים) נשאר מעל ה-scrim (`z-45` של ה-`aside`), וחלון הצ׳אט שלו (`z-40`) נפתח מתחתיו. הגבהת ה-`aside` מעל `z-50` הייתה מסתירה דיאלוגים ו-Command Palette (⌘K) שנפתחים כשה-overlay פתוח.
- **מימוש:** `Sidebar` מזהה את הטווח (`useIsTablet`, `matchMedia`; השרת וה-hydration אומרים „לא טאבלט”) ומעביר ל-`NavRail` `placement="overlay"`. עד שהלקוח החליט, הפאנל ה-inline מוסתר ב-CSS (`max-lg:hidden` — גם מוציא את הקישורים מסדר הטאב), כך שלא מהבהב פאנל פתוח. ה-`aside` מקבל בטווח הזה בלבד `relative z-[45]` (מעל עמודת התוכן ופסיה הדביקים, מתחת לדיאלוגים ול-popovers ב-z-50). הכול `md:max-lg:` — **מ-1024 ומעלה ומתחת ל-768 שום דבר לא השתנה** (מגירת הטלפון, ברירת המחדל הפתוחה, הדחיפה, השמירה והאנימציה).
- שומר רגרסיה: `e2e/tablet-nav.spec.ts` (768/900/1023: רק הפס, ה-Header שלם, פתיחה/ניווט/Esc/מחוץ/כפתור סגירה, קטגוריית קישור, הבחירה השמורה לא נקראת ולא נכתבת; ו„לא השתנה”: 1024 ו-767).

### קטגוריית קישור (פריט מורשה אחד)

**הכרעת רונן (11/11/2026, סבב שני):** קטגוריה שנשאר בה למשתמש פריט אחד בלבד — לחיצה עליה בפס מנווטת ישר לעמוד; אין לה פאנל ואין תת-תפריט. הסבב הראשון קבע ש„לחיצה על קטגוריה אף פעם לא מנווטת, גם לפריט יחיד” — ההכרעה הזו מחליפה אותו לקטגוריות כאלה בלבד; קטגוריית פאנל נשארת כפי שהיא.

- **הקביעה**: `categoryKind(category)` ב-`nav.tsx`, פונקציה אחת לדסקטופ ולמובייל, **אחרי** סינון ההרשאות ולכל משתמש בנפרד — פריט מורשה אחד = `link`, שניים ומעלה = `panel`, אפס = הקטגוריה לא מוצגת (`filterNav` כבר מסתיר אותה). `filterNav`, מטריצת ההרשאות, ה-route guards ו-`user_permissions` לא השתנו.
- **מי**: תמיד „ראשי” ו„הגדרות” (פריט אחד בקונפיג); ועוד כל קטגוריה שההרשאות קיצצו לפריט אחד — „כספים” לצופה (קישור ל-`/dashboard`), „דיירים” למי שרשאי רק לרשימת הדיירים, וכו׳. השומר רואה רק „אבטחה”, וזה קישור ל-`/visitors`. מ-24/11/2026 יש ב„אבטחה” שני פריטים בקונפיג („סריקת כניסה” ו„צ׳יפים”), ולכן היא קישור רק למי שנשאר לו אחד מהם — השומר (`/visitors`), או מי שמחזיק את מודול הצ׳יפים בלי סריקת הכניסה (`/chips`); למי שרואה את שניהם היא פאנל.
- **הכפתור**: `<a>` (`next/link`) ל-`href` של הפריט, אותו מראה בדיוק של כפתור פאנל (`RailLink`). `aria-current="page"` כשהעמוד הנוכחי הוא הפריט; **בלי** `aria-expanded` ו-`aria-controls`; `data-nav-kind="link"` (כפתור פאנל — `panel`). פריט בלי `href` („בקרוב”) — מושבת באותו אופן כמו בפאנל: עמום, `aria-disabled`, Tooltip „בקרוב”.
- **הכותרת והתיאור** של קטגוריית קישור נשמרים בקונפיג ואינם מוצגים. **אין badge על כפתור הפס** (נשאר החוק: בלי badge חדש על כפתור קטגוריה) — גם לא ל-badge של הפריט היחיד.
- **אין פאנל בכלל** כשלמשתמש אין אף קטגוריית פאנל (השומר): הפס לבדו, 72px.

### מידות וצבעים (מהרפרנס; ערכי px מוחלטים — `html` הוא 17px, ו-rem ייצא 6.25% סטייה)

- **פס**: `w-[72px] bg-rail py-[14px] gap-[4px]`, ממורכז. לוגו `40×40 rounded-[12px] bg-brand` עם `LogoMark` (20px, stroke 2), רווח 10px מתחתיו (padding של עוטף, לא margin). כפתור קטגוריה (`<button>` לפאנל, `<a>` לקישור — אותו מראה): `w-[52px] py-[9px] rounded-[11px]`, אייקון 19px (stroke 1.9), תווית `text-[12px] font-semibold whitespace-nowrap` (12px/600, שורה אחת — הכרעת רונן 11/11/2026, סבב שני; נבדק ב-e2e שאף תווית לא נשברת ולא חורגת מהכפתור), צבע `text-rail-ink`; hover `bg-rail-hover text-white`; פעיל `bg-brand text-white`. „יציאה” — hover `bg-rail-danger-bg text-rail-danger`. מעבר `background/color .13s`.
- **פאנל**: `w-[236px] bg-white`, קו `border-line` משני הצדדים. כותרת: `px-[16px] pt-[18px] pb-[10px]`, שם `text-[15px] font-extrabold text-ink`, תיאור `text-[11.5px] font-medium text-ink-3` (רווח 2px). כפתור הכיווץ `28×28 rounded-[8px]` ב-`top-[16px] end-[10px]`, `text-ink-ghost`, hover `bg-row-hover text-ink`. רשימה: `px-[10px] pt-[4px] pb-[14px] gap-[1px]`. פריט: `gap-[10px] px-[10px] py-[9px] rounded-[9px] text-[13.5px] font-semibold text-ink-2`, אייקון 16px `text-ink-3`; hover `bg-row-hover text-ink`; פעיל `bg-brand-soft text-brand-text` (גם האייקון). מעבר `.12s`.
- **כיווץ**: רוחב הפאנל 236→0 ב-`220ms cubic-bezier(.4,0,.2,1)`, `opacity` ב-`180ms`; התוכן הפנימי `min-w-[236px]` כדי שלא ישבר באנימציה; פאנל סגור `inert` (מחוץ ל-tab order ול-accessibility tree) והקווים שלו נעלמים איתו.
- **טוקנים חדשים** (`globals.css @theme`): `rail` `#141a2e` · `rail-ink` `#8e96b3` · `rail-hover` `rgb(255 255 255 / .07)` · `rail-danger-bg` `rgb(255 80 80 / .14)` · `rail-danger` `#ff9a9a`. כל השאר טוקנים קיימים (`brand`, `brand-soft`, `brand-text`, `ink*`, `line`, `row-hover`).

### סטיות מוצהרות (מהרפרנס ומכללי הפרויקט)

1. **קו מפריד `border-line` בצד הפאנל הפונה לתוכן** (לא ברפרנס): שם התוכן אפור, אצלנו ה-Header לבן וצמוד לפאנל. נעלם כשהפאנל נסגר.
2. **חלון נמוך**: הפס צריך ~698px (נמדד 11/11/2026 אחרי תווית ה-12px: כפתור קטגוריה 58px, 10 כפתורים; היה ~662px). אזור הקטגוריות הוא `overflow-y-auto` בלי פס גלילה בולט (`scrollbar-width:none`); הלוגו למעלה ו„הגדרות”+„יציאה” למטה מקובעים. נעול ב-e2e ב-1366×620.
3. **נגישות**: `aria-current="page"` לפריט, `aria-expanded` + `aria-controls` לכפתורי הקטגוריה, `aria-label` לכפתורים בלי טקסט, `focus-visible` כ-outline פנימי (`-outline-offset-2`; לבן על הפס הכהה, `brand` בפאנל) — כך שלא נחתך בגלילה.
4. **כפתור הכיווץ 28×28 מתחת לכלל ה-44px** — דסקטופ בלבד; בטלפון אין כפתור כיווץ.
5. **תווית 12px/600 בפס** — גדולה מהרפרנס (הרפרנס מציג תווית קטנה בהרבה, מתחת למינימום הטיפוגרפי). הכרעת רונן: קריאות. הכפתור נשאר 52px והפס 72px; הפס גבוה יותר בעקבות השינוי (ראה סעיף 2).
6. **ריפוד לפי הרפרנס, מתחת לטבלת ה-Minimum Padding הכללית**: כפתור קטגוריה `py-[9px]` בלי ריפוד צד (52px קבוע), פריט פאנל `px-[10px] py-[9px]`.
7. **הגלגל בפאנל**: ב-HTML האב-טיפוס אייקון `gear` של הפאנל הוא עיגול בודד (עותק קטוע של הגלגל שבפס); בפאנל משתמשים בגלגל המלא — אותו אייקון כמו בפס. שאר אייקוני הפאנל — כמו ברפרנס, כולל הפשוטים („רשימת דיירים” אדם בודד, „תפוצה חדשה” מגפון בלי ידית, „תזכורות” פעמון בלי לשון).
8. **אייקונים**: ב-lucide-react 1.62 כמעט כל הצורות שברפרנס צוירו מחדש (`credit-card` קיבל קו שני, `shield`/`megaphone` ב-paths אחרים…). נבדקו אוטומטית מול כל 4,352 האייקונים — רק `layout-grid` זהה, והוא ממש מ-lucide; כל השאר `<svg>` inline עם ה-path המקורי ב-`navIcons.tsx`.
9. **קטגוריית קישור** — ברפרנס כל קטגוריה פותחת פאנל; אצלנו קטגוריה עם פריט מורשה אחד היא קישור ישיר בפס, בלי פאנל (ראה „קטגוריית קישור”). הכרעת רונן, סבב שני.

## 15. Header (Top bar)

`src/components/app-shell/Header.tsx` — סרגל עליון מלא-רוחב.

- **Container**: `flex h-16 shrink-0 items-center gap-4 border-b border-line bg-white/90 px-6 backdrop-blur`. יושב **בתוך אזור התוכן בלבד** — לא חוצה מעל הסיידבר (§32). מ-11/11/2026 אין brand block בראש הסיידבר (§14: הפס הכהה נושא רק לוגו 40×40), ולכן אין קו תחתון משותף להתיישר איתו — ה-Header משמר את `h-16` וה-`border-b` שלו.
- **חיפוש** (RTL start / ימין): `<GlobalSearch />` בתוך `flex w-full max-w-[440px] items-center`. ה-slot הוא **טריגר ויזואלי** — `button` `h-11 rounded-[13px] border border-line bg-surface-2 pr-11 pl-2.5` עם אייקון `Search` ב-`absolute right-3.5 text-ink-3`, placeholder `text-ink-3`, ו-`kbd` `⌘K`/`Ctrl K` בקצה (מ-`sm:` ומעלה). לחיצה (או `⌘/Ctrl+K` גלובלי) פותחת את ה-Command Palette — ראה **§31 Global Search**. במובייל (`<md`) ה-slot **מוסתר** (`hidden md:flex`) כדי שההמבורגר יישאר נגיש ולא ייווצר צפיפות — ראה ניווט המובייל למטה.
- **`<div className="flex-1" />`** דוחף את הצד השני לקצה.
- **אזור פעולות** (RTL end / שמאל) `flex items-center gap-2.5`:
  - `NotificationBell` (הרכיב הקיים, badge אדום אמיתי מ-`/api/notifications/unread-count`) — מוצג רק כש-`role !== 'viewer'`.
  - אייקוני quick-link `צ׳אט פנימי` (→ `/chat`) ו-`צ׳אט וואטסאפ` (→ `/messages`), מגודרים ב-`can('internal_chat'|'whatsapp_chat','view')`. סגנון זהה לפעמון: `grid h-[38px] w-[38px] rounded-[10px] border border-line bg-surface-2 text-ink-2 hover:bg-row-hover`. **בלי badge** — אין מקור unread בהדר (החוק: בלי מקור → בלי badge).
  - מפריד `h-[30px] w-px bg-line` (רק אם יש אייקונים).
  - **User-pill**: `Popover`. Trigger = `flex h-[44px] items-center gap-2.5 rounded-[13px] border border-line bg-white` עם avatar `h-[34px] w-[34px] rounded-[10px] bg-brand-soft text-brand-text` (אות ראשונה), שם `text-[13px] font-extrabold` + תפקיד `text-[10.5px] text-ink-3`, ו-`ChevronDown` שמסתובב כשפתוח. הנתונים מהמשתמש המחובר (`useAuth`); התפקיד מ-`roleLabel(user.role)` (לעולם לא מהשם). תוכן ה-Popover: שם + badge תפקיד (`ROLE_STYLES`) + אימייל + כפתור `התנתק` אדום (`signOut`).
- **טאבלט (768–1023px, 12/11/2026):** ה-Header עצמו לא שונה מבחינת מבנה — הוא נכנס במלואו כי הפאנל כבר לא דוחף את התוכן (§14 „טאבלט”): 696px ב-768 מול ≈636px שהוא צריך, והחיפוש (`w-full max-w-[440px]`) הוא זה שמתכווץ כשצריך — ב-`md:max-lg:` גם מתחת לרוחב ה-placeholder שלו (`min-w-0` על העטיפה ועל הכפתור; הטקסט נחתך ב-…), כי המינימום הטבעי שלו (≈325px) הוא מה שדחף את תפריט המשתמש מחוץ למסך כששם המשתמש ארוך. **חריג נוסף, `md:max-lg:` בלבד:** בכפתור המשתמש השם והתפקיד נשארים בשורה אחת (`whitespace-nowrap`), ושם ארוך נחתך (`max-w-[9rem] truncate`) — בלי זה הכפתור נסחט מתחת לרוחבו הטבעי והטקסט נשבר ויצא מגבולות הכפתור (143px במקום 156px). **מחוץ לטווח הזה לא שונה:** ב-1024 עם פאנל פתוח (תוכן 716px) הכפתור עדיין נסחט כך — קיים מראש, לא תוקן (הוראת „אין שינוי מ-1024”).
- הלוגו יושב בראש הפס (§14); ההדר אינו מציג לוגו.
- **ניווט מובייל (drawer)**: `MobileNav` — כפתור המבורגר ב-RTL-start (לפני החיפוש), **`md:hidden` בלבד** (בדסקטופ הסיידבר מכסה; אפס כפילות). סגנון זהה לאייקוני ההדר: `grid h-[38px] w-[38px] rounded-[10px] border border-line bg-surface-2 text-ink-2 hover:bg-row-hover`, אייקון `Menu`. לחיצה פותחת `Sheet` עם **`side="right"`** (`w-auto max-w-full` — **הרוחב לפי התוכן**: 72px כשמוצג רק הפס, 308px = פס 72 + פאנל 236 כשמוצג גם הפאנל, ולעולם לא יותר מרוחב המסך; `bg-white`, `p-0`, `flex-row`, בלי `border-l`, `showCloseButton={false}`) — נפתח מהקצה הפיזי הימני, **אותו צד של הסיידבר** (ב-`ui/sheet.tsx`, מבוסס base-ui, ה-`side` ממומש בתכונות CSS פיזיות `right-0`/`left-0` ולכן **אינו מתהפך לפי dir** — `side="right"` דטרמיניסטי). תוכן ה-drawer = **אותו `NavRail`** כמו בדסקטופ (§14) מאותן קטגוריות מסוננות מ-`nav.tsx`, ב-variant `mobile`: בפתיחה, עמוד של קטגוריית פאנל מציג אותה, ועמוד אחר (קטגוריית קישור, או בלי קטגוריה) מציג רק את הפס, בלי פאנל בכלל; לחיצה על קטגוריית פאנל **רק מחליפה** את הרשימה (ופותחת את הפאנל אם עוד לא מוצג); **לחיצה על קטגוריית קישור מנווטת וסוגרת את ה-Sheet**, כמו לחיצה על פריט; לחיצה על פריט מנווטת וסוגרת את ה-Sheet (`onNavigate`); **אין כיווץ ואין כפתור כיווץ**; פריטי הפאנל `min-h-[44px]` וכפתורי הפס גבוהים מ-44px; „יציאה” מתנתקת. ה-Sheet מפרק את התוכן כשהוא נסגר, ולכן המצב מתאפס לעמוד בכל פתיחה. **אין מצב שלישי**: מ-`md` ומעלה הפאנל דוחף את התוכן, מתחת ל-`md` הכול בתוך ה-Sheet.

---

## 16. Tabs (DebtorsTabs pattern)

תאי-נווט בצורת כפתור-עם-counter. גריד רספונסיבי `grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2`.

- Active: `bg-{tone}-600 text-white` + counter `bg-white/25 text-white`
- Idle: `bg-white text-slate-700 border border-slate-200 hover:bg-slate-50` + counter `bg-{tone}-100 text-{tone}-700`
- Disabled: `cursor-not-allowed opacity-60`
- **חובה**: `cursor-pointer` על הכפתור (לפני ה-disabled CSS) כדי שהיד תופיע על טאבים פעילים.
- **ה-counter = הטבלה (06/10/2026).** המונה של כל טאב סופר בדיוק את השורות שהטאב מציג **תחת החיפוש הנוכחי**
  (`q` / `apt` של סרגל הכלים, שנשארים בכתובת גם במעבר טאב). בלי חיפוש — סך השלב כמו תמיד; עם חיפוש — המונים
  מראים באיזה טאב נמצא מי שחיפשו. אסור להחזיר מצב שבו המונה סופר את כל הבניין בזמן שהטבלה מסוננת
  (`getTabCounts(search)` ו-`listDebtors` חולקים predicate אחד).

---

## 17. Empty / Loading states

### Empty

```tsx
<div className="rounded-lg border bg-card p-12 text-center text-sm text-muted-foreground">
  אין נתונים להצגה. ייבוא ראשון יבצע אכלוס של הטבלה.
</div>
```

### Inline-empty (בתוך section)

```tsx
<p className="text-xs text-slate-400 py-2 text-center">אין הערות עדיין.</p>
```

### Skeleton card variants

- **KPI / section card**: `h-40 rounded-xl bg-muted/60 animate-pulse`
- **Entity list row** (sect 9b): `h-20 rounded-lg bg-muted/60 animate-pulse`
- **Inline thin line**: `h-4 w-{width} rounded bg-muted animate-pulse`

### Spinning icon (sync button)

```tsx
<RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
```

---

## 18. Auth screens

### AuthLayout

- Outer: `auth-gradient` (CSS class) + `flex min-h-screen w-full items-center justify-center px-4 py-10`
- Two-column desktop: `grid w-full max-w-6xl items-center gap-12 lg:grid-cols-2` (FeaturesCard ראשון = visual right ב-RTL)

### Forms

- Card: `w-full max-w-md justify-self-center p-8 md:p-10 shadow-xl`
- Form: `flex flex-col gap-5`
- Heading: `text-2xl font-extrabold` + subtitle `mt-1 text-sm text-muted-foreground`
- Input field group: `space-y-2` (Label + Input)
- Submit: `Button type="submit" className="w-full"`
- Separator with text: `relative` wrapper + `absolute inset-x-0 -top-2.5 mx-auto w-fit bg-card px-2 text-xs text-muted-foreground`

### FeaturesCard

- Headline: `text-3xl font-extrabold leading-snug`
- Feature item: `space-y-4` עם icon-circle `grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600`

### Password requirements list

- Container: `space-y-1`
- Valid: `text-emerald-600` + `<Check className="h-3.5 w-3.5" />`
- Invalid: `text-muted-foreground` + `<Circle className="h-3 w-3" />`

---

## 19. Wizards (Import / multi-step flows)

### Container

- `mx-auto max-w-3xl space-y-6`
- Page heading: `text-2xl font-extrabold` + subtitle

### Step cards

- Card: `Card className="p-8"` (או `p-10` לפעולה מרכזית)
- Header גרידא: `flex items-center gap-2 text-primary` + Icon + label

### File upload step

- Center column: `flex flex-col items-center gap-3 text-center`
- Icon circle big: `grid h-16 w-16 place-items-center rounded-full bg-muted text-muted-foreground`
- CTA: `Button className="mt-2 gap-2"`

### Mode selector (2 options)

- Grid: `grid grid-cols-1 gap-3 md:grid-cols-2`
- ModeOption כפתור:
  - Selected: `border-{tone}-500 bg-{tone}-50`
  - Unselected: `border-{tone}-200 bg-{tone}-50/50 hover:bg-{tone}-50`
  - Radio circle: `grid h-5 w-5 place-items-center rounded-full border-2 border-{tone}-500`

### Stat boxes (preview)

- `rounded-md border p-4 text-center {tone}` עם value `text-2xl font-extrabold`.

### Progress bar (running)

```tsx
<div className="rounded-md border bg-blue-50 p-4">
  <div className="flex items-center justify-between text-sm">
    <span className="font-medium text-blue-900">מעבד...</span>
    <span className="text-blue-900 font-semibold">{pct}%</span>
  </div>
  <Progress value={pct} className="mt-3" />
  <div className="mt-2 text-xs text-center text-blue-800">{processed}/{total}</div>
</div>
```

### Step navigation

- `flex items-center justify-between`
- Back: `variant="outline"` + `<ArrowRight />` (RTL → ימין = "חזור")
- Next: Primary + `<ArrowLeft />` (RTL → שמאל = "הבא")

### Replace confirmation (destructive flow)

- 2-stage Dialog (confirm prompt → admin password input)
- Icon circle: `grid h-12 w-12 place-items-center rounded-full bg-red-100 text-red-600` + AlertTriangle
- Confirm button: `bg-red-600 hover:bg-red-700 text-white`

---

## 20. RTL conventions

- **Logical positioning**: `start-*`, `end-*`, `ms-*`, `me-*`, `pe-*`, `ps-*`.
- **Text alignment**: `text-start` / `text-end` עדיף על `text-right` / `text-left` ברוב המקרים.
- **Icons direction**: לא להשתמש ב-`<ChevronRight>` כשמתכוונים ל"הבא" — ב-RTL "הבא" = שמאל = `<ChevronLeft>`.
- **Numbers / phones**: תמיד עוטפים ב-`dir="ltr"` + `tabular-nums`. כך גם `₪ 9,280` — `dir="ltr"` על התא כדי שה-₪ ישב לפני המספר.
- **Sheet side**: לפי המוסכמה הנוכחית — `side="left"` עם רוחב `sm:w-[55vw]` ואנימציה מ-off-screen-left.

---

## 21. Animation guidelines

- Sheets: 1200ms עם `cubic-bezier(0.16,0.84,0.26,1)` (premium feel).
- Backdrops: 400ms `ease-out` (מהיר, מוכן לאינטראקציה).
- Hover transitions: `transition-colors` בלבד (לא transform).
- Spinners: `animate-spin` רק על אייקון בודד באקטיביות (sync, loading).
- Skeletons: `animate-pulse` על placeholders.
- **לא**: `shadow-2xl` קופצני ב-hover, gradients זוהרים, micro-interactions מוגזמות.

---

## 22. Disabled & Loading states

| מצב | UI |
|---|---|
| Button disabled (Tooltip "בקרוב") | shadcn default או neutral gray (לא צבעוני) |
| Form field disabled | shadcn default `disabled:opacity-50 disabled:bg-input/50` |
| Save button בלי dirty | `disabled` + tooltip אופציונלי |
| Loading button | טקסט "שומר…" + disabled |
| Input loading | spinner ב-`absolute end-3 top-1/2 -translate-y-1/2` |

---

## 23. Misc patterns

- **`<kbd>`** keyboard shortcut: `rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500`
- **Avatar** with initials: `h-9 w-9 rounded-full bg-blue-100 text-blue-700 text-xs font-bold` + 2-letter initials
  - **WhatsApp messages variant** (`messages/components/ChatAvatar.tsx`): `h-10 w-10` עם פלטת ה-WhatsApp הירוקה (`bg-emerald-100 text-emerald-700`); קבוצה → `bg-sky-100 text-sky-600` + אייקון `Users`. כשיש תמונת פרופיל מ-Green API מציג `<img object-cover>` עם `onError` שנופל חזרה לראשי-התיבות (קישורי ה-CDN פגים). זוהי וריאציה מכוונת של מודול ה-WhatsApp — לא להחליף לכחול.
- **Tooltip on disabled button**: לעטוף עם `<TooltipTrigger render={<span className="block" />}>` כדי שה-`disabled` button לא יבלע את ה-pointer events.
- **Active dot** (status indicator): `inline-flex items-center gap-1.5 text-xs text-slate-600` עם `<span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />` (פעיל) או `bg-slate-400` (מושבת/לא פעיל). הצמד טקסט "פעיל"/"מושבת" אחרי הנקודה. בשימוש ב-Entity List Cards (sect 9b).

---

## 24. Email templates

מיקום: `src/templates/email/<name>.ts`. כל template הוא פונקציה שמקבלת
ארגומנטים ומחזירה `{ subject, html, text }`. כל template חייב להיות
רשום ב-`src/lib/email-templates.ts` תחת `renderTemplate()` עם טיפוס
`EmailTemplateName` מורחב.

### כללי HTML למייל

- **inline CSS בלבד** — אין `class`, אין `<style>`, אין Tailwind. רוב
  קליינטי המייל מתעלמים או חוסמים את אלה.
- **hex equivalents** במקום Tailwind tokens (Tailwind לא קיים בקונטקסט
  של המייל):

  | Token | Hex |
  |---|---|
  | `blue-600` | `#2563eb` |
  | `blue-700` | `#1d4ed8` |
  | `slate-900` | `#0f172a` |
  | `slate-500` | `#64748b` |
  | `slate-400` | `#94a3b8` |
  | `slate-200` | `#e2e8f0` |
  | `slate-100` | `#f1f5f9` |
  | `slate-700` | `#334155` |

- `<body dir="rtl" style="font-family:'Heebo',Arial,sans-serif;">` חובה
  על תג ה-body. גם על `<a>` של ה-CTA — חלק מהקליינטים לא יורשים
  font-family לתוך לינקים.
- **Heebo לפי שם בלבד, בלי `<link>` לפונט חיצוני** (מ-03/10/2026 — אין
  תלות ב-Google Fonts בשום מקום בפרויקט). קליינט שיש בו Heebo יציג
  אותו; האחרים נופלים ל-Arial וזה בסדר (Gmail/Outlook web ממילא לא
  טענו את ה-link).
- **Layout**: outer `<table width="100%">` + inner `<table width="600">`
  ממורכז. **לא** `<div>` — Outlook (במיוחד desktop) לא מבין flex/grid.
  ה-Tables משתמשות ב-`role="presentation"` כדי לא לבלבל screen readers.
- **CTA button**: `<a>` עם `display:inline-block` + `background:#2563eb`
  - `color:#ffffff` + `padding:12px 32px` + `border-radius:8px` +
  `font-weight:700` + `text-decoration:none`. אין `<button>` — לא נתמך
  בקליינטים רבים.
- **לוגו = טקסט בלבד** ("אלמוג", `font-size:28px; font-weight:800;
  color:#0f172a`). אין `<img>` — Gmail חוסם תמונות מ-senders לא
  מאומתים, פחות נקודות כשל ופחות סיכון להיכנס לספאם.
- **escape ל-HTML** של כל מחרוזת user-supplied (`userName` וכד') לפני
  הזרקה לתבנית — ראה `escapeHtml()` ב-`reset-password.ts`.

- **מייל של תפוצה** (`src/templates/email/broadcast.ts`, 09/10/2026): הטקסט של המפעיל כמו שהוא — escape מלא,
  שבירות שורה → `<br>`, בתוך אותה מסגרת (לוגו טקסט, טבלה 600, footer) — בלי פנייה ובלי CTA. התבנית **טהורה**
  (מקבלת `site` במקום `appUrl()`), כי ה-worker מרנדר אותה מחוץ ל-Next; ה-footer שלה מ-`footer-core.ts`.

### Plain-text version (חובה)

כל template מחזיר **גם** `text` (גרסת plaintext) ולא רק `html`. סיבה:
deliverability — קליינטי spam-filters מורידים את ה-score לרסיברים שלא
שולחים `text/plain` במקביל ל-`text/html` ב-multipart. ה-`text` חייב
לכלול את ה-`resetUrl` (או כל לינק רלוונטי) במלואו, גלוי לקריאה.

### Sending mechanics

`sendWithRetry({ to, subject, html, text })` מ-`src/lib/email/send.ts`:

- Pool דרך `getTransporter()` ב-`src/lib/email/transporter.ts` (singleton
  על `globalThis` עם hash-cache של user+pass+fromName).
- 3 ניסיונות סך הכל (initial + 2 retries) עם backoff `1s, 2s` רק על
  שגיאות transient (`ETIMEDOUT/ECONNRESET/ECONNREFUSED/ESOCKET/EDNS/
  EHOSTUNREACH` או SMTP 4xx). Auth failures (`EAUTH`) ו-SMTP 5xx →
  throw מיידי.

### Settings

הגדרות ה-SMTP נטענות מ-DB (`app_settings.smtp`); אם אין רשומה — fallback
ל-env (`SMTP_USER` / `SMTP_PASS` / `SMTP_FROM_NAME`). `SMTP_HOST=smtp.gmail.com`
ו-`SMTP_PORT=587` קבועים בקוד (Gmail-only). App Password נשמר ב-DB
מוצפן AES-256-GCM עם `SETTINGS_ENC_KEY`.

---

## 25. Permissions model

המערכת משתמשת ב-2 רמות הרשאה למודול: **צפייה** (view) ו-**עריכה** (edit).

- **צפייה** — פתיחת המודול, קריאת נתונים, ייצוא בסיסי לתצוגה.
- **עריכה** — כל פעולת mutation במודול: יצירה, עדכון, מחיקה, שליחת
  הודעות חיצוניות (WhatsApp/SMS/Email), ייצוא נתונים גולמי. אם
  המשתמש יכול לערוך — הוא יכול לעשות את כל מה שניתן לעשות במודול.

**אין רמת "מחיקה" נפרדת**. ההפרדה הקודמת (view/edit/delete) נמצאה
overengineered — כל מודול מטופל יחידה, וההבחנה בין "עורך טקסט" ל-
"מוחק שורה" לא מצדיקה שדה DB נפרד.

### UI implications

- ב-`PermissionMatrix` יש 2 עמודות בלבד: "צפייה" / "עריכה".
- כפתורי delete/destructive בתוך מודול נפתחים תחת אותו gate של edit.
- ה-Sidebar מסונן לפי view (מודולים ללא view מוסתרים), פרט לפריטים לפי תפקיד (§14: לוח מחוונים, משתמשים).

### תפקיד „שומר” (guard, 08/11/2026) — לא תפקיד מטריצה

התפקיד השביעי והנמוך בהיררכיה. **אינו** תפקיד מטריצה (אין לו שורות `user_permissions` ואי אפשר להעניק לו מודול) ו**אינו** מוגבה
(`isElevatedRole`). המסך היחיד שלו הוא „סריקת כניסה” (§44) והוא מוענק **לפי תפקיד** דרך רשימות היתר (`VISITOR_VIEW_ROLES` /
`VISITOR_CREATE_ROLES` / `VISITOR_MANAGE_ROLES` ב-`constants.ts`; הפרדיקטים ב-`check.ts`). **מ-09/11/2026 המסך פתוח רק ל-`guard`, `admin`
ו-`super_admin`** (עד אז כל 7 התפקידים קראו אותו): ל-`manager`, `viewer`, `cleaner` ו-`maintenance` אין פריט בתפריט, `/visitors` מפנה אותם הביתה
וכל ראוט של המודול מחזיר 403. תפקיד שיתווסף בעתיד נחסם עד שירשם שם.
בתפריט: רק „סריקת כניסה”; בלי פעמון, חיפוש גלובלי, עוזר אישי ותפריט הגדרות. כל שאר הדפים והראוטים מחזירים לו 403 / מפנים אותו
חזרה — הבדיקה האוטומטית היא ה-crawl ב-`e2e/visitors.spec.ts` והשער הסטטי ב-`scripts/check-api-auth.mjs` (handler ש„רק מחובר” חייב לחסום
`isGuardRole`).
**מ-25/11/2026 יש לשומר מסך שני, „מסירת צ׳יפים” (§45)** — גם הוא לפי תפקיד (`CHIP_PICKUP_ROLES`: `guard`, `admin`, `super_admin`;
`canHandOverChips`, `requireChipPickup`), ולכן בתפריט שלו שני פריטים: „סריקת כניסה” ו„מסירת צ׳יפים”. הוא עדיין אינו מחזיק אף מודול:
`/chips`, חלון ההנפקה וכל נקודת קצה אחרת של צ׳יפים והזמנות סגורים בפניו, ושני הנתיבים של מסך המסירה מחזירים לו רק את מה שנחוץ למסירה.
השער הסטטי הורחב בהתאם (נתיבי `/api/chip-pickup` חייבים `await requireChipPickup()` ורשאים לייבא רק מרשימה מותרת של מודולים ושמות; כל נתיב
צ׳יפים אחר — לפי התיקייה או לפי מה שהוא מייבא — חייב הרשאת מודול, תפקיד אדמין או סוד cron).

### Checkbox vs Switch in the matrix

המטריצה משתמשת ב-**תיבות סימון (Checkbox)** ולא ב-Switch. Checkbox
מתאים לבחירה של הרשאה (selection — האם להעניק את ההרשאה הזו), Switch
מתאים להגדרה דחופה (state toggle — האם תכונה פעילה כעת). הרשאות הן
configuration שנקבעת לפני submit / שמירה — ולכן Checkbox.

### Code shape

- `Action = 'view' | 'edit'`
- `ModulePermission = { module, canView, canEdit }`
- `hasPermission(role, perms, module, action)` — super_admin: true תמיד;
  admin: true פרט ל-`SUPER_ADMIN_ONLY`; manager/viewer/cleaner/maintenance (`isMatrixRole`): לפי המטריצה.
  `PUT /api/users/[id]/permissions` שומר לכל תפקיד מטריצה — גם לעובד שטח (עד 10/10/2026 רק מנהל וצופה,
  והמטריצה של עובד בפאנל ענתה 400 על כל סימון).
- `canGrantModule(actorRole, module)` (07/10/2026) — מי רשאי לקבוע מודול במטריצה של
  משתמש אחר (הענקה **וגם** שלילה): סופר אדמין — הכול; אדמין — הכול פרט ל-
  `MATRIX_MANAGEMENT_MODULES` (`users_management`, `roles_management`, `settings` —
  קבוצת הניהול נקבעת לפי תפקיד); כספים ופורטל (`finance`, `portal_*`) נשארים פתוחים
  לאדמין. נאכף ב-`PUT /api/users/[id]/permissions` וב-`permissions` של
  `POST /api/users` (403), ובמטריצה עצמה (שורות נעולות).
- `canOpenUsersScreen(role)` — מסך המשתמשים לפי תפקיד (אדמין + סופר אדמין), לעמוד ולתפריט.

### Matrix component modes

ה-`PermissionMatrix` תומכת בשני מצבים:

- **Auto-save** (UserSidePanel): רק `userId` + `permissions` + `onMutated`.
  כל toggle שולח `PUT /api/users/{userId}/permissions` ומציג toast.
- **Controlled** (InviteUserPanel): `value` + `onChange`. הקומפוננטה לא
  מבצעת קריאת API ולא מציגה toast — ה-parent מחזיק state ושולח כשהוא
  מוכן (למשל יחד עם invite creation).

בשני המצבים `actorRole` (חובה) — מי עורך. מודול ש-`canGrantModule(actorRole, …)` שולל
(לאדמין: משתמשים / הרשאות / הגדרות) מוצג **נעול**: הערך הנוכחי נשמר, שתי תיבות הסימון
`disabled`, ובתא שם המודול — `flex flex-wrap items-center gap-x-2`, השם ולצידו
`text-xs font-normal text-slate-500` „סופר אדמין בלבד”. בלי tooltip ובלי צבע חדש.

### כרטיס הזמנה ממתינה — פעולות לפי סמכות (07/10/2026)

אייקוני „שלח שוב” / „בטל הזמנה” ב-`InviteCard` מוצגים רק כש-`canManage`
(`canManageRole(currentUserRole, invite.role)`): סופר אדמין — כל הזמנה; אדמין — הזמנה למנהל /
צופה / עובד ניקיון / עובד אחזקה. הזמנה לאדמין או לסופר אדמין מוצגת לאדמין **לקריאה בלבד** —
אותו כרטיס בלי אייקוני הפעולה (ה-routes עונים 403 בכל מקרה).

### בחירת תפקיד — אין ברירת מחדל, ושינוי תפקיד לכל תפקיד שבסמכות (10/10/2026)

- **„צור משתמש” (`InviteUserPanel`) נפתח בלי תפקיד:** אף כרטיס ב-`RoleSelector` לא מסומן
  (`value={null}`; כרטיס נבחר = `aria-pressed="true"`), מתחת לכרטיסים `text-xs text-slate-500`
  „בחר תפקיד — אין ברירת מחדל. המשתמש יישמר בדיוק בתפקיד שבחרת.”, ומטריצת ההרשאות / הודעת
  „אינו משתמש במטריצה” מוצגות רק אחרי הבחירה. „צור משתמש” מושבת עד שנבחר תפקיד.
  **למה:** עד 10/10 הטופס נפתח על „מנהל”, ולחיצה שלא נקלטה שלחה `manager` — כך עובד אחזקה
  חדש נכנס ב-09/10 כמנהל עם מטריצת מנהל מלאה.
- **ה-toast נוקב בתפקיד שהשרת שמר** (ה-route מחזיר `role`): „המשתמש נוצר — עובד אחזקה” /
  „המשתמש נוצר והוזמן — עובד אחזקה”; ובשינוי תפקיד בפאנל המשתמש: „התפקיד עודכן — עובד אחזקה”.
- **רשימת התפקידים = מה שהעורך רשאי להקצות** (`canManageRole`): סופר אדמין — כל השישה; אדמין —
  מנהל / צופה / עובד ניקיון / עובד אחזקה. `PATCH /api/users/[id]` מקבל כל תפקיד אמיתי
  (`ROLE_VALUES`) ומשאיר את ההחלטה מי רשאי ל-`canManageRole` — עד 10/10 רשימה קשיחה מיוני
  ענתה 400 „תפקיד לא תקין” לכל מעבר לעובד ניקיון / אחזקה.

### פאנל משתמש מחוץ לסמכות — הודעה וקריאה בלבד (10/10/2026)

כשהעורך פותח משתמש שאינו בסמכותו (`!canManageRole(currentUserRole, user.role)` — אדמין על אדמין,
על סופר אדמין או על עצמו), מעל הטאבים מוצג באנר אזהרה לפי §8
(`role="note"`, `mb-4 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900`):

- על משתמש אחר: „אין לך הרשאה לנהל משתמש בתפקיד „<תפקיד>”. אדמין מנהל רק משתמשים בתפקידים
  שמתחתיו: <הרשימה, מ-`canManageRole`>. הפרטים מוצגים לקריאה בלבד.”
- על החשבון של עצמו (אדמין): „זה החשבון שלך. את הפרטים, התפקיד והסטטוס של חשבון אדמין משנה רק
  סופר אדמין.”

השדות „שם מלא” ו„טלפון” `disabled` כמו שאר הפעולות (תפקיד, השבתה, Google), כך ש„שמור שינויים”
נשאר מושבת — במקום 403 שהגיע רק אחרי שמירה. ה-routes עונים 403 בכל מקרה.

### מחיקת משתמש לצמיתות (`UserSidePanel`, 06/10/2026)

פעולה נפרדת ומובחנת מהשבתה, בטאב „פרופיל” של פאנל המשתמש, **לסופר אדמין בלבד**
(`canDeleteUsers` — allowlist `USER_DELETE_ROLES`, לא מודול במטריצה; אדמין לא רואה אותה):

- **Section** משלה אחרי „כניסה עם Google”: כותרת „מחיקה לצמיתות”, אייקון `Trash2`, `iconTone="rose"`.
  שורת הסבר `text-xs text-slate-500`: „בלתי הפיך — בניגוד להשבתה. תוכן שהמשתמש כתב יישאר במערכת עם שמו.”;
  על החשבון של עצמך: „אי אפשר למחוק את החשבון שלך.” והכפתור מושבת.
- **הכפתור:** `Button variant="destructive"` (אדום מלא `#e5484d` — לא ה-outline האדום של „השבת”),
  `Trash2 h-4 w-4` + „מחק לצמיתות”, `min-h-11` (Touch Target).
- **האישור:** `AlertDialog` לפי §12 — „למחוק את המשתמש לצמיתות?”, התיאור אומר במפורש: הפעולה בלתי
  הפיכה, החשבון יימחק והמשתמש לא יוכל להתחבר, ותוכן שכתב יישאר עם שמו. „חזור” / „מחק לצמיתות” (destructive,
  „מוחק…” בזמן הבקשה). ESC סגור בזמן המחיקה.
- **אחרי:** toast „המשתמש נמחק לצמיתות”, הפאנל נסגר, `router.refresh()` — הרשימה ומוני טאבי התפקידים
  מתעדכנים מה-props. שגיאת שרת (403/409) מוצגת כ-toast עם הנוסח מהשרת.
- בטאב „ממתינים” ההסרה לצמיתות היא „בטל הזמנה” הקיים (מוחק את שורת ההזמנה; סופר אדמין — וגם אדמין,
  להזמנה לתפקיד שבסמכותו, מ-07/10/2026).

---

## 26. WhatsApp template editor (composer panel)

דפוסי ה-UI של חלונית עריכת/יצירת תבנית WhatsApp
(`whatsapp-templates/components/WhatsAppTemplateSheet.tsx`). אזור התוכן
של הפאנל בנוי כ-2 עמודות עם **container query**: טופס מימין, תצוגה
מקדימה חיה משמאל. `<div className="@container">` עוטף
`grid gap-6 @2xl:grid-cols-[minmax(0,1fr)_19rem]` (מתחת לרוחב הזה — נערם).
רקע הגוף: `bg-surface-2`. מרווח בין שדות: `space-y-6`.

### Field label (variant פאנל מותגי)

תווית מודגשת לפאנלי composer: `text-[13.5px] font-bold text-ink-2`, כוכבית
חובה `<span className="text-[#e5484d]">*</span>`. (וריאציה ל-§6; ה-label
הסטנדרטי נשאר `text-base font-medium text-muted-foreground`.)

### שדות מותגיים (Input / Textarea)

`border-[1.5px] border-line bg-white text-sm placeholder:text-ink-ghost`
- focus ring מותגי (§2). Textarea: `min-h-[184px] resize-none leading-[1.85]`.

### Variable insert chips (pills מעל ה-textarea)

כפתורי הזרקת `{{var}}` למיקום הסמן (הלוגיקה ב-`insertPlaceholder`). pill
מלא רדיוס:

```tsx
<button className="inline-flex items-center gap-1 rounded-full border border-brand-border bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-text transition-colors hover:border-brand hover:bg-brand hover:text-white hover:shadow-soft-sm disabled:opacity-50">
  <span>{label}</span> <Plus className="h-3 w-3 opacity-70" />
</button>
```

Hover = מילוי מותג מלא + טקסט לבן + צל רך. **ללא transform/lift** (כלל §21).

### שורת "משתנים נתמכים"

`flex flex-wrap items-center gap-1.5 rounded-[7px] border border-line-soft bg-surface-2 px-3 py-2`,
טקסט `text-xs text-ink-3`, וכל token כתג: `rounded-[5px] border border-line bg-white px-1.5 py-0.5 font-num text-[11px] text-ink-2` עם `dir="ltr"`.

### Active toggle card + Switch גדול

כרטיס מתג סטטוס: `rounded-xl border p-4`. פעיל = `border-[#beedcf] bg-gradient-to-bl from-[#e9fbf0] to-white`; כבוי = `border-line bg-white`. כותרת `text-sm font-bold text-ink` + הסבר `text-xs text-ink-2`.
ה-`Switch` תומך ב-`size="lg"` (52×30, ידית 24px) — תוספת additive ל-
primitive (`ui/switch.tsx`); ברירת המחדל ללא שינוי. כאן עם `className="data-checked:bg-[#16a34a]"` (ירוק = פעיל).

### WhatsApp message preview (תצוגה מקדימה חיה)

render טהור של תוכן ה-textarea — ללא interpolation; `{{var}}` מודגשים. כותרת `<Eye/> תצוגה מקדימה`. כרטיס טלפון: `overflow-hidden rounded-xl border border-line shadow-soft-md`.
פלטת WhatsApp (tokens חדשים, ייחודיים לפריוויו זה):

| חלק | ערך |
|---|---|
| פס עליון (gradient) | `from-[#075e54] to-[#054c44]` + `text-white`, אווטאר `bg-white/15` |
| רקע צ'אט | `#e5ddd5` + טקסטורת נקודות (`radial-gradient` inline, `14px`) |
| בועה | `bg-[#dcf8c6]`, רדיוס 12 עם פינה תחתונה-מובילה חדה (`rounded-es-[3px]`), `me-auto max-w-[88%]` |
| טקסט בועה | `text-[14px] leading-[1.7] text-[#111b21]` |
| highlight של `{{var}}` | `rounded bg-brand-soft px-1 font-num font-semibold text-brand-text` |
| חותמת + ✓✓ | `text-[#667781]`, שעה ב-`font-num`, `<CheckCheck/>` |

---

## 26b. קבצים מצורפים לתפוצה (טאב „תפוצה חדשה” — בשני הערוצים; במייל סה״כ 25MB, ראה §26e)

מתחת ל„תוכן ההודעה” — **גם בטופס התפוצה וגם במסך „שליחת הודעת WhatsApp” לנמען בודד**
(`components/whatsapp/AttachmentPicker.tsx`, קומפוננטה אחת משותפת: `maxFiles` ו-`uploadUrl`
הם props — 10 קבצים ל-`/api/whatsapp/campaigns/attachments` בתפוצה, 5 ל-
`/api/whatsapp/messages/attachments` בהודעה בודדת).
מבנה זהה לפאנל העלאת המסמכים (`documents/UploadPanel.tsx`) — **לא וריאציה חדשה**:

- **תווית** `text-base font-medium text-muted-foreground` („קבצים מצורפים”).
- **Dropzone** = כפתור מלא-רוחב `rounded-xl border-2 border-dashed px-6 py-6 text-center`;
  מנוחה `border-line-strong bg-surface-2`, hover/drag `border-brand bg-brand-soft/…`;
  עיגול-אייקון `h-11 w-11 rounded-full bg-brand-soft text-brand` (`CloudUpload`), כותרת
  `text-sm font-semibold text-ink` עם `Paperclip` („צרף קבצים” — **לשון רבים**: הכפתור
  היחיד בצ׳אט (`messages/ChatThread.tsx`) נקרא „צרף קובץ” ומעלה קובץ אחד, ומשתמשים בלבלו
  ביניהם), רמז `text-xs text-ink-3`.
  מתחתיו שורת עזר `text-xs text-muted-foreground` עם הסוגים והמגבלות מ-`WHATSAPP_ATTACHMENT_LIMITS`
  (`src/lib/constants/whatsappAttachments.ts` — מקור-האמת היחיד למגבלות, משותף ללקוח ולשרת).
- **שורת קובץ** (staged): `flex items-center gap-3 rounded-lg border border-line bg-white p-3`;
  אייקון-קובץ `h-9 w-9 rounded-lg` בטון לפי MIME (`fileMeta` מ-`documents/helpers`), שם `text-sm font-medium`
  (truncate), גודל `font-num tabular-nums text-xs text-slate-500`; בזמן העלאה `<Progress>` + אחוז;
  שגיאה = error state של §6 (`border-red-400 bg-red-50`) + הודעה `text-[12px] font-semibold text-red-500`;
  הצלחה = „הועלה” ירוק. **X להסרה** — `h-11 w-11` (Touch Target).
- **מונה** `N/10` (`font-num tabular-nums text-xs text-muted-foreground`) בשורת התווית מרגע
  שיש קובץ; ב-10 קבצים ה-dropzone מושבת והרמז מתחלף ל„הגעת למקסימום 10 קבצים…”.
- כפתור השליחה מושבת בזמן העלאה ומציג „מעלה קבצים…” עם spinner (§22).
- **בתצוגה המקדימה** של ההודעה הבודדת: שורת `Paperclip` + שם לכל קובץ, מתחת לטקסט.
- **בהיסטוריה / בפרטים** (`components/whatsapp/AttachmentLinks.tsx` — משותף לתפוצה
  ולהיסטוריית ה-WhatsApp של הדייר): chips `rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs`
  עם אייקון-MIME קטן (`h-5 w-5 rounded`), שם (truncate `max-w-[160px]`) וגודל `font-num text-slate-400`;
  כל chip הוא `<a target="_blank">` ל-proxy המאומת `/api/files/whatsapp-attachments/<key>`. לפני הרשימה
  תג ספירה `Paperclip` + „N קבצים”. מוצג מתחת לשם התפוצה (שורת טבלה / כרטיס מובייל) ומתחת לכותרת הפרטים.

## 26c. תזכורת — תיאור וקבצים מצורפים (פאנל „תזכורת חדשה” / „עריכת תזכורת”, 05/10/2026)

מקור: `ref/Reminder Dialog (standalone).html` (מתוחזק על הדיסק, `ref/` ב-.gitignore). שני השדות
יושבים ב-Section „פרטי התזכורת”, **מיד מתחת ל„כותרת”** ולפני שורת תאריך/שעה.
קוד: `components/user-reminders/ReminderFormPanel.tsx` + `ReminderAttachments.tsx`; מנוע ההעלאה
משותף עם §26b (`lib/hooks/useStagedUploads.ts`) — **מראה אחר, אותו מנוע**.

- **שורת תווית** (לשני השדות): `flex items-baseline justify-between` — התווית הרגילה (§6) ומשמאל
  `text-xs text-muted-foreground` „רשות”; בקבצים, מרגע שיש קובץ, „רשות” מתחלף במונה `N / 10`
  (`font-num tabular-nums`).
- **תיאור:** `Textarea` `min-h-[110px] rounded-[10px] px-3.5 py-2.5 leading-relaxed`, focus מותגי
  (`focus-visible:border-brand ring-[3px] ring-[rgba(61,90,254,0.12)]`), `maxLength` 1000,
  placeholder „פרטים נוספים, הקשר, מה צריך לעשות…”. מתחתיו שורת עזר `text-xs text-slate-400`
  `justify-between`: „יוצג גם למשתמש המשויך” (רק כשיש טקסט) ↔ מונה `N / 1000` (`font-num`).
- **Dropzone (אופקי — שונה מ-§26b בכוונה, לפי ה-ref):** כפתור מלא-רוחב
  `flex items-center gap-3.5 rounded-xl border-[1.5px] border-dashed border-brand-border bg-surface-2 p-4`;
  גרירה מעל = `border-solid border-brand bg-brand-soft`. אייקון `Paperclip` ב-`h-10 w-10 rounded-[10px]
  bg-brand-soft text-brand`; כותרת `text-sm font-semibold text-slate-700` + `small text-xs text-slate-400`;
  בקצה pill „בחירת קבצים” (`Plus`, `h-[38px] rounded-[9px] border-brand-border bg-white text-brand-text`)
  — **span בתוך הכפתור**, לא כפתור מקונן (כל האזור לחיץ ⇒ Touch Target מתקיים).
  **Mobile:** `flex-wrap` + טקסט `min-w-40 flex-1` + pill `w-full sm:w-auto` — מתחת ל-`sm` ה-pill יורד
  לשורה משלו ברוחב מלא (אחרת הרמז נדחס לעמודה של ~120px וה-dropzone מגיע ל-220px גובה ב-390px);
  מ-`sm` ומעלה שורה אחת כמו ב-ref.
  טקסטים: רשימה ריקה „גררו קבצים לכאן” + „PDF, תמונות, Word, Excel · עד 10 קבצים, 20MB לקובץ”;
  יש קבצים „הוספת קבצים נוספים” + „גררו לכאן או בחרו מהמחשב”; 10 קבצים = מושבת, „הגעת למקסימום 10 קבצים”.
- **שורת קובץ:** `flex items-center gap-3 rounded-lg border border-line bg-white p-3` (p-3 = מינימום
  List Item, גובר על 9/12px של ה-ref). תג סוג `h-9 w-9 rounded-lg font-num text-[10.5px] font-bold`
  עם הסיומת (PDF / JPG / DOCX): PDF `bg-rose-50 text-rose-700`, תמונה `bg-emerald-50 text-emerald-600`,
  שאר המסמכים `bg-brand-soft text-brand-text`. שם `text-sm font-semibold text-ink truncate`;
  מטא `text-xs text-slate-400`: `284 KB · הועלה 18/06`.
  - **בהעלאה:** פס `h-1 rounded-sm bg-line` עם מילוי `bg-brand` + „מעלה… 62%”; פעולה X „ביטול”.
  - **נדחה (סוג / גודל):** error state של §6 (`border-red-400 bg-red-50`, גובר על הוורוד הבהיר של
    ה-ref) + `text-[12px] font-semibold text-red-500` „הקובץ גדול מ-20MB · לא הועלה”; **X בלבד**.
  - **כשל רשת:** אותה שורה אדומה + `RotateCw` „ניסיון חוזר” לפני ה-X — **רק** בכשל רשת.
  - **שמור:** `Download` („הורדה”, `<a target="_blank">` ל-proxy `/api/files/reminder-attachments/<key>`)
    + `Trash2` אדום („מחיקה”, AlertDialog „למחוק את הקובץ?” — מוחק מיד, כמו §26b/finance).
  - כפתורי הפעולה `h-11 w-11` (Touch Target — גובר על 36px של ה-ref).
- **צופה (בלי `user_reminders:edit`):** הרשימה עם הורדה בלבד — בלי dropzone ובלי מחיקה; אין קבצים =
  `text-sm text-muted-foreground` „אין קבצים מצורפים”.
- **משויך שאינו היוצר (06/10/2026):** הפאנל נפתח **לקריאה בלבד חוץ מהסטטוס** — כל שדה `disabled` מלבד ה-Select
  של הסטטוס; הקבצים כמו אצל צופה (הורדה בלבד, בלי dropzone ובלי מחיקה); תת-כותרת „תזכורת ששותפה איתך — רק
  היוצר עורך אותה. אפשר לעדכן את הסטטוס.”; „שמור שינויים” פעיל רק כשהסטטוס השתנה (אחרת `saveDisabledReason`
  „רק הסטטוס ניתן לשינוי — שאר השדות של היוצר”) ושולח `{status}` בלבד. **בכרטיס:** „סמן כהושלם” נשאר, **הפח
  מוסתר** (`canDelete` = יוצר בלבד). הכלל: `lib/userReminders/access.ts` (`reminderRole`) — אותו predicate
  בשרת ובלקוח; `forbidden` מהשרת → „אין הרשאה לפעולה הזו — רק יוצר התזכורת עורך ומוחק אותה”.
- **כותרת הפאנל / footer:** תת-כותרת „כותרת, תיאור, קבצים, מועד, סטטוס, קטגוריה ושיוך.”; placeholder
  הכותרת „למשל: לחזור לדייר בנושא חוב”; כפתור יצירה „יצירת תזכורת” עם `Plus` (`PanelFooter saveIcon`),
  עריכה „שמור שינויים”; בזמן העלאה „מעלה קבצים…” ומושבת. רמז השיוך: „…כולל התיאור והקבצים.”

---

## 26d. רשימת התזכורות — סדר אישי בגרירה (06/10/2026)

ההכרעה על ה-HARD STOP מ-06/10: **הסדר הוא של כל משתמש לעצמו** (`public.user_reminder_order`, שורה לכל
משתמש×תזכורת), לא של התזכורת — גרירה אצל משתמש א׳ לא מזיזה כלום אצל ב׳ גם בתזכורת משותפת.
קוד: `components/user-reminders/ReminderList.tsx` (הרשימה), `lib/userReminders/order.ts` (החשבון),
`PUT /api/user-reminders/order`.

- **איפה גוררים:** בטאבים „שלי” ו„משותף איתי” בלבד. „פתוחים” / „הושלמו” מציגים את **אותו** סדר (הם
  מערבבים את שני הטאבים) ואינם נגררים.
- **הסדר:** המוצבים קודם לפי `position`, אחריהם מי שאין לו שורה **לפי `remind_at` כמו עד היום**, ולבסוף לפי
  `id` (בלי ריצוד בזמנים שווים). תזכורת חדשה נופלת לסוף, יהיה מועדה אשר יהיה. בשחרור הטאב **כולו** מקבל
  `0..n-1`; כשמסנן קטגוריה מסתיר חלק מהכרטיסים, הנחיתה מחושבת על הטאב המלא (`reorderIds`): הכרטיסים
  המוסתרים שומרים את מקומם, ו„תחתית” = מתחת לכרטיס **הנראה** האחרון.
- **מראה ותנועה — זהים לקנבן התקלות (§37):** כרטיס נגרר `cursor-grab select-none active:cursor-grabbing
  [-webkit-touch-callout:none]`; **פס אחיזה** (`components/dnd/DragGrip.tsx` — אותו רכיב בקנבן: רצועת 26px
  עם 2×3 נקודות `bg-slate-50`/`bg-slate-300`, `group-hover` מכהה) צמוד לפס הצבע של הקטגוריה לכל גובה
  הכרטיס (`-my-4 -ms-3.5 self-stretch`); בזמן גרירת עכבר הכרטיס `opacity-50`; הכרטיס שמעליו ינחת
  `ring-2 ring-blue-300`; נחיתה בתחתית — פס `h-1 rounded-full bg-blue-300` מתחת לכרטיס האחרון; שחרור
  במקום הנוכחי — בלי סימון ובלי בקשה לשרת. גרירה לא פותחת את הפאנל; לחיצה פותחת.
- **מגע:** לחיצה ארוכה (~500ms, סבילות ~10px, `useLongPressDrag`) מרימה את הכרטיס — `relative z-30
  scale-[1.02]` + צל ה-hover, `transition-none` — והוא עוקב אחרי האצבע אנכית; ליד קצה אזור הגלילה הרשימה
  נגללת לבד; שחרור מחוץ לרשימה = ביטול. אותו `lib/dnd/landing.ts` (`landingAboveIn`, `scrollParent`) לעכבר,
  למגע ולקנבן.
- **כשל שמירה:** toast „שמירת הסדר נכשלה: …”, הרשימה חוזרת לסדר הקודם ונטענת מחדש מהשרת.
- **הרשאה:** `user_reminders:view` + מעורבות בכל תזכורת שנשלחה (יוצר או משויך) — הסדר הוא תצוגה אישית,
  לא עריכה של התזכורת; `404` למזהה לא קיים/בארכיון, `403` לתזכורת של מישהו אחר, ואז לא נכתב כלום.

## כפתורים / Buttons — מערכת שטוחה (Flat System)

> **מקור-האמת לכל כפתור בפרויקט (מ-15/06/2026).** מחליף את צבעי/גבהי §5.
> מימוש: React דרך `@/components/ui/button` (cva, Tailwind) + CSS נייד דרך
> `src/app/styles/buttons.css` (`.btn .btn-*`, מיובא ב-`globals.css`). שתי
> ההטמעות מיישמות **אותה** מערכת — יש לשמור אותן מסונכרנות.

### עקרונות

כפתורים **שטוחים לחלוטין** — בלי gradients, בלי צללים, בלי הרמה ב-hover. צבעים
מלאים אחידים, מעבר צבע חלק ב-hover בלבד. פונט Heebo, RTL. `:active` = `brightness(.96)`
(בלי translate). Focus = `outline` 2px מותג, offset 2px. Disabled = `opacity .5`.

### מידות בסיס (אחיד לכל הכפתורים)

| מאפיין | רגיל | קטן (sm) | גדול (lg) |
|---|---|---|---|
| גובה | 44px | 36px | 52px |
| רדיוס פינות | 11px | 9px | 13px |
| Padding אופקי | 22px | 16px | 28px |
| גודל טקסט | 14.5px | 13px | 16px |
| מרווח אייקון (gap) | 9px | 7px | 11px |

- טקסט: משקל **700** · אייקונים 16–17px (`size-4`) · גבול **1.5px**.
- Icon-only: ריבוע 44px (`size="icon"`) · 36px (`size="icon-sm"`).
- Block: `className="w-full"` (או `.btn.block`).

### וריאנטים

| # | שם (React `variant`) | רקע | גבול | טקסט | hover |
|---|---|---|---|---|---|
| 1 | **`default`** (Primary) | `#3D5AFE` | — | לבן | `#2C44E0` |
| 2 | **`secondary`** / `outline` | `#FFFFFF` | `#D9DDEA` | `#1A2233` | רקע `#F5F7FC` + גבול `#B4BACB` |
| 3 | **`approve`** (אישור) | `#16A34A` | — | לבן | `#0F9040` |
| 4 | **`newfolder`** (תיקייה חדשה) | `#ECEFFF` | `#CFD7FF` | `#243BB5` | רקע `#E0E6FF` + גבול `#3D5AFE` |
| 5 | **`delete`** (מחק — עדין) | `#FFFFFF` | `#F8D2D3` | `#B01B20` | רקע `#FEEFEF` + גבול `#E5484D` + טקסט `#C9353A` |
| 5s | **`destructive`** (מחק — מלא) | `#E5484D` | — | לבן | `#C9353A` |
| 6 | **`ghost`** | שקוף | — | `#5B6479` | רקע `#F5F7FC` + טקסט `#1A2233` |

> צבעי ה-brand (`#3D5AFE`/`#2C44E0`/`#ECEFFF`/`#CFD7FF`/`#243BB5`) זהים ל-skin
> tokens הקיימים ב-`@theme` (§2), ולכן ה-`Button` משתמש ב-utilities `bg-brand`,
> `bg-brand-dark`, `border-line-strong`, `text-ink`, `bg-row-hover` וכו'.

### היררכיה בשורת פעולות (RTL)

ראשי (`default`) הכי ימינה, אחריו משני/ביטול (`secondary`); `delete`/`newfolder`
בצד הנגדי (שמאל). תואם §12 (PanelFooter: "סגור" ב-start, "שמור" primary ב-end).

### React (`<Button>`)

```tsx
<Button>שמור</Button>                       {/* primary, 44px */}
<Button variant="secondary">ביטול</Button>
<Button variant="approve">אישור</Button>
<Button variant="newfolder">תיקייה חדשה</Button>
<Button variant="delete">מחק</Button>        {/* soft */}
<Button variant="destructive">מחק</Button>   {/* solid */}
<Button variant="ghost" size="icon"><X /></Button>
```

**אין** להוסיף `bg-blue-600 text-white hover:bg-blue-700` ל-`<Button>` — ה-`default`
כבר primary שטוח. ל-CTA ירוק/אדום השתמש ב-`variant` ("approve"/"destructive"),
לא ב-class צבע ידני. כפתורי **אישור ב-`AlertDialog`** (מחיקה/יציאה) ממשיכים
להשתמש ב-`bg-destructive text-white` ב-className (הם `AlertDialogAction`, לא `<Button>`)
— אדום מלא שטוח, עקבי עם variant 5s.

### CSS נייד (`.btn`) — `src/app/styles/buttons.css`

לשימוש ב-markup שאינו React (`<a class="btn btn-primary">`). מקור-אמת זהה
ל-`<Button>`. מחלקות: `.btn` + `.sm`/`.lg`/`.icon`/`.block` + `.btn-primary` /
`.btn-secondary` / `.btn-approve` / `.btn-newfolder` / `.btn-delete`(`.solid`) /
`.btn-ghost`. הקובץ מכיל את ה-`:root` vars וה-CSS המלא (verbatim מהמפרט).

---

## 26e. תפוצה מאוחדת — ערוץ וואטסאפ / מייל (קטגוריית „תפוצה”, 09/10/2026)

ערוץ הוא מאפיין של התפוצה, לא מסך נפרד. **אותם מסכים** (`src/app/(app)/broadcasts/**`) משרתים את שני הערוצים —
ובחלון „תפוצות” של הצ׳אט הם נעולים לוואטסאפ (`channelLock="whatsapp"`), בלי בורר ובלי עמודת ערוץ: הצ׳אט לא השתנה.

- **בורר ערוץ** (ראש כרטיס „תפוצה חדשה”, מעל „שם התפוצה”): תווית רגילה (§6) „ערוץ” + `role="radiogroup"` עם שני
  כפתורי pill — `inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold`, אייקון
  `MessageCircle` / `Mail` `h-4 w-4`. פעיל = `border-emerald-300 bg-emerald-50 text-emerald-700` (כמו pills קהל היעד),
  לא פעיל = `border-slate-200 bg-white text-slate-600 hover:bg-slate-50`. `h-11` = Touch Target.
- **רק במייל:**
  - **„נושא המייל”** (חובה) — Input `h-10` מתחת ל„תבנית”, לפני „תוכן ההודעה”; error state של §6. מתמלא מ-`subject`
    של התבנית כשבוחרים תבנית. צ׳יפי המשתנים מוסיפים לשדה האחרון שהיה בפוקוס (נושא או תוכן).
  - **המונה**: `נמענים עם אימייל: X · ללא אימייל: Y` (`text-xs text-slate-500`, X `font-bold text-slate-700`,
    Y `font-bold text-amber-700`). מתחתיו כפתור טקסט `min-h-11 text-xs font-semibold text-amber-700` עם `ChevronDown`
    („הצג/הסתר את מי שאין לו אימייל (Y) — לא יקבלו את התפוצה”) שפותח רשימה
    `max-h-56 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900`,
    שורה לכל אחד: `דירה 1210 · בעלים · שם` / `ספק · שם`. **בוואטסאפ אין מונה כזה** — שם נשאר „נמענים עם טלפון תקין”
    בלבד (החלטת רונן 21/09: בלי אבחונים במסך הוואטסאפ).
  - **קבצים**: אותו `AttachmentPicker` עם `EMAIL_BROADCAST_ATTACHMENT_POLICY` (שורת העזר אומרת „סה״כ עד 25MB”);
    חריגה אחרי מעבר ערוץ = הודעה `text-[12px] font-semibold text-red-500` מתחת לבורר וכפתור השליחה מושבת.
- **היסטוריה**: עמודת „ערוץ” אחרי „שם התפוצה” + Select „כל הערוצים / וואטסאפ / מייל” בסרגל הכלים (`h-10 lg:w-44`).
  התג — `ChannelBadge` (`_components/StatusBadge.tsx`, `rounded-full px-2.5 py-0.5 text-xs font-semibold` + אייקון
  `h-3.5 w-3.5`): וואטסאפ `bg-emerald-50 text-emerald-700`, מייל `bg-blue-50 text-blue-700` (`CHANNEL_META` ב-`_lib/status.ts`).
  בכרטיס המובייל — התג בשורת המטא.
  **מבנה הטבלה (10/10/2026) — נכנסת ב-1440 בלי גלילה אופקית:** `table-fixed` + `<colgroup>` (התבנית של טבלאות
  הכספים, §35) — `COL_PX` ב-`BroadcastsHistoryClient.tsx`: **ערוץ 124 · נוצרה 148 · סטטוס 184 · נשלחו / נכשלו /
  בוטלו / סה״כ 72 כל אחת · פעולות 124**; „שם התפוצה” לוקחת את השאר (מינימום 200), ומתחת לסכום עטיפת ה-`Table`
  (`overflow-x-auto`) גוללת — **ב-1280 זו גלילה של 107px (1068 מול 961 זמינים; 56px לפני שה-gutter של §32 חזר
  ב-10/10/2026), ולפי רונן (10/10/2026) נשארת כמו שהיא; לא לצמצם עוד.** מאז החזרת ה-gutter גם 1366 גולל 21px
  (1068 מול 1047) — גם היא נשארת לפי רונן (10/10/2026); ב-1440 נכנסת (1121 זמינים). **אין עמודה שרוב השורות שלה „—”**: קהל + תבנית בשורה משנית מתחת לשם
  (`mt-0.5 truncate text-xs text-slate-500`, „בעלי נכסים · כתיבה חופשית”), „נוצר על ידי” מתחת לתאריך באותו סגנון,
  ופס ההתקדמות (`Progress h-1.5` + „X מתוך Y · Z%”) מתחת לתג הסטטוס — רק בתפוצה פעילה. תאים `px-4 py-3 text-sm`
  וכותרות `h-11 px-4` (§9); המספרים `dir="ltr" tabular-nums font-bold` בגוון (נשלחו `emerald-700`, נכשלו
  `red-600`, סה״כ `slate-700`; בוטלו `text-slate-600` רגיל). שם/שורה משנית `truncate` + `title` לשם המלא.
- **פירוט**: אותו מסך. התג ליד הכותרת; במייל שורת `נושא: …` מתחת לשורת „נוצר על ידי”, עמודת הכתובת נקראת
  „אימייל” ומציגה כתובת ממוסכת (`ro•••@example.com`, נבנית ב-SQL — הכתובת המלאה לא יוצאת ל-UI, כמו הטלפון),
  והמדדים/הטאבים „נמסרו” / „נקראו” לא מוצגים (אין אות כזה ב-SMTP — לא מציגים 0 מזויף).
  עמודת **„נמען”** (בשני הערוצים, 10/10/2026) מציגה את מי שההודעה נשלחה אליו בפועל — `recipient_name` שנשמר ביצירה
  (בעלים / שוכר / בעלים או שוכר נוסף / ספק); אדם בלי שם בכרטיס = „—”, לעולם לא שם של מישהו אחר. בתפוצות שנוצרו
  לפני כן (`NULL`) — הבעלים הראשי של הדירה, כמו שהיה.
- **עורך התבנית** (§26) במסך „תבניות” של הקטגוריה (`showSubject`): שדה „נושא למייל (אופציונלי)” בין „שם התבנית”
  ל„תוכן”, באותו סגנון שדה מותגי, עם עזר `text-[11.5px] text-ink-3`. בטאב התבניות של הצ׳אט השדה לא מוצג.

## 27. Combobox (searchable select)

כש-`Select` רגיל (§6) לא מספיק כי הרשימה ארוכה וצריך **חיפוש בתוך הרשימה** —
משתמשים ב-`Combobox` (`@/components/ui/combobox`). בנוי על `Popover` (base-ui) +
שדה חיפוש + רשימה מסוננת **client-side** (ללא תלות `cmdk`). single-select.

```tsx
<Combobox
  value={id}                         // string | null
  onChange={(v) => setId(v)}         // (string | null) => void
  options={items.map((x) => ({ value: x.id, label: x.name, keywords: x.extra, trailing: <Badge/> }))}
  placeholder="בחר דירה"
  searchPlaceholder="חיפוש..."
  emptyText="לא נמצאו תוצאות"
  disabled={disabled}
/>
```

- **Trigger**: כפתור בגובה `h-10` (אחיד עם `Select`), `border-input`, צ'בון `ChevronsUpDown`
  בקצה הלוגי; placeholder ב-`text-ink-ghost`. focus ring מותגי (§2).
- **Popup**: `PopoverContent` ברוחב ה-trigger (`w-(--anchor-width) min-w-72 p-0`),
  `dir="rtl"`. בראש — שדה חיפוש עם אייקון `Search` ב-start (`autoFocus`); מתחת —
  רשימה גלילה `max-h-64`. כל פריט: `Check` (גלוי לנבחר) + תווית + `trailing` אופציונלי
  (badge). הנבחר `bg-blue-50 text-blue-700`.
- **חיפוש**: סינון client-side על `label`+`keywords` (כבר טעון בזיכרון). `Enter` בוחר
  את התוצאה הראשונה. ריק → `emptyText`.
- **RTL (קריטי)**: `dir="rtl"` + `flex-row` רגיל. **אסור** `flex-row-reverse` בתוך
  אב RTL (היפוך כפול).
- **אופציונלי/ניקוי**: `value=null` = לא נבחר. ניקוי בחירה דרך ה-parent (לדוגמה
  `TargetField` עם כפתור "נקה" + בורר-סוג של 2 אופציות בדפוס Mode selector §19).

---

## 28. Suppliers design language — Section A (standard)

> **זהו ה-design-language הסטנדרטי החדש של המערכת.** הטוקנים נגזרו פיקסל-אחר-פיקסל
> מ-5 מוקאפי הרפרנס של מודול הספקים (`ref/_decoded/{table,new,view,docs,history}.html`;
> מקור מלא: `ref/SUPPLIERS_REDESIGN_SPEC.md`). **כל מודול חדש נבנה לפי הסטנדרט הזה.**
> דיוק מוחלט — בכל פער בין קוד לרפרנס הרפרנס מנצח; משתמשים ב-arbitrary values מדויקים
> (`h-[42px]`, `rounded-[14px]`, `bg-[#16308a]`) כשאין טוקן Tailwind מדויק. מיישמים
> per-instance על קומפוננטות הספקים (לא נוגעים ב-`Section`/`Tabs`/`PanelFooter`/`Button`
> המשותפים — הם עדיין משרתים מודולים שלא הוסבו).

### 28.1 gradient-CTA (פעולה ראשית מודגשת)

`bg-gradient-to-l from-[#1d4ed8] to-[#2563eb] text-white font-bold` + hover
`from-[#1e40af] to-[#1d4ed8]`. צל לפי הקשר: top-bar `shadow-[0_10px_22px_-8px_rgba(37,99,235,0.6)]`
(`h-[46px] rounded-[13px]`); footer DETAIL `shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)]`.
**יוצא דופן — CREATE:** "צור ספק" **שטוח** `bg-[#2563eb] hover:bg-[#1d4ed8] shadow-[0_6px_16px_rgba(37,99,235,0.28)]`.

### 28.2 entity dark-header — שתי משפחות

**CREATE** (`new.html`, כחול-בהיר אופקי): `bg-[linear-gradient(to_left,#142a63_0%,#1d4ed8_70%,#2563eb_100%)]
px-[26px] py-[18px]`; כותרת `text-[21px] font-extrabold`; תת `text-[12.5px] text-[#c7dbff]/[0.78]`;
סגירה `h-[38px] w-[38px] rounded-[11px] bg-white/[0.14] hover:bg-white/[0.26]` (בלי border), X 19px stroke 2.2.
**DETAIL** (`view/docs/history`, נייבי אלכסוני): `bg-[linear-gradient(120deg,#0e1f4d_0%,#16308a_55%,#1d4ed8_100%)]
px-8 py-5`; כותרת `text-[26px] font-extrabold`; תת `text-[13.5px] text-[#c7dbff]/80` (קטגוריה + אייקון 15px);
סגירה `h-[46px] w-[46px] rounded-[13px] bg-white/[0.14] hover:bg-white/[0.26]` (בלי border).

### 28.3 in-sheet tab-bar

container `rounded-[14px] border border-[#e9edf4] bg-white p-[6px] gap-[8px]`; טאב `h-[42px] rounded-[10px] text-[14.5px]`;
פעיל `bg-[#2563eb] text-white font-bold`, לא-פעיל `text-[#64748b] font-semibold`.

### 28.4 activity timeline

כותרת-מקטע: אייקון 34×34 `rounded-[10px] bg-[#eef2ff] text-[#4f46e5]` + h2 18px/800 + תת 13px/#94a3b8.
פס אנכי בקצה-התחלה: `right-[21px] w-0.5 top-[10px] bottom-[30px] bg-[linear-gradient(#dbe2ec,#eef1f6)]`.
צומת 44×44 `rounded-[13px] border-[3px] border-[#f4f6fb]` (svg 19), גוון לפי פעולה (edit `bg-[#e8f0ff] text-[#2563eb]`,
upload `bg-[#fff3e6] text-[#ea8a18]`, create `bg-[#e7f7ee] text-[#16a34a]`, delete `bg-[#ffe4e6] text-[#e11d48]`); gap לכרטיס 18px.
כרטיס `rounded-[14px] border border-[#e9edf4] px-[18px] py-[15px] shadow-[0_1px_2px_rgba(15,23,42,0.04)]`;
כותרת 15.5px/700/#0f172a; פירוט 13.5px/#475569 (`mt-[5px]`); שחקן 12.5px/#94a3b8 + user-icon 13px/#cbd5e1; תאריך 12.5px/#94a3b8 `dir=ltr`.

### 28.5 upload dropzone

`border-2 border-dashed border-[#d8e0ec] rounded-[14px] bg-[#fafbfd] p-[26px]` hover `border-[#93b4f0] bg-[#f5f9ff]`;
אייקון 48×48 `rounded-[13px] bg-[#e8f0ff] text-[#2563eb]` (svg 22); כותרת 14px/600/#334155; רמז 12.5px/#94a3b8.
שדות העלאה (select/קובץ) `h-[46px] rounded-[11px]`; כפתור "העלה מסמך" = gradient-CTA `h-[46px] rounded-[12px]`.

### 28.6 document row

`rounded-[13px] border border-[#eef1f6] bg-[#fafbfd] px-4 py-[14px]` hover `border-[#dbe2ec] bg-white`;
אייקון-קובץ 44×44 `rounded-[11px]` tone-לפי-MIME (PDF `bg-[#fef2f2] text-[#dc2626]`, תמונה blue, גיליון emerald, אחר slate);
שם 15px/700/#0f172a; מטא 12.5px/#94a3b8 בסדר **תאריך • גודל [badge]** (dot 3px #cbd5e1);
badge `rounded-full bg-[#e8f0ff] text-[#2563eb] px-[9px] py-[3px] 11.5px/600`; פעולות צפייה/שינוי-שם/מחיקה
`h-9 rounded-[9px]` בגווני `#2563eb`/`#64748b`/`#dc2626` (hover `#eff5ff`/`#eef2f7`/`#fef2f2`).

### 28.7 entity section-card — שתי משפחות (קומפוננטה `SupplierSection`)

**CREATE:** `rounded-[14px] border border-[#e7ebf1] px-5 py-[18px]`; אייקון 30×30 `rounded-[9px]` (svg 16); h2 16px/700.
**DETAIL:** `rounded-[18px] border border-[#e9edf4] px-[26px] py-[22px]`; אייקון 34×34 `rounded-[10px]` (svg 17); h2 18px/800.
גווני אייקון: blue `bg-[#e8f0ff] text-[#2563eb]`, amber `bg-[#fff3e6] text-[#ea8a18]`, emerald `bg-[#e7f7ee] text-[#16a34a]`,
slate `bg-[#eef2f7] text-[#475569]`, violet `bg-[#eef2ff] text-[#4f46e5]`. מיושם ב-`SupplierSection.tsx` (variant `create`/`detail`).

### 28.8 entity form-field

label 12.5px/600/#64748b (`text-xs`), `mb-1.5`; כוכבית חובה `text-red-500`.
input editable: `h-[42px] rounded-[10px] border-[#e2e8f0] px-[13px] text-[14px] text-[#0f172a]`,
focus `focus-visible:border-[#2563eb] focus-visible:ring-[3px] focus-visible:ring-[#2563eb]/[0.12]`, error `border-red-400 bg-red-50`.
ה-`SelectTrigger` בטפסים = `h-[42px] rounded-[10px]` (בלי פער מול input).
**readonly box (צפייה):** `min-h-[44px] rounded-[10px] border border-[#e7ebf1] bg-[#f8fafc] px-[13px] py-[10px]
text-[14px] font-medium text-[#0f172a]`; ריק → `text-[#94a3b8]` "—"; אימייל/אתר → `text-[#2563eb]`.

### 28.9 suppliers table + toolbar

top-bar: icon-chip 48×48 `rounded-[14px] bg-[#e8f0ff] text-[#2563eb]` (Truck 24) + כותרת `text-[27px] font-black` +
תת `text-[13.5px] text-[#94a3b8]` עם ספירה inline; כפתורים "ספק חדש" (gradient, ימין) + "ניהול קטגוריות" (outline `h-[46px] rounded-[13px]`, שמאל).
קארד יחיד `rounded-[18px] border border-[#e9edf4] bg-white overflow-hidden`: toolbar (`border-b border-[#eef1f6] px-[22px] py-4`) → טבלה.
toolbar: pills (start) + dropdown-pill קטגוריה, search (end) `h-10 w-[300px] rounded-[11px] bg-[#fafbfd] border-[#e7ebf1]` אייקון 17px start.
pill: `h-9 rounded-full px-4 text-[13.5px]`, פעיל `bg-[#2563eb] text-white font-bold`, idle `border border-[#e2e8f0] bg-white text-[#475569] font-semibold`.
טבלה = CSS grid `grid-cols-[1.6fr_1.3fr_1.1fr_1fr_1.3fr_1.6fr_0.9fr] gap-3`; כותרות `12.5px/700 #94a3b8 bg-[#fafbfd] px-6 py-[14px]`;
שורות `px-6 py-[18px] border-b border-[#f1f4f8] hover:bg-[#fafbfd]`; שם=ימין 14.5px/700, השאר=center; טלפון/נייד/אימייל `#2563eb dir=ltr`; em-dash `#cbd5e1`.
status pill `rounded-full px-[11px] py-[4px] gap-[5px] text-xs font-semibold` (active `bg-green-100 text-green-700` dot 6px `bg-green-500`).
category badge **צבע-לפי-קטגוריה** (hash→פלטה; `rounded-full px-[11px] py-[4px] text-xs font-semibold`). מודל-הנתונים חסר `color` — מומלצת מיגרציה additive `supplier_categories.color`.

### 28.10 category-management sheet

Side panel (`side="left"`) — header DETAIL (`§28.2`) אך כותרת `text-[23px]`, תת `text-[13px]`, סגירה `h-11 w-11 rounded-[13px]`.
body `bg-[#f4f6fb] p-6` → `SupplierSection` (detail) "קטגוריות" אייקון `Folder` blue.
add-row: input `h-[46px] flex-1 rounded-[11px] border-[#e2e8f0] px-[14px]` + "הוסף" gradient-CTA `h-[46px] rounded-[11px] px-[22px]` (mb-2).
row: `flex items-center justify-between px-[6px] py-[14px] border-b border-[#f1f4f8]`; שם=ימין 15px/700/#0f172a; controls=שמאל (gap-[6px]):
count badge `rounded-full bg-[#eef2f7] text-[#64748b] px-[10px] py-[4px] 12px/600`,
toggle 42×24 `rounded-full` (on `bg-[#2563eb]` knob 18 left-[3px] / off `bg-slate-300` knob right-[3px]),
rename `34×34 rounded-[9px] text-[#64748b] hover:bg-[#eef2f7]`, delete `34×34 rounded-[9px] text-[#dc2626] hover:bg-[#fef2f2]` (נעול=`text-[#d4dbe6]` ללא פעולה כשמשויכים ספקים).

### 28.11 אנשי קשר נוספים — כרטיס חוזר בתוך טופס (04/10/2026, אושר ע״י רונן)

קומפוננטה `SupplierContacts.tsx` (`SupplierContactsEditor` ליצירה/עריכה, `SupplierContactsView` לצפייה).
**מיקום:** ילדים ישירים של הגריד הקיים של המקטע (`grid-cols-1 sm:grid-cols-2`; ביצירה/עריכה `gap-[14px]`, בצפייה `gap-4`), אחרי שדות איש הקשר הראשי —
ביצירה/עריכה אחרי "אימייל" ב"פרטי הספק", בצפייה אחרי "אתר" ב"פרטי קשר". כל כרטיס `sm:col-span-2`; ה-gap של הגריד מרווח (בלי margin).
**כרטיס** = מעטפת §28.6: `space-y-[14px] rounded-[13px] border border-[#eef1f6] bg-[#fafbfd] px-4 py-[14px]`, `role="group"` + `aria-label` = הכותרת.
כותרת `text-[15px] font-bold text-[#0f172a]` — "איש קשר נוסף N", N מ-2 (הראשי = 1, כמו "בעל דירה נוסף N" בכרטיס הדירה).
שלושה שדות בלבד: `SupplierField` (§28.8) בגריד פנימי `grid-cols-1 sm:grid-cols-2 gap-[14px]` — שם · טלפון נייד (`dir=ltr`, tabular) · אימייל (`dir=ltr`);
בצפייה `ReadonlyField` ב-`gap-4`, טלפון דרך `formatPhoneDisplay`, אימייל accent. שגיאה מוצגת מיד (לא אחרי blur) — כפתור השמירה disabled כל עוד יש שגיאה.
**הסרה:** פעולת danger של §28.6 בגודל מגע — `grid h-[44px] w-[44px] place-items-center rounded-[9px] text-[#dc2626] hover:bg-[#fef2f2]`, Trash2 16px, `aria-label="הסר <כותרת>"`. בצפייה אין.
**הוספה:** שורה `flex justify-start sm:col-span-2` מתחת לכרטיס האחרון (RTL start = מתחת לעמודת "איש קשר"); כפתור
`inline-flex h-[44px] items-center gap-2 rounded-[10px] border border-[#e2e8f0] bg-white px-4 text-[14px] font-semibold text-[#2563eb] hover:bg-[#eff5ff]` + Plus 16px
(מ-§28.9 נלקחו רק הגבול והרקע של ה-outline — לא הגובה 46px וה-`rounded-[13px]`: הגובה 44px והפינה 10px כמו שדות §28.8; הגוון וה-hover מ-§28.6).
מוצג רק במצב יצירה/עריכה, כלומר רק ל-`suppliers:edit`.

---

## 29. Calendar (יומן) design language

עיצוב 4 מסכי היומן (חודש/שבוע/יום/טופס אירוע) — 1:1 עם `ref/עמוד יומן`, `ref/יומן שבועי`, `ref/יומן יומי`, `ref/אירוע חדש`. רקע עמוד `#f4f6fb`, כרטיס תוכן לבן `border-[#e9edf4] rounded-[18px] overflow-hidden`.

### 29.1 כותרת + toolbar

- כותרת: אריח אייקון `h-11 w-11 rounded-[13px] bg-[#e8f0ff] text-[#2563eb]` (CalendarDays) + "יומן" `text-[27px] font-black text-[#0f172a]`; כפתור "אירוע חדש" = gradient-CTA `h-[46px] rounded-[13px] bg-gradient-to-l from-[#1d4ed8] to-[#2563eb] shadow-[0_10px_22px_-8px_rgba(37,99,235,.6)]` (§28.1 precedent).
- toolbar: מתג segmented `rounded-[12px] border-[#e9edf4] bg-white p-1`, כפתורים `h-9 px-[18px] rounded-lg` (פעיל `bg-[#2563eb] text-white font-bold`, לא-פעיל `text-[#475569] font-semibold`); כותרת תקופה `text-[19px] font-extrabold`; "היום" `h-[38px] rounded-[10px] border-[#e2e8f0]`; חצי ניווט `38×38 rounded-[10px] border-[#e2e8f0]` (RTL: הקודם=ChevronRight, הבא=ChevronLeft).

### 29.2 ארבעה סוגי פריטים — הבחנה בצבע בלבד (`chipTone` ב-`constants/calendar.ts`)

כל הפריטים חולקים מבנה chip זהה; נבדלים רק בצבע + אייקון. נקודה מובילה (חודש) / accent `border-s-[3px]` בקצה ההתחלה (שבוע/יום):

| סוג | רקע | accent/נקודה | טקסט | אייקון |
|-----|-----|------|------|--------|
| אירוע | `bg-{color_key}-100` | `-600` | `-700` | נקודה (Repeat אם חוזר) |
| משימה | `bg-green-100` `#dcfce7` | `green-500` `#22c55e` | `green-700` `#15803d` | CheckSquare |
| תקלה | `bg-red-100` `#fee2e2` | `red-500` `#ef4444` | `red-700` `#b91c1c` | AlertTriangle |
| תזכורת | `bg-slate-100` `#f1f5f9` | `slate-400` `#94a3b8` | `slate-600` `#475569` | Bell |
אירוע משתמש בצבע שנבחר בטופס (פלטת 7 הגוונים §2). legend בתחתית עם 4 הסוגים.

### 29.3 סימון "היום"

- חודש: מספר בעיגול `h-6 w-6 rounded-full bg-blue-600 text-white` + תא `bg-[#f5f9ff]`.
- שבוע: עמודה `bg-[#eef5ff]` + שם יום `text-blue-600` + מספר בעיגול `h-[26px] w-[26px] rounded-full bg-blue-600 text-white`.
- יום: אין סימון בגריד (נמסר ב-toolbar + טאב פעיל).

### 29.4 גריד התצוגות

- חודש: גריד `grid-cols-7`, header ימים `bg-[#fafbfd] text-[13px] font-bold text-slate-500`; תא `min-h-[116px] border-[#eef1f6] p-2`; חוץ-לחודש `bg-[#fafbfd]` מספר `text-slate-300`; עד 3 chips + "עוד N…".
- שבוע + יום: **גריד שעתי 08:00–20:00** (שעות עבודה — חריג מוצהר מ-ref 07:00). שורת שעה `min-h-[58px]`(שבוע)/`min-h-[60px]`(יום) `border-[#f1f4f8]`; עמודת זמן `dir=ltr text-slate-400` (`w-[72px]` שבוע / `w-[84px]` יום). שורת "כל היום" לפריטים ללא שעה (יום=תמיד, שבוע=band עליון כשיש). פריט מחוץ לחלון → **clamp** לשורת הקצה (לפני 08:00→08:00, אחרי 20:00→20:00), לעולם לא מוסתר.

### 29.5 טופס אירוע (Side Panel)

`Sheet side="left" sm:w-[55vw]`. header gradient כהה `bg-[linear-gradient(120deg,#0e1f4d,#16308a_55%,#1d4ed8)]`. 4 sections (`Section` משותף, iconTone: פרטי=blue, חזרתיות=violet, משתתפים=emerald, תזכורות=amber). בורר צבע: 7 עיגולים `h-[34px] w-[34px]`, נבחר `ring-2 ring-[#2563eb] ring-offset-2`. שדות בגובה **44px** (`h-11`) — ראה חריגים מוצהרים.

## 30. מחזוריות (משימות חוזרות) — מודל „מופע אחד”

**עיקרון־יסוד (migration 067):** משימה מחזורית היא **שורה אחת בלבד**. `due_date` שלה הוא **המופע הנוכחי**, ובסימון „בוצע” היא לא נסגרת אלא מתקדמת למופע הבא (ההשלמה נרשמת ב-`task_occurrence_completions`). אין מופעים ממומשים, אין `is_recurring_instance`, אין „מופע בסדרה”.

### 30.1 אינדיקטור

אייקון `Repeat` (lucide) בגוון **`blue-500`** — מקור־אמת יחיד: `src/components/recurrence/RecurringBadge.tsx` (Iron Rule #8 — DRY).

- **שורת טבלה / כרטיס קנבן**: `RecurringBadge` (= `Repeat h-3.5 w-3.5 text-blue-500`, עטוף ב-`<span title="משימה חוזרת">` ל-tooltip+a11y), מיד אחרי הכותרת. מוצג כאשר `task.recurrence !== null`.
- **chip ביומן** (§29.2): אותו glyph בגודל chip `Repeat h-2.5 w-2.5 opacity-70`, אחרי אייקון הסוג. נדלק מ-`item.recurring` (`recurrence_id is not null`).
- **כותרת פאנל המשימה** (header כהה): chip translucent `border-white/25 bg-white/10 px-2.5 py-0.5 rounded-full text-xs` עם `Repeat h-3.5` + „משימה מחזורית”.

### 30.2 שורת המחזוריות (`CadenceStrip`) — מקור־אמת יחיד

`src/components/recurrence/CadenceStrip.tsx`. תצוגה בלבד; בשימוש בכרטיס הקנבן, שורת הטבלה, טאב „מחזוריות” ותצוגה־מקדימה בטופס — כדי ששני משטחים לא יציגו מחזוריות אחת בשתי צורות.

**התווית + הצ'יפים נגזרים מהעוגן + `interval`** (`src/lib/recurrence/cadence.ts`) — **אין עמודות `bymonth` / `bymonthday`**:

| תווית | מאוחסן | צ'יפים | דוגמה |
|---|---|---|---|
| כל יום | `daily/1` | 7 ימים דלוקים | — |
| כל שבוע | `weekly/1` | `byweekday` (ריק → יום העוגן) | ג׳, ה׳ |
| כל חודש | `monthly/1` | „ב-N לחודש” מיום העוגן | עוגן 15 → `ב-15 לחודש` |
| כל רבעון | `monthly/3` | 12 צ'יפי חודשים, דלוקים מחודש העוגן | עוגן 10 → 1, 4, 7, 10 |
| כל חצי שנה | `monthly/6` | כנ״ל | עוגן 09 → 3, 9 |
| כל שנה | `yearly/1` | חודש בודד | — |
| כל N ימים/שבועות | interval אחר | ללא צ'יפים (תווית בלבד) | — |

**3 מצבי צ'יפ (חובה, ללא חריגה):**

- `on` (מתוכנן) — `border-blue-600 bg-blue-50 text-blue-600`
- `done` (בוצע בתקופה הנוכחית) — `border-emerald-600 bg-emerald-50 text-emerald-700`
- `off` (לא מתוכנן) — `border-slate-200 bg-white text-slate-300`

**גדלים:** `sm` = `h-5 min-w-5 rounded text-[10px]` (כרטיס/טבלה) · `md` = `h-7 min-w-7 rounded-md text-xs` (תצוגה־מקדימה בטופס). הצ'יפים האינטרקטיביים בטופס (`RecurrenceSection`) נשארים `h-11 w-11` — Touch Target (כלל ברזל #6).

**פריסה:** ימי־שבוע / יום־בחודש → שורה אחת, `Repeat`+תווית מימין והצ'יפים משמאל. 12 חודשים → התווית בשורה נפרדת מעל, והצ'יפים ב-`flex-wrap` בתוך `rounded-lg border border-slate-100 bg-slate-50/60 p-2`, כדי לא לשבור את רוחב הכרטיס במובייל.

**בכרטיס קנבן:** בתחתית הכרטיס, מעל/אחרי ה-`AssigneePills`, בתוך `border-t border-dashed border-slate-200 pt-2.5`. מוסתר כש-`chips.type === 'none'`.

### 30.3 תג התקדמות (`CadenceProgress`)

`1/3 השבוע` + `Check` — `bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md text-[11px] font-bold`, בשורת הכותרת ליד badge העדיפות.

**כלל הצגה (מחייב):** מוצג **רק** כאשר `expected_count > 1 && done_count > 0`. `expected` = 7 ליומי, מספר הימים הנבחרים לשבועי, 4 לרבעוני, 2 לחצי־שנתי — ו-1 לחודשי/שנתי, ולכן `1/1 החודש` לא מוצג לעולם.

**התקופה** (`cadenceWindow`): שבוע ראשון–שבת ליומי/שבועי · חודש קלנדרי לחודשי · שנה קלנדרית לרבעון/חצי־שנה/שנה.

**חישוב server-side בלבד** — `expected`/`done`/`chips` נפתרים ב-`lib/db/tasks.attachRecurrenceViews`, כי הם תלויים ב„היום” לפי Asia/Jerusalem; חישוב בצד הלקוח יגרום לאי־התאמה בין SSR ל-hydration (אותו נימוק כמו סימון האיחור).

### 30.4 טאב „מחזוריות”

מסך משימות, שלישי אחרי „פעילות”/„הושלמו”. טבלה (`RecurringSeriesList`) — שורה לכל סדרה פעילה, **ממוינת לפי המופע הבא (עולה)**. עמודות: כותרת (glyph + `CadenceProgress`) · מחזוריות (`CadenceStrip`, `min-w-[220px]`) · המופע הבא (תאריך+שעה, `CalendarClock`). לחיצה → פתיחת משימת הסדרה. ה-toolbar מוסתר בטאב זה. המופע הבא מחושב ב-`listRecurringSeries` דרך `computeOccurrences` (אופק `SERIES_LOOKAHEAD_DAYS`=400, מכבד exceptions).

### 30.5 טופס המחזוריות (`RecurrenceSection`)

בורר התדירות מציג **presets** (יומי / שבועי / חודשי / רבעוני / חצי־שנתי / שנתי) ולא את ה-`frequency` המאוחסן, כי „רבעוני”/„חצי־שנתי” הם `monthly` עם interval 3/6. „כל כמה” מוצג רק ל-יומי/שבועי (`PRESETS_WITH_INTERVAL`). מתחת לשדות — תצוגה־מקדימה `CadenceStrip size="md"` של מה שיופיע על הכרטיס. פעולות הסדרה: „דלג על מופע זה” · „ערוך רק את המופע הזה” (יוצר משימה עצמאית ומקדם את הסדרה) · „סיים סדרה”.

---

## 31. Global Search (Command Palette)

חיפוש גלובלי מהיר בסגנון ⌘K. מקור-אמת: `src/components/app-shell/GlobalSearch.tsx` (UI) + `src/app/api/search/route.ts` (endpoint) + פרימיטיב `src/components/ui/command.tsx` (**dependency-free**, ללא `cmdk` — תואם לדפוס ה-`Combobox` של §27).

**טריגר (בהדר)**: ה-slot של החיפוש ב-§15 הוא `button` ויזואלי בלבד (לא `input`). לחיצה פותחת את הפלטה; קיצור גלובלי `⌘K` (mac) / `Ctrl+K` מחליף מצב פתוח/סגור מכל מקום במסך. ה-`kbd` מוצג מ-`sm:` ומעלה.

**פלטה (Dialog)**: `CommandDialog` עוטף את `DialogContent` הקיים (§12) עם override: `top-[12vh] -translate-y-0 max-w-[600px] p-0 gap-0` (ממורכז אופקית RTL, מעוגן לראש). `showCloseButton={false}`; `DialogTitle` ב-`sr-only` ל-a11y. ESC / קליק-רקע סוגרים (התנהגות base-ui).

**מבנה הפלטה**:

- `CommandInput`: שורה עם אייקון `Search` + `input` `h-[52px]`, `border-b border-line`, `autofocus` בפתיחה, `debounce ~250ms` + `AbortController` (מבטל בקשות ישנות).
- `CommandList`: `max-h-[60vh] overflow-y-auto p-2`.
- תוצאות **מקובצות לפי סוג** (`CommandGroup` עם `heading`), בסדר קבוע: **דיירים → ספקים → תקלות → מסמכים**. קבוצה מוצגת רק אם יש לה תוצאות.
- `CommandItem`: avatar-chip `h-9 w-9 rounded-[10px] bg-brand-soft text-brand-text` עם אייקון הסוג (`Users`/`Truck`/`AlertTriangle`/`FileText`), כותרת `text-[13.5px] font-bold` + subtitle `text-[12px] text-ink-3`. שורה פעילה: `bg-row-hover`.
- **ניווט מקלדת**: `↑`/`↓` מזיזים active על פני כל הקבוצות (index שטוח), `Enter` → `router.push(href)`. גם hover (`onMouseMove`) מסמן active.
- **מצבים** (עברית קצרה): „הקלד לפחות 2 תווים לחיפוש” (פחות מ-2 תווים) · „מחפש…” + spinner (טעינה) · „לא נמצאו תוצאות עבור «…»” (ריק).

**Result shape** (מערך שטוח אחיד, מקובץ ב-client):

```ts
{ type: 'debtor' | 'supplier' | 'issue' | 'document'; id: string; title: string; subtitle: string; href: string }[]
```

`href` נבנה מ-routes קיימים בלבד (לא ממציאים): דייר → `/dashboard?apt=<מס׳ דירה>&open=details` (deep-link קיים, נופל ל-`/dashboard` ללא מס׳ דירה) · תקלה → `/issues?issue=<id>` · ספק → `/suppliers` · מסמך → `/documents` (לשני האחרונים אין deep-link לפריט בודד).

**RBAC (נאכף ב-endpoint, לא רק ב-UI)**: `GET /api/search?q=` דורש session (`getCurrentActor` → אין session → 401); `q` קצר מ-2 תווים → `[]` בלי פנייה ל-DB. כל מקור נשאל **רק** אם למשתמש יש הרשאת `view` אליו — מקור לא-מורשה לא נשאל כלל:

| מקור | טבלה | הרשאה נדרשת |
|------|------|-------------|
| דיירים | `debtors` | `dashboard` **או** `contacts` (זהה ל-`/api/debtors`) |
| ספקים | `suppliers` | `suppliers` |
| תקלות | `issues` | `issues` |
| מסמכים | `documents` | `documents` |

תוצאה: `viewer` (יש לו `dashboard:view`) → דיירים בלבד; `admin`/`super_admin` → כל המקורות; `manager` → לפי `user_permissions`. שאילתות `ILIKE '%q%'` פרמטריות (wildcards של המשתמש עוברים escape), `LIMIT 5` לכל מקור, מסננות פריטים מאורכבים (`is_archived=false` / `deleted_at is null`). ללא DDL; `pg_trgm` = שדרוג עתידי, לא צורך נכון לעכשיו.

---

## 32. App Shell (שלד ה-layout)

מקור-אמת: `src/components/app-shell/AppShell.tsx`. השלד הוא **flex ROW מלא-גובה ב-RTL** (ה-`dir="rtl"` הגלובלי מציב את הילד הראשון בצד ימין) — **לא** `flex-col` עם header חוצה למעלה.

```tsx
<div className="h-shell flex bg-app">         {/* row, RTL → סיידבר בימין */}
  <Sidebar />                                  {/* עמודה מלאת-גובה בקצה ימין: פס כהה + פאנל (§14) */}
  <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
    <Header />                                 {/* בתוך אזור התוכן בלבד */}
    <main className="flex-1 overflow-auto overscroll-contain bg-app">
      <div className="mx-auto max-w-[1640px] p-[18px]
                      pr-[max(18px,env(safe-area-inset-right))] pb-[max(18px,env(safe-area-inset-bottom))]
                      pl-[max(18px,env(safe-area-inset-left))]
                      md:p-6 md:pr-[max(1.5rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))]">
        {children}
      </div>
    </main>
  </div>
</div>
```

**עקרונות (מה שמנע את הסטייה):**

- **הסיידבר הוא עמודה מלאת-גובה בקצה ימין** — נמתח מ-`top` ל-`bottom` של המסך (הילד הראשון ב-row, `align-items: stretch`). הפס הכהה (§14) עולה עד הקצה העליון ממש, והלוגו בראשו.
- **ה-Header יושב רק מעל אזור התוכן** — הוא ילד של עמודת התוכן (`flex-1 flex-col`), ולכן **נעצר בגבול הסיידבר ולא חוצה מעליו**. זו הנקודה הקריטית: header אסור שיהיה אח (sibling) של הסיידבר ברמת ה-row.
- **ה-Header והפאנל**: מ-11/11/2026 אין brand block לחלוק איתו `h-16` + `border-b` (§14). ה-Header נשאר `h-16 border-b border-line`; הפאנל הלבן (כשהוא פתוח) צמוד אליו מימין עם קו `border-line` בצד שפונה לתוכן, כך שה-Header הלבן לא „נספג” בפאנל.
- **ריפוד התוכן (gutter)**: `18px` מתחת ל-`md`, `md:p-6` (1.5rem = 25.5px — ה-root הוא 17px) מ-`md` ומעלה, בארבעת הצדדים. הצדדים = `max(ה-gutter, env(safe-area-inset-left/right))` בכל רוחב, והתחתית כך מתחת ל-`md` — בטלפון לרוחב התוכן לא נכנס מתחת ל-notch, ובכל מקום אחר הריפוד הוא ה-gutter עצמו. **safe-area כותבים בתוך ה-utility עצמו (`max(…, env(safe-area-inset-*))`), לא במחלקה נפרדת, ולא שמים מחלקה מ-`responsive.css` על אלמנט שיש לו גם utility של padding:** הקובץ לא בתוך layer, ולכן כל כלל שבו גובר על כל utility של Tailwind (סדר ה-layers נקבע לפני ה-specificity). כך `.safe-px` העלים את הריפוד הצדדי בכל הדפים מ-13/08 עד 10/10/2026; הוא וחמש מחלקות ה-`safe-*` האחרות (`safe-pt`/`safe-pb`/`safe-mb`/`safe-pb-3`/`safe-pb-4`, שלא היו בשימוש) נמחקו ב-10/10/2026. שומר רגרסיה: `e2e/app-shell-padding.spec.ts`.
- **Scroll**: רק `<main>` גולל (`overflow-auto`); הסיידבר וההדר קבועים. עמודת התוכן היא `overflow-hidden` כך שה-`<main>` הוא המשטח הגולל היחיד.
- **רספונסיביות**: הסיידבר `hidden md:flex` — במובייל הוא מוסתר, אזור התוכן תופס את כל הרוחב, וההדר נמתח על פניו (אין סיידבר לחצות מעליו). התנהגות הפתיחה/כיווץ של הפאנל נשמרת בתוך הסיידבר עצמו (§14, `useNavPanel`). **בטאבלט (768–1023px) הסיידבר הוא הפס בלבד (72px) והפאנל שכבה מעל התוכן (§14 „טאבלט”) — עמודת התוכן ו-`<main>` לא השתנו.**
- **גבול שינוי**: עורכים כאן את **מבנה ה-wrapper בלבד** — לא את `{children}`, לא את ה-`<main>` הפנימי, ולא את לוגיקת הניווט/ההרשאות.

---

## 33. התראות ותזכורות בטופס תקלה/משימה

מקור-אמת: `src/components/notify/ChannelCards.tsx`, `src/components/reminders/RemindersSection.tsx`, `src/lib/notify/selection.ts`, `src/lib/validation/tasks.ts`. משותף לטופס **תקלה** ובטופס **משימה** (אותם רכיבים) — כל שינוי חל על שניהם.

### 33.1 כרטיסי ערוץ גלובליים (`ChannelCards`) — מחליף את `NotifyMatrix`

מטריצת נמען×ערוץ בוטלה. במקומה **שני כרטיסי ערוץ גלובליים** — וואטסאפ / מייל — הגלויים **תמיד** בכרטיס „התראה ותזכורות” (בטופס התקלה) / „שליחת התראה” (בטופס המשימה), **בלי תלות בתזכורות**. הערוץ הנבחר נשלח **לנמענים שנבחרו** — גורם מטפל ו/או „אליי” (הרחבה דרך `channelsToSelection` ב-submit → אותו `body.notify` שה-routes כבר צורכים; ה-routes לא משתנים). בחירת ערוץ **בלי תזכורת** = שליחה מיידית לנמענים אלו — מסלול עצמאי משל עצמו.

- **פריסה**: גריד `sm:grid-cols-3` — וואטסאפ · מייל · „שלח גם אליי”. כרטיס נבחר `border-blue-600 bg-blue-50`; לא-נבחר `border-slate-200 bg-white hover:bg-slate-50`.
- **ולידציית ערוץ**: ערוץ **disabled + רמז ענבר** כשלאף נמען נבחר (כולל self) אין את הפרט (מייל / `users.notification_phone` / ספק `email` / `mobile‖phone`). ערוץ שנבחר ואז נפסל — נמחק אוטומטית (`useEffect`). השרת בודק שוב וממילא מדלג בשקט על פרט חסר.
- **שורת סיכום** בתחתית: ירוקה (`emerald-50`) „יישלח (…) ל<גורם מטפל + אליי>” כשיש ערוץ + נמען; אחרת ניטרלית „לא נבחר כלום — לא תישלח התראה מיידית”.

### 33.2 „שלח גם אליי” (self) — גלוי ועצמאי

הטוגל השלישי **גלוי ופעיל תמיד**, בלי תלות בתזכורת (סאב-טקסט קבוע „גם למשתמש הנוכחי”). כשמסומן, המשתמש הנוכחי מתווסף כנמען — ה-submit מוסיף את המפתח `'me'` ל-selection (`channels, self ? [...assigneeKeys,'me'] : assigneeKeys`), וה-route שולח לו **מייל/וואטסאפ מיידי** בערוצים שנבחרו (כמו גורם מטפל). ולידציית הערוץ חלה גם עליו (אין לו טלפון/מייל → הערוץ המתאים לא זמין). **בנוסף** — כשקיימת תזכורת מתוארכת, ה-self גם דוחף אותה למשתמש דרך `reminders.notify_owner` (מיגרציה **065**) + פעמון in-app „נקבעה תזכורת שתגיע גם אליך” (`reminder_self:<id>:<user>`). שני המסלולים בלתי-תלויים: self בלי תזכורת = שליחה מיידית בלבד; self עם תזכורת = מיידי **וגם** תזכורת. אין פעמון in-app מיידי לשליחה בלי תזכורת (החלטה מודעת — יצרת את הפריט בעצמך).

### 33.3 אזור תזכורות — reminders-first, default „עכשיו”, חסימת עבר

צ׳יפי-זמן (מיידי/מחר/…) בוטלו. „הוסף תזכורת” פותח שורה עם **default = עכשיו** (מעוגל מעלה ל-5 הדקות הבאות, tz של הדפדפן); שדה התאריך `min=today`. התזכורות **יורשות את הערוץ הגלובלי** (`channelsFromGlobals` → הערוצים שנבחרו, אחרת `['in_app']`). **תזכורת בעבר חסומה** בקליינט (`hasNewPastReminder`) ובשרת (`reminderInPast`, grace 60ש׳) — אך תזכורות שכבר נשמרו פטורות (עריכה של רשומה עם תזכורת ישנה לא נחסמת; רק תזכורת **חדשה** בעבר נדחית → 400 `reminder_in_past`).

### 33.4 „גורם מטפל” — 50/50

שני בוררי `AssigneeSplitFields` (משתמשים פנימיים · ספקים חיצוניים) יושבים בשורה אחת `sm:grid-cols-2` (`gap-4`), בלי מפריד ביניהם.

---

## 34. באנר התקנת PWA (מובייל בלבד)

`src/components/app-shell/InstallPrompt.tsx`, ממוקם פעם אחת ב-root layout ליד ה-`Toaster`. לא Sheet-צד ולא Dialog — באנר תחתון לא-מודאלי, בהתאם לכלל ש-Sheet/Dialog שמורים ל-CREATE/EDIT ולאישורים.

- **מעטפת:** `fixed inset-x-0 bottom-0 z-40` (מעל השלד, מתחת לכל overlay ב-z-50) · `border-t border-line bg-white p-4` · תחתית safe-area ‏`pb-[max(1rem,env(safe-area-inset-bottom))]` · צל עדין כלפי מעלה בלבד · כניסה `slide-in-from-bottom` עם easing הבית (`cubic-bezier(0.16,0.84,0.26,1)`) + ‏`motion-reduce:animate-none` · ‏`roomy:hidden` (נסתר בדסקטופ אמיתי, נשאר בטלפון-לרוחב).
- **תוכן:** אייקון האפליקציה `/icons/icon-rounded.svg` ‏44px · כותרת `text-sm font-bold text-ink` · תת-שורה `text-xs text-ink-2` · CTA ‏`Button` ברירת-מחדל (44px) · ‏X ‏`ghost icon-sm` עם `hit-44 relative`.
- **מדריך iOS/דפדפנים בלי `beforeinstallprompt`:** ‏`Sheet side="bottom"` ‏(`rounded-t-2xl`) עם שלושה צעדים — צ'יפ-אייקון `h-10 w-10 rounded-xl bg-brand-soft text-brand-text` + טקסט `text-sm text-ink`.
- **תיאום FAB:** הבאנר וה-FAB חולקים את אותה פינה; כל עוד הבאנר מוצג ה-FAB מוסתר דרך `body:has([data-install-banner]) [data-agent-fab]` ‏(responsive.css).
- **תיאום עם פס הבחירה (27/10/2026):** בטלפון פס הבחירה של טבלת החייבים קבוע לאותה רצועה (z-40) — הבאנר נסתר כל עוד הפס על המסך, והוא חוזר עם ניקוי הבחירה. פירוט ב-§43.
- **תדירות:** פעם ב-session ‏(`sessionStorage`), השתקה 7 ימים אחרי סגירה, לעולם לא ב-standalone/אחרי התקנה. מפתחות: `almog:pwa-install:*`.

---

## אם משהו חסר כאן

לפני שאתה מנחש — בדוק שתי קומפוננטות קיימות באותה משפחה (טבלאות, קלפים, וכו'). אם אין דפוס קיים — שאל את המשתמש לפני שאתה ממציא וריאציה חדשה. עדכון ל-DESIGN.md הוא חלק מ-MR — לא משאיר decision לא-מתועד.

---

## חריגים מוצהרים

מסך /messages (צ'אט וואטסאפ) — חריג מאושר. מעוצב ירוק-וואטסאפ (#16a34a) כ-primary במקום blue-600, 1:1 עם ref/whatsapp.html, כדי לשמר זהות ויזואלית של וואטסאפ. אין להחיל עליו את כלל primary=blue. כל שאר המערכת ממשיכה כחול.

טופס אירוע יומן (`event-form-panel`) — חריג מאושר. שדות בגובה **44px (`h-11`)** במקום `h-10` הסטנדרטי בפאנלים, לפי החלטת המשתמש להתאמה פיקסלית ל-`ref/אירוע חדש`. חל **רק** על טופס האירוע ביומן; שאר הפאנלים (משימות/תקלות/ספקים) נשארים `h-10`.

גריד שבוע/יום ביומן — חריג מאושר. חלון השעות הוא **08:00–20:00** (שעות עבודה) במקום 07:00–20:00 שב-ref, לפי החלטת המשתמש. פריט מחוץ לחלון עובר clamp לשורת הקצה.

חיווי נוכחות בצ׳אט הפנימי (`/chat`) — חריג מאושר. ה**ירוק** (`emerald-500` נקודה, `text-emerald-600` לטקסט „מחובר עכשיו”) הוא חיווי **online/presence** בלבד — נקודה על האווטאר ב-header וברשימה, ושורת „● מחובר עכשיו” ב-header של שיחת 1:1. תואם את ה-Active-dot המוצהר (sect 9b). זה **אינו** primary — כל שאר הצ׳אט נשאר blue-600 (בועות נשלח, badge, כפתורים). הנוכחות נגזרת מ-`users.last_seen_at < 60s`, מתעדכנת חי דרך ה-SSE (`/api/chat/stream`).

### סינון טווח התאריכים ברשימות הרכש — `DateRangePicker` של הסקיל `datePicker` (27/10/2026) — חריג מוצהר מ-§6 "Date Input"

**היקף: שורת הסינון של `/purchasing` בלבד** (`ListFilters`, שני הטאבים). בכל מקום אחר §6 נשאר: `<Input type="date">` + `showPicker()`,
וביניהם **שני שדות התאריך של הטפסים** (`DocumentFormSheet`: תאריך מסמך, תאריך יעד להגשה) — הם לא נוגעים.

- **מקור:** רכיב הסקיל `~/.claude/skills/datePicker` (`DateRangePicker`), **כמו שהוא**: העתק מילולי ב-`src/components/date-range-picker/`.
  שתי סטיות מההעתק בלבד, שניהן מוגדרות ב-README של הרכיב או בכללי הפרויקט: ה-CSS עבר ל-`src/app/styles/date-range-picker.css`
  (כלל ברזל 7; ה-`import` שלו הוסר מ-`DateRangePicker.tsx`) ועטוף ב-`@layer components` (CSS גלובלי מחוץ ל-layer גובר על כל utility).
  **אין לערוך את הרכיב בפרויקט** — שינוי בו בא מהסקיל ומועתק מחדש. בדיקות היחידה של הסקיל לא הועתקו (דורשות jsdom ו-Testing Library, שאינם
  ב-devDependencies); הכיסוי כאן הוא e2e.
- **הרכיב הוא בורר שהייה של מלון:** "N לילות", "בחרו תאריך יציאה", אייקון הירח, הסטפר ו"שינוי מזיז את תאריך היציאה" קבועים בו, ונשארים כך
  (החלטת בעלים 27/10/2026). `from` = יום ההגעה, `to` = **יום היציאה**, ושניהם **כלולים** בסינון לפי `doc_date`.
- **טווח שלם או כלום:** אין בורר של "מתאריך" בלבד, של "עד תאריך" בלבד או של יום אחד, וה-"סגור" נעול עד שנבחר יום יציאה מאוחר מההגעה — גם
  טווח הפוך אי-אפשר ליצור. **אובדן יכולות מאושר במפורש:** סינון עם צד אחד פתוח, וסינון ליום אחד.
- **הסינון זז רק ב"סגור".** בזמן הבחירה הבורר עורך טיוטה (`draft` ב-`ListFilters`); ביטול, `Esc`, `X`, רקע, לחיצה בחוץ או לחיצה נוספת על
  הכפתור משאירים את הסינון כפי שהיה. טווח חצי-בחור אף פעם לא מסנן את הטבלה.
- **הכפתור וניקוי:** "מתאריך — עד תאריך" עם אייקון `Calendar` נשאר, ואחרי בחירה הוא מציג `dd/mm/yyyy — dd/mm/yyyy`. לצידו, **רק כשיש טווח**, כפתור
  `X` (`Button outline icon`, `h-11 w-11`, `data-filter-range-clear`, `aria-label="נקה טווח תאריכים"`) מנקה — לבורר אין מקום לכפתור ניקוי משלו.
- **צבעים:** דריסת טוקנים בלבד דרך `className="app-drp"` (בסוף קובץ ה-CSS): `--drp-primary` `#3d5afe` (`bg-brand`) · hover `#2c44e0` · `--drp-range` `#ecefff`
  (`bg-brand-soft`) · טבעת/צל בגוון המותג · פונט `var(--font-sans)` (Heebo, self-hosted). לבן על `#3d5afe` = 5.1:1 (AA), לכן אין דריסה של
  `--drp-primary-strong`. כל שאר הטוקנים — ברירת המחדל של הסקיל.
- **פריסה:** דסקטופ (≥768px רוחב חלון) = פופאובר צף ב-portal בשני חודשים זה לצד זה; **טלפון (מתחת ל-768) = אותו פופאובר ב-`layout="stacked"`** (חודש מעל חודש, עם חיצים) ולא ה-Bottom Sheet — ראו "טלפון". לא דוחף את העמוד. בחלון נמוך (≈800px) הפופאובר מוצמד
  לתחתית וחופף את הכפתור שלו — זו ההתנהגות המתועדת של הרכיב. `--drp-z` נשאר ברירת המחדל (100000).
- **טלפון (28/10/2026) — `layout="stacked"`, לא ה-Bottom Sheet:** ה-Sheet מציג חודשים **מהחודש הנוכחי (או מחודש ההגעה) קדימה בלבד** וללא חצים, ולכן
  אי-אפשר היה לסנן מסמך מלפני תחילת החודש — והסינון כאן מיועד בעיקר למסמכים קודמים. `ListFilters` מעביר `layout="stacked"` מתחת ל-`MOBILE_QUERY` של הרכיב
  (767px; ייבוא ישיר של אותו קבוע, בלי סף כפול) ו-`footerHint` משלו: השורה התחתונה של הרכיב נכתבה לטופס הזמנה ("…לשמירה לחצו שמור שינויים"), והכפתור שמחיל כאן את
  הסינון הוא "סגור". **ה-`stacked` כברירת מחדל שבור בטלפון** (נמדד ב-360 וב-390): ריפוד הלוח ושבעת הימים (7×44) לא נכנסים ו-`overflow-x:hidden` חותך את העמודה
  השמאלית של החודש השני; החודש השני מוסט (margin + padding + קו הפרדה של "חודש שני בשורה"); חצי הניווט 36px (כלל ברזל 6); תיבת הסיכום גולשת ב-360; ו-`100vh`
  גדול מהחלון הנראה כשסרגל הכתובות מוצג. לכן בבלוק הפרויקט שבסוף `date-range-picker.css` יש `@media (max-width: 767px)` שדורס **רק** את הפופאובר של הפרויקט
  (`.drp-root.drp-pop.app-drp`): ריפוד הלוח, יישור החודש השני, חצים 44×44, תיבת הסיכום, `max-height: calc(100dvh - 32px)`. **קבצי הרכיב לא שונו**, בלי prop חדש,
  ודסקטופ לא משתנה (גם טקסט ההנחיה שלו נשאר כפי ששוחרר ב-#142 — "…לשמירה לחצו שמור שינויים", ממצא פתוח לבעלים). מגבלות ידועות: חץ "חודש הבא" יושב בכותרת
  החודש התחתון (גוללים אליו בתוך הפופאובר), וכל חודש אחורה הוא הקשה אחת על "חודש קודם". לא נראה על טלפון אמיתי — סרגל כתובות דינמי לא ניתן לדמות ב-Playwright.
- **בדיקות:** `e2e/purchasing-list.spec.ts` — דסקטופ (פתיחה בתוך המסך בלי לדחוף את העמוד, טווח חצי-בחור לא מסנן, קצוות כלולים, ביטול/Esc, ניקוי) וטלפון
  360/390 עם `isMobile` (פופאובר בתוך המסך, חצים ≥44×44, הלוח לא רחב מהקופסה שלו ואף יום לא נחתך בקצה, החודשים מיושרים, תיבת הסיכום בתוך הפופאובר, הגעה
  לחודש שלפני הנוכחי בחץ ובחירת טווח שנגמר בשבת, שני הטאבים מסוננים, `X` ≥44×44, והבורר עדיין נפתח על החודש הנוכחי).

### קנבן תקלות/משימות — `ref/Kanva-issue` (19/10/2026) — חריג מוצהר

`ref/Kanva-issue/` (MD + HTML + PNG, 19/10/2026) **גובר על `ref/issues-board.*` בשלושה תחומים בלבד**:
(1) **גובה הלוח** — 80vh קבוע במקום "ממלא את שאר ה-viewport" (13/10); (2) **רצועת "ממתינים לשיבוץ"** —
block, ו**מוסתרת כשהיא ריקה** (במקום "תמיד מוצגת" מ-14/10); (3) **כפתור "+" בכותרת כל עמודה**.
בכל שאר הפרטים `ref/issues-board.*` ו-§41 נשארים מקור האמת. **חריג touch-target:** כפתור ה-"+" הוא
26×26 לפי הרפרנס, מתחת ל-44×44 של כלל הברזל 6 — החלטה מפורשת של רונן, דסקטופ בלבד (הלוח לא נטען
מתחת ל-`lg`).

### מסך כניסת פורטל הבעלים (`/portal/login`) — חריג מוצהר (28/09/2026)

**מקור-האמת העיצובי:** `/var/billing-proof/tenant-portal-login.md` + `Tenant Portal (standalone).html` (≥901px), הכלל ≤900 של `ref/Tenant Portal.html` **בטווח 601–900px** (עמודה אחת; פאנל המותג = פס עם הלוגו בלבד, `28px 24px`; שדות וכפתור בגדלי הדסקטופ; `.pane` = `40px 20px` — מ-28/09/2026 ערב), ו-`/var/billing-proof/tenant-login-mobile.md` + `Tenant Login Mobile (standalone).html` (**≤600px**). **ה-HTML גובר על מסמך זה בכל התנגשות, בהיקף המסך הזה בלבד** (החלטת מוצר 28/09/2026). הקבצים: `src/app/portal/login/page.tsx`, `src/components/portal/PortalLoginForm.tsx`, `src/components/portal/PortalLoginBrand.tsx`. אסור לייבא את הערכים למסכים אחרים, ו-`/login` של הצוות (`(auth)`, `components/auth`) אינו חלק מהחריג.

ערכים בלי טוקן, כ-arbitrary values במכוון:
- **פלטת slate של הרפרנס** במקום טוקני הסקין: `#0F172A` ink · `#334155` label · `#64748B` muted · `#94A3B8` soft/placeholder · `#E2E8F0` border · `#CBD5E1` border-strong · `#F5F7FB` field.
- **פאנל מותג:** gradient `linear-gradient(160deg,#0E1F5C 0%,#1633A8 55%,#2A55E8 100%)` (דסקטופ) / `165deg … 60% …` (מובייל); dot grid: `radial-gradient(rgba(255,255,255,.09) 1px,transparent 1px)` בשני הרפרנסים — תא 22px בדסקטופ, תא 20px במובייל (ההגדלה של המובייל מאותו יום בוטלה, החלטה 28/09/2026 ערב); טקסטים `#C9D3FF` / `#D6DEFF` / `#AFBDF5`; תיבת לוגו `rgba(255,255,255,.14)` + גבול `rgba(255,255,255,.25)`. כרטיס ה-preview (₪48,320 · 87% · 10 עמודות) מרונדר **כאיור סטטי** עם `aria-hidden`, בדסקטופ בלבד, בלי נתונים ובלי לוגיקה (החלטה 28/09/2026, מבטלת את ההסתרה מאותו בוקר).
- **שדות:** 48px / רדיוס 11 (דסקטופ), **54px / רדיוס 12** (מובייל), גבול 1.5px, focus ring מותגי — ולא `h-10` של הפאנלים. שגיאה = גבול `#E5484D` על רקע לבן (ולא `border-red-400 bg-red-50`); תיבת התראה `#FDECEC` / `#B03A3E`. קלט במובייל 17px (בלי zoom ב-iOS).
- **CTA:** `<Button>` של המערכת השטוחה עם override של **48px / רדיוס 11** (דסקטופ) ו-**54px / רדיוס 14 / 17px** (מובייל). ה-hover וה-disabled נשארים של המערכת (`#2C44E0`, `opacity-50`) ולא של הרפרנס (`#3149E0`, `#C9D3FF`).
- **תיבות קוד:** 56px / 22px (דסקטופ), 60px / 26px (מובייל), Inter 700, ריווח 10px / 8px.
- **מובייל:** sheet לבן ברדיוס `28px 28px 0 0` שחופף את ה-hero ב-28px; padding-top של ה-hero = `24px + env(safe-area-inset-top)` (ה-74px שברפרנס כוללים 50px של status bar שאינו חלק מה-viewport); padding-bottom של ה-sheet = `env(safe-area-inset-bottom)`.
- **קישורי "שינוי מספר" / "שליחה חוזרת":** `min-h-[44px]` (כלל ברזל 6) בתוך שורת ה-hint של הרפרנס.

#### שלב 2 — מסך הזנת הקוד: 16 המצבים (29/09/2026)

**מקור-האמת:** `ref/OTP States.html` + `ref/otp-states.md` (דיסק בלבד, מחוץ לגיט). הקובץ: `src/components/portal/PortalOtpStep.tsx`. שלב 1 (הטלפון) נשאר כפי שהיה מ-PR #43; כל מה שמתחת לכותרת "הזנת קוד" נבנה מחדש לפי הרפרנס.

- **תיבות (`.b`):** 58px / רדיוס 12 / Inter 700 26px, ריווח 8px, `dir="ltr"`. ריק `#F5F7FB`+`#E2E8F0` · מלא לבן+`#CBD5E1` · פוקוס `--brand` + `ring 4px rgba(61,90,254,.12)` · **שגיאה** `#E5484D` על `#FFF8F8` עם ספרה `#B03A3E` ורעידה `±4px` פעמיים (`portal-otp-shake` ב-`portal.css`, תחת `motion-safe:`) · הצלחה `#12A150` על `#E7F6EE` · נעול/פג-תוקף `#F1F5F9` עם ספרה `#94A3B8` · מאמת `opacity .55`.
- **שורת ההודעה:** אייקון 18px + טקסט 14.5px/500, בארבעה טונים — `err #B03A3E` · `warn #A15C07` על `#FEF4E2` · `ok #0B7A3B` · `info #64748B` על `#F5F7FB`. **קופסה צבעונית רק כשנדרשת פעולה** מהדייר (ניסיון אחרון, פג תוקף, אין חיבור).
- **כפתור ראשי:** 54px / רדיוס 14 / 17px. `dis #DCE2FF` עד שש ספרות · `on --brand` · `load` ספינר + "מאמת…" · `ok #12A150` + וי + "מחובר" · `sec` לבן עם גבול כשהפעולה היחידה אינה כניסה.
- **כרטיס שליחה חוזרת (state 09):** מופיע כשהטיימר מתאפס, במקומו. **פעולה אחת בלבד — "שלח שוב בוואטסאפ".** אין SMS במערכת ולכן הכפתור השני של הרפרנס לא נבנה.
- **חלונות:** חסימה = bottom sheet **שלא נסגר בהקשה על הרקע**, עם ספירה חיה; שגיאת מערכת = דיאלוג ממורכז עם `ERR-<status> · HH:MM` (הניסיון לא נספר, הקוד נשמר); מספר לא מזוהה = bottom sheet ענבר.
- **נגישות:** `aria-label="ספרה i מתוך 6"` לכל תיבה · `role="alert"` לשגיאה ו-`role="status"` לשאר · ספירת החסימה מוכרזת **פעם בדקה** (טקסט `sr-only` עם `aria-live="polite"`) בעוד המספר הנראה מתקתק כל שנייה · מטרות מגע 44px.
- **חריגות מוצהרות מהרפרנס:** 5 ניסיונות ולא 3 · אין SMS בשום מקום · state 16 מציע "הזנת מספר אחר" (ל"שליחת בקשת הצטרפות" אין זרימה במערכת).
- **`theme-color` לבן** מוגדר ב-`viewport` של `src/app/portal/layout.tsx` — `/portal` בלבד; אפליקציית הצוות שומרת את `#3D5AFE` של ה-root layout.
- **"פנייה לחברת הניהול"** (מצבים 12 ו-14) מחייג ל-`NEXT_PUBLIC_PORTAL_SUPPORT_PHONE`. **בלי ערך — הפעולה לא מצוירת.**

### פורטל בעלי הדירות (`/portal`) — חריג מוצהר (28/09/2026)

**מקור-האמת העיצובי:** `ref/Tenant Portal.html` (המסך `#scrPortal`) + `ref/tenant-portal-responsive.md`, ומ-14/10/2026 (סבב 3) גם `ref/almog-portal-overview/` (ה-HTML החי + ה-MD + שלושה צילומים) לטאב "סקירה" ולהדר בלבד. **ה-HTML/CSS של הרפרנס גובר על מסמך זה בכל התנגשות, בהיקף `/portal` בלבד.** הקבצים: `src/app/portal/page.tsx`, `src/components/portal/Portal{Shell,Overview,OverviewChart,CategoryList,Transactions,CategoryTrend,FundView,TxTable,BarChart,Soon,Icons}.tsx`, `src/lib/portal/{ui,blocks,export,useCountUp}.ts`, `src/app/styles/portal.css`. (`PortalReports.tsx` הוסר 14/10/2026 עם טאב "דוחות" — ראה "סוג שלישי — 'מאזן'" למטה.) **`PortalOverviewChart.tsx` נפרד מ-`PortalBarChart.tsx` בכוונה** (סבב 3) — `PortalBarChart` עדיין משרת את טאב "הכנסות והוצאות" (הגרף התקופתי) ואת פאנל מגמת הקטגוריה, ששניהם מחוץ לסקופ של סבב זה; הגרף התלת-תצוגתי של הסקירה הוא קומפוננטה עצמאית לגמרי כדי לא לגעת בהם.

- **סקין סקופי:** כל ה-CSS של הרפרנס הועתק כמו שהוא (ערכי px, צבעים, רדיוסים, צללים) לקובץ `portal.css` תחת `.portal-skin` — משתני ה-`:root` של הרפרנס מוגדרים על האלמנט הזה בלבד ולא נוגעים בטוקני ה-`@theme`. שמות שהתנגשו עם Tailwind או עם `buttons.css` קיבלו קידומת `p` (`.pgrid`, `.pring`, `.pbtn*`); כללי הטבלה תקפים רק בתוך `.tw`, כך שטאב הקרן (`FundTab` של `finance/*`, ללא שינוי) מרונדר כמו ב-`/finance?view=resident`.
- **Inter למספרים** (`.num` = `--font-inter` + `tnum` + `direction:ltr; unicode-bidi:isolate`), ו**gradient בפאנל המותג בכניסה** — שני החריגים ל"Heebo בלבד" ול"שטוח בלבד" בפורטל. Inter נטען פעם אחת ב-root layout (`--font-inter`) ולא נטען שוב ב-layout של הפורטל.
- **מבנה:** תוכן `max-width:1280px`, grid של 12 עמודות (`gap:20px`, 14 במובייל), כרטיסים ברדיוס 16 (`22px 24px`, 18 במובייל), top bar **שורה אחת בכל רוחב מעל 600px** (מסבב 3, ראה "Top bar" למטה — אין יותר תת-מצב "טאבלט" נפרד) · ≤600 אווטאר בלבד **ושורת הטאבים מוחלפת בדוק צף** (מ-14/10/2026 — "פורטל — דוק ניווט תחתון למובייל" למטה). Breakpoints של רשת הכרטיסים: 1180 → 900 → 600 (`max-width`) — ללא שינוי בסבב 3.
- **Top bar — Sliding pill + Scroll-aware (סבב 3, 14/10/2026, 1:1 ל-`ref/almog-portal-overview`):** גלולה כחולה-רכה (`<span class="pill">` בתוך `.nav`, ממוקמת אימפרטיבית מ-`PortalShell.tsx` דרך refs — לא state, כדי שהזזתה לא תעורר רינדור) מחליקה אל מתחת לטאב הפעיל (`left/width/top/height`, `cubic-bezier(.22,1,.36,1)` 350ms) — מחליפה את הרקע השטוח שהיה על `.nav button.on`. ב-`useLayoutEffect` לפני הצביעה (אין הבהוב בפריים הראשון), ומתמקמת מחדש בכל שינוי טאב, ב-resize (debounce 150ms) וב-260ms אחרי שגלילה חוצה את סף ה-40px (אחרי שמעבר הכיווץ מתיישב). **כיווץ בגלילה:** מעבר ל-40px גובה ההדר 68→54px, הלוגו 40→32px, גובה הטאבים 40→36px — הכול ב-250ms (`.top.shrink`). **שורת הטאבים מתכווצת וגוללת בתוך עצמה (`flex:1 1 auto; min-width:0; overflow-x:auto`) בכל רוחב מעל 600px — אין יותר "שורה שנייה" נפרדת לטאבלט.** נקודת ה-760px של הרפרנס (מעבר לשורה שנייה) **לא** אומצה — סף ה-600px הקיים של הפורטל גובר במפורש בכל התנגשות, כפי שנדרש; ≤600px שורת הטאבים מוחלפת כולה בדוק (ללא שינוי). **הבאג שזה גם מתקן (רונן לא מצא "דיווח על תקלה" בדסקטופ שלו אחרי סבב 2):** `.nav` היה `flex:none` **בלי** `min-width:0` — מלכודת flexbox קלאסית: ה-`overflow-x:auto` העצמי שלו אף פעם לא היה יכול להפעיל בפועל, כי הפריט מעולם לא נדחס מתחת לרוחב התוכן שלו. מתחת לרוחב המדויק שנמדד ב-28/09 (1280px, **לפני** שהתווסף `.top-report`), ה-nav הבלתי-מתכווץ דחף את `.top-report` ואת `.me` מעבר לקצה הנראה בלי scrollbar גלוי — בדיוק מה שרונן תיאר. עכשיו `.nav{flex:1 1 auto;min-width:0}` באמת מתכווץ וגולל בתוך עצמו, כך ש-`.top-report` ו-`.me` (שניהם `flex:none`, **מחוץ** לנתיב הגלילה של ה-nav) תמיד שומרים את המקום שלהם — גלויים בכל רוחב מעל 600px, כולל ההדר המכווץ. שם הבניין נשאר מה שמתקצר ב-ellipsis (`.bld b`, ללא שינוי).
- **גרף הסקירה (`PortalOverviewChart.tsx`, סבב 3):** SVG ידני נפרד (לא `PortalBarChart`, ראה למעלה), גובה קבוע **280px** (לא 240px כמו `.chart` — כרטיס `.ovch` נפרד), שלוש תצוגות מאחורי `.seg` (עמודות · מגמה **ברירת מחדל** · מאזן חודשי): עמודות עם כניסה מונפשת (`height`/`y` מ-0, stagger 40ms לקבוצה), מגמה עם שני `polyline` שנמתחים (`stroke-dashoffset`, 900ms) ומילוי גרדיאנט דוהה-פנימה, נקודות קופצות (`r` 0→3.5, stagger 45ms) וקו `#F27D81` להוצאה (שונה מ-`#FDA4A7` של עמודות/מאזן, 1:1 לרפרנס); מאזן חודשי עם עמודות שסוטות מקו אפס מקווקו (ירוק `--green` מעלה, אדום `--red` מטה), ציר סימטרי `balanceAxis` (שתי מדרגות לכל צד, כמו ה-±120K/±60K הקבועים של הרפרנס, אך מחושב דינמית — לא קבוע). כניסה מחדש בכל מעבר תצוגה/תקופה (`key={view}-{span}` על הקומפוננטה — remount מלא, במקום רילוג ידני של כל אנימציה). **Tooltip ב-hover ובכל `.tip`/`.tip .in/.out`** (אותם טוקנים בהירים, ראה "ניגודיות ה-tooltip" למטה) — **וגם ב-tap** (`matchMedia('(hover:hover)')` מבדיל מגע מעכבר: מגע מחליף/סוגר tooltip על החודש, עכבר ממשיך לנווט לטאב "הכנסות והוצאות" כמו קודם — אין רגרסיה בהתנהגות הדסקטופ). ציר Y ב-`niceAxis`/`balanceAxis` (מדרגות "יפות") — הרפרנס השתמש במקסימום קבוע. **KPI עם count-up** (`useCountUp`, 900ms ease-out cubic, rAF טהור — לא תלוי ב-`:hover`, ולכן זהה במגע) על הכנסות/הוצאות/יתרת קופה. **"לאן הולך הכסף" (`PortalCategoryList.tsx`):** 8 ראשונות + "הצגת כל N הקטגוריות" (N דינמי, לא 19 קבוע כמו ברפרנס) — כניסה בגלילה (`useArmOnView`, סף 25%, `.ovcats` כדי לא לגעת ב-`.cats.tgl` של טאב "הכנסות והוצאות"), שורות נכנסות בהדרגה, קו ההתקדמות נמתח (800ms) והסכום+האחוז רצים — אותה אנימציה גם בהרחבת הרשימה. **Phase 0 (14/10/2026):** לסקירה **לא היו** אנימציות לפני סבב זה כלל (לא count-up, לא כניסה, לא `IntersectionObserver`) — ההנחה שהייתה "אנימציה קיימת שלא רצה באנדרואיד" לא התאמתה לקוד; הכול כאן נבנה מחדש, בלי שום תלות ב-`:hover`/עכבר, ולכן רץ זהה במגע מהרגע הראשון. **לא נגוע:** `PortalBarChart.tsx` (טאב "הכנסות והוצאות" + מגמת קטגוריה) ממשיך ללא אנימציית כניסה, ללא tap-tooltip — מחוץ לסקופ.
- **כניסת אנימציה בגלילה, לא ב-mount (סבב 4, 14/10/2026):** Phase 0 של סבב 4 מצא שגרף הסקירה (`PortalOverviewChart`) וה-count-up של ה-KPI (`useCountUp`) רצו עם `useEffect`/double-rAF **על ה-mount** — בלי שום תלות בנראות. במובייל הכרטיסים האלה יושבים מתחת לכרטיס "היתרה שלך לתשלום", ולכן האנימציה כבר הסתיימה לפני שהמשתמש גולל אליה — בדיוק ההשערה שרונן דיווח עליה ("האנימציה לא נראית בטלפון"), ובניגוד ל"לאן הולך הכסף" שכבר נבנה עם `IntersectionObserver` מסבב 3. **התיקון:** `useArmOnView` (`src/lib/portal/useArmOnView.ts`) — hook משותף אחד, סף 25%, מזוין פעם אחת ולא מתאפס — מחליף גם את ה-`IntersectionObserver` הפרטי שהיה ב-`PortalCategoryList` (אותו מנגנון, DRY) וגם שער את הגרף וה-KPI: עד שהרכיב בפועל נכנס למסך, הגרף נשאר במצב ההתחלה (קווים/עמודות ב-0) וה-KPI מציג 0. החלפת תצוגה/תקופה ממשיכה לפעול בדיוק כמו קודם — `key={view}-{span}` ממשיך ל-remount את הגרף (שמזיין את עצמו מחדש כי זה mount חדש), וה-`target` החדש ב-`useCountUp` ממשיך להריץ מחדש גם כש-`armed` כבר `true` מהפעם הקודמת. `prefers-reduced-motion` ו-hydration שמצייר מצב סופי ב-SSR נבדקו ב-Phase 0 ונשללו כגורם — אין להם קוד בכלל בשני הרכיבים.
- **גרף (`PortalBarChart.tsx`, טאב "הכנסות והוצאות" + מגמת קטגוריה — ללא שינוי בסבב 3):** SVG ידני לפי `drawChart` (padding 28/44, `bw=min(18, gw×.28)`, תווית כל חודש שני כשהקבוצה צרה מ-34px, redraw ב-`ResizeObserver`, tooltip `.tip` על hover, לחיצה על חודש → טאב "הכנסות והוצאות" של אותו חודש). בלי ספריית גרפים. ציר Y ב-`niceAxis` (4 מדרגות "יפות") — הרפרנס השתמש במקסימום קבוע.
- **טבלאות:** 5 עמודות (תיאור · קטגוריה · תאריך · סכום · מסמך) ב-`.tw`; ≤600 list rows לפי ה-MD. תגית `t-green` להכנסה / `t-gray` להוצאה; סכום `+` ב-`green-ink` (`.amt.in`) / `−` ב-`red-ink` (`.amt.out`); **תאריך: הוצאה `DD.MM.YYYY`, הכנסה `MM.YYYY`** (להכנסה אין תאריך — רק חודש). אין שורת `.sb` (הרפרנס מציג שם צד-נגדי, ושם ספק לעולם לא יוצא לפורטל). כפתור `.doc` רק כשמתג "הצג מסמכים לדיירים" דלוק.
- **בלוקים כבויים (`PORTAL_BLOCKS`, `src/lib/portal/blocks.ts`):** "היתרה שלך לתשלום", "יתרת קופת הבניין", "שיעור גבייה" + "X מתוך Y דירות שילמו" — כבויים; ה-markup וכללי ה-grid נשמרים, הדלקה משחזרת את הרפרנס. כשהם כבויים: שני KPI ב-`c6` בדסקטופ, **שניים זה לצד זה במובייל** (הכלל "הראשון על שתי העמודות" חל רק ב-`data-count="3"`).
- **פורמט סכום של הרפרנס:** `₪8,820` (סימן צמוד, קיבוץ en-US) — `fmtIls`.
- **עיגול לתצוגה (28/09/2026 ערב):** כל סכום כספי בפורטל ובתצוגת הדייר של האדמין מוצג ב**שקלים שלמים, בלי אגורות**, בעיגול חשבוני רגיל (0.5 מעלה, על הערך המוחלט: `1,240.60 → ₪1,241`, `−2.5 → −₪3`) — דרך פונקציה אחת, `fmtIls` (`roundShekels`) ב-`src/lib/portal/ui.ts`; אין עיצוב סכום אחר בפורטל, וגם טאב הקרן (`FundTab` ב-`residentMode`) מקבל אותה דרך `format`. **סכומים מסכמים** (סה״כ, ממוצע, הפרש, אחוזים, שינוי מול חודש קודם) מחושבים תמיד מהסכומים המדויקים (`sumExact`, ה-totals של השרת) ומעוגלים רק בתצוגה — הפרש של ₪1 בין סכום השורות המעוגלות לסה״כ תקין. הסימן של הפרש/מאזן נקבע **אחרי** העיגול (`fmtSigned`: `₪0`, לא `−₪0`; `fmtDelta`: `₪0`, לא `+₪0`). **לא משתנה:** ה-DB, החישובים בשרת, מסכי ההזנה ב-`/finance` (`ils()`), והייצוא לאקסל — הסכום המדויק כמספר עם `numFmt '#,##0.00'`.
- **צבעי הכנסות והוצאות (28/09/2026 ערב):** כל סכום של הכנסה ב-`--green-ink` (`#0B7A3B`), כל סכום של הוצאה ב-`--red-ink` (`#B03A3E`), הסימנים `+`/`−` נשארים — המחלקות `.in`/`.out` על `.amt`, `.kpi .v`, `.cat .a` ו-`.tip` (portal.css — ב-`.tip` אותן מחלקות, אך בטוקנים הבהירים; ראה החריג שמתחת), ובטאב הקרן `amountTones(residentMode)` (`table-shared.tsx`: `text-(color:--green-ink)` / `text-(color:--red-ink)`; באדמין נשארים emerald/rose). חל על שורות טבלאות ו-list rows, המספר הגדול ב-KPI "הכנסות"/"הוצאות", סכומי קטגוריות, סה״כ וממוצע בדוחות, שורות ה-tooltip של הגרף, וההכנסות/הוצאות/מאזן בקרן. **חריגים:** הפרש/מאזן/עודף — ירוק כשחיובי, אדום כשלילי, נייטרלי ב-0 (`signClass` לפי הערך המעוגל); יתרת בנק והכרטיס הכהה — נייטרליים; "החשבון שלי" — חוב מעל 0 ב-`red-ink` (`.v.red`); שורת `.d` ב-KPI — ירוק/אדום שם = "טוב"/"רע", לא הכנסה/הוצאה, ללא שינוי; עמודות הגרף — 1:1 לרפרנס (כחול להכנסות, ורוד/אדום להוצאות).
- **ניגודיות ה-tooltip של הגרף (29/09/2026):** ה-tooltip הוא המשטח **הכהה** היחיד שסכום נוחת עליו (רקע `--ink` `#0F172A`), ושם טוקני ה-ink כהים מדי: `--green-ink` `#0B7A3B` = **3.28:1**, `--red-ink` `#B03A3E` = **2.99:1** — שניהם מתחת ל-**4.5:1** של WCAG AA. לכן **בתוך `.tip` בלבד** אותן מחלקות `.in`/`.out` מקבלות את הטוקנים הבהירים של הסקין: `--green` `#12A150` = **5.30:1**, `--red` `#E5484D` = **4.56:1**. **אין החלפה גלובלית** — על הכרטיסים הלבנים הזוג הבהיר דווקא **נכשל** (`--green` 3.37:1, `--red` 3.91:1), ולכן השורות, ה-KPI, הקטגוריות, סה״כ/ממוצע בדוחות והקרן נשארים ב-`green-ink`/`red-ink` בדיוק כפי שהיו. ערך נייטרלי (`signClass` מחזיר `''` ב-0) אינו נושא מחלקה ונשאר בלבן של ה-tooltip, והפרש לפי סימן מקבל את אותו טיפול. חל על שני הגרפים שמשתמשים ב-`PortalBarChart` (סקירה + שורת קטגוריה נפתחת בדוחות). בלי hex חדש ובלי טוקן חדש. נאכף ב-`e2e/portal-numbers.spec.ts` — הצבע המחושב של שורת הכנסה ושל שורת הוצאה ב-tooltip, רקע ה-tooltip (הבסיס שעליו נמדדה הניגודיות), ובאותה בדיקה עצמה גם השורות וה-KPI, כך שהחלפה שתזלוג מחוץ ל-`.tip` תיפול.
- **URL:** `?tab=ov|tx|fund|acc|dec|bal`, `m=YYYY-MM|YYYY-Qn|YYYY-Hn|YYYY` (**התקופה של טאב "הכנסות והוצאות"**, ארבע הרמות), `n=6|12` (סקירה), `f=in|out` (סינון). `?tab=fund` הישן ממשיך לעבוד, וגם קישור ישן שנושא **רק** `?m=` — בכל אחת מארבע הצורות — נוחת על טאב "הכנסות והוצאות" באותה תקופה, בדיוק כפי שנחת לפני העיצוב מחדש. הקישורים נבנים ב-`usePortalHref` מה-pathname הנוכחי ונושאים `view`/`apt`, כך שאותם רכיבים משרתים גם את התצוגה המקדימה של האדמין ב-`/finance?view=resident`. **הטאב `rep` ("דוחות") והפרמטר `r=` הוסרו 14/10/2026** — `bal` ("מאזנים") תפס את מקומו בניווט (ראה הסעיף "סוג שלישי — 'מאזן'" למטה); קישור ישן עם `?tab=rep` נופל לסקירה, כמו כל טאב לא מוכר.
- **"החשבון שלי" והכרטיס הכהה (28/09/2026 ערב):** הכרטיס `.mine` (c4, 1:1 לרפרנס בלי כפתור התשלום): הסכום הגדול = `total_debt` (סכום על כל דירות הטלפון), תגית `t-red` "חוב פתוב" מעל 0 / **`t-ok` "אין חוב"** ב-0 (`rgba(18,161,80,.2)` / `#9BE3B8`), `.row2` = "דמי ניהול ₪X" · "מים חמים ₪Y", שורת `.asof` "נכון ל-DD.MM.YYYY" (13px `#AAB4C8`), וכפתור `.pbtn.pbtn-lg.pbtn-more` ("לפירוט המלא", `rgba(255,255,255,.1)`, טקסט לבן) → טאב `acc`. הטאב "החשבון שלי": 4 `.card.kpi.c3` (יתרה לתשלום ב-`red-ink` מעל 0; חיוב חודשי כטקסט `.v.txt` 18px/margin-top 14px), כרטיס "פירוט" (`.details`, `white-space: pre-line`, טקסט בלבד), הכרטסת מהרפרנס נבנתה ומוסתרת ב-`PORTAL_BLOCKS.ledger=false`, הערת שוליים `.foot` 13px `ink-muted`. **דירה מאורכבת עם חוב (בהליך משפטי או אצל פתאל) רואה את החוב שלה בדיוק כמו כל דירה אחרת** — אותם שדות, אותו כרטיס, בלי תגית/סימון/טקסט על ארכוב, הליך משפטי או פתאל (החלטת רונן 28/09/2026 ערב; החליפה את כרטיס "הנתונים בבדיקה מול חברת הניהול"). טלפון עם כמה דירות = בלוק `.acc-block` לכל דירה.
- **התאריכון בלחיצה אחת של "הכנסות והוצאות" (29/09/2026) — יכולת קבועה, אסור להסיר:** **אותה קומפוננטה** של `/finance` — `src/components/finance/PeriodPicker.tsx` עם `residentMode` ו-`variant="portal"` — בתוך ה-`.per` שב-`.hd` של הטאב. ה-trigger לובש את `.sel` של הרפרנס (ומקבל ממנו גם רוחב מלא ב-≤600 ו-`min-height:44px` ב-`pointer:coarse`); הפאנל זהה למשטח הצוות: כותרת « כל YYYY » בין שני חצים (החץ הימני = שנה קודמת ב-RTL), לחיצה על השנה בוחרת שנה שלמה, רשת חודשים **3×4** שכל שורה בה רבעון עם תווית "רבעון N" לחיצה, וכל זוג שורות מחצית עם תווית אנכית "מחצית א׳/ב׳". בחירת רבעון/מחצית/שנה צובעת את **כל** החודשים שבטווח כבלוק (`bg-brand-soft` + `border-brand-border`) והתווית עצמה מודגשת (`bg-brand`). **כל לחיצה בוחרת וסוגרת — אין מצב טווח ואין לחיצה שנייה.** מובייל = bottom sheet, דסקטופ = popover. אצל דייר: רק חודשים **מפורסמים** לחיצים (נקודה ירוקה `emerald-500`), ורבעון/מחצית/שנה לחיצים רק אם יש בהם חודש מפורסם (`rangeHasPublished`); חודש עתידי תמיד אינרטי. ברירת המחדל = החודש האחרון שפורסם, ותקופה שדייר לא רשאי לפתוח חוזרת אליו (`residentPeriodFor`). הבחירה נכתבת ל-`?m=` ב-`startTransition` והשרת מרנדר מחדש (`key={period.key}`). **ה-accent הוא `bg-brand` `#3D5AFE`** — ה-primary של המערכת השטוחה, וגם הברנד של הרפרנס; ה-`blue-600` שהיה שם קדם למערכת השטוחה ותוקן כאן בשני המשטחים. **כל נתוני הטאב נגזרים מהתקופה** — KPI, שורות, קטגוריות, ייצוא ה-xlsx, ויתרת הבנק שהופכת ל"יתרת בנק לסוף התקופה" (החודש המפורסם האחרון בתקופה שיש לו ערך). לתקופה מרובת-חודשים נוספים שני אלמנטים בלבד: שורת `.note` "כולל N מתוך M חודשים" וכרטיס `c12` "הכנסות מול הוצאות" עם `PortalBarChart` — **עמודה לכל חודש מפורסם בתקופה** (חודש מוסתר אינו חור בגרף, הוא פשוט לא שם), ולחיצה על עמודה פותחת את אותו חודש. **חודש בודד מרונדר בדיוק כמו קודם** — בלי גרף ובלי שורת ה-N מתוך M.
- **מגמת קטגוריה בטאב "הכנסות והוצאות" (06/10/2026):** כל שורת קטגוריה — בכרטיסי "הכנסות לפי קטגוריה" ו"הוצאות לפי קטגוריה" — היא `<button>` (`.cat.cat-tg`, `aria-expanded`) שנפתח ונסגר בלחיצה על כל השורה; chevron (`ChevronIcon`, `--ink-soft`) בעמודה השלישית של ה-grid = **הקצה השמאלי** בשורה הראשונה, מסתובב 180° בפתיחה (`.15s`). הסכום והאחוז בשורה = **סך התקופה של התאריכון, ללא שינוי**. ה-padding של הכפתור (`6px 0`) מרים את משטח המגע ל-≥44px וה-gap של הרשימה ירד בהתאם (`.cats.tgl` = `2px`, 6+2+6 = 14 הקודם) וכך גם ה-margin העליון שלה (18 → 12, בגלל ה-6 של השורה הראשונה) — השורות לא זזו. `.cats`/`.cat` של הסקירה **לא נגעו** (שם השורות אינן לחיצות). **הפאנל הפתוח** (`PortalCategoryTrend`): גרף עמודות של **עד 12 החודשים המפורסמים האחרונים** של הקטגוריה — לא תלוי בתאריכון — מ-`GET /api/portal/finance/categories/[id]/monthly` בפתיחה הראשונה, נשמר בזיכרון הדף עד רענון. SVG ידני בתוך קופסה `dir="ltr"` (`.trend`, 180px; ≤600: 160px) — **ישן משמאל, חדש מימין**, ושאר השורה RTL; עמודה דקה לכל חודש (`min(14, 42%` מרוחב העמודה`)`, מינימום 4) **מעוגלת למעלה בלבד** (רדיוס 4), בגוון הרך של הסוג — הוצאה `--red-soft` `#FDECEC`, הכנסה `--green-soft` `#E7F6EE` — והעמודה הפעילה בגוון המלא (`--red`/`--green`); חודש מפורסם בלי תנועות = עמודה בגובה 0 (התווית נשארת). ציר Y: `trendAxis` — 4–5 קווים (`#EEF1F6`) שהעליון בהם קרוב מעל העמודה הגבוהה (המדרגה ה"יפה" הקטנה, 1·2·2.5·5×10ⁿ, שמכסה את המקסימום בעד ארבע מדרגות; `niceAxis` של שאר הגרפים תמיד מצייר ארבע ויכול להעמיד את הראש על כמעט פי שניים — 80K מעל עמודה של 43K), עם תוויות `axisLabel` (`0 · 5K · 10K · 20K`, Inter 11 `#94A3B8`). תווית חודש: `monthShort` (Heebo 12, 11 בעמודה צרה מ-30px, `#64748B`), ו**כשהחלון חוצה שנים — שתי ספרות שנה בכל התוויות** ("דצמ׳ 25"); כשאין מקום — כל תווית k-ית, נספר מהחדש (החדש תמיד מתויג). ריחוף (עכבר) / הקשה (מגע) → `.tip` הכהה הקיים: שם החודש + הסכום המלא `₪X,XXX` (`fmtIls`, `.num .in/.out` — הזוג הבהיר של ה-tooltip), מעוגן לקצה השמאלי/הימני בשליש הקיצוני כדי לא לצאת מהכרטיס. **מצבים:** "טוען…" (בגובה הגרף), "אין נתונים להצגה" (קטן, ממורכז — כשאין חודש עם סכום), "לא ניתן לטעון את הגרף." + "נסה שוב". **בתצוגה המקדימה של האדמין** אין session של פורטל, ולכן הפאנל מציג הערה ("בתצוגה המקדימה הגרף אינו נטען — בעלי הדירות רואים אותו בפורטל.") ולא פונה ל-API. **מחוץ לתחום:** בלי ספריית גרפים, בלי השוואת שנים, בלי הדגשת התקופה הנבחרת.
- **"יתרת קופת הבניין":** ה-KPI של הרפרנס חזר (`PORTAL_BLOCKS.cashBalance`), מוצג רק כשמתג "הצג יתרת בנק לדיירים" דלוק ויש ערך לחודש מפורסם; `.d` = "+/−₪X מול החודש הקודם" רק כשלחודש המפורסם הקודם יש ערך. בטאב "הכנסות והוצאות" KPI רביעי "יתרת בנק לסוף החודש" (`.kpis[data-count="4"]`, 4 עמודות; ≤600 שתיים). בלי ערך — ה-grid נסגר בלי חור (שני KPI ב-c6 / שלושה עם המקומי).
- **Top bar — שם הבניין:** הטקסט ב-`.bld b` הוא **"בניין אלמוג, חיפה"** (השם המלא נשאר בכניסה וב-`<title>`); נמדד לראשונה 28/09/2026 ושוב 14/10/2026 (סבב 3, אחרי ההוספה של `.top-report` וה-pill): בלי ellipsis ב-1280/1440 בדפדפן מלא-רוחב. **מתחת לכך — ה-nav גולל בתוך עצמו (למעלה), לא חותך את `.bld`.** **אין שורה שנייה מתחת לשם הבניין** (הוסרה 17/10/2026, "ניקוי כפול דיווח על תקלה") — מספר הדירות (`countContacts()`, ספירת שורות `public.contacts`, אחת לדירה; 290 בפרודקשן) הוצג שם ("290 דירות · ועד הבית") ונשבר ל-"290" חשוף בלי המילה "דירות" ברוחבי טאבלט מסוימים: `.bld span` היה מוגבל ל-`max-height:20px` (שורה אחת) עם `overflow:hidden`, וכשהטקסט נשבר לשתי שורות ברוחב צר יותר השורה השנייה ("דירות · ועד הבית") נחתכה. המספר היה נכון (לא שגוי) — הבאג היה ויזואלי בלבד; הוחלט להסיר את השורה כליל ולא לתקן את ה-CSS.
- **שדה האדמין "יתרת בנק לסוף החודש"** (`BankBalanceField`, `/finance` שוטף, ליד טוגל הפרסום): `Input` בגובה `h-[38px]` (כמו pill הטוגל), `dir=ltr` + `font-num`, שמירה ב-blur/Enter, Escape מחזיר, × מוחק; מצב שגיאה `border-red-400 bg-red-50`. קריאה בלבד = pill עם הערך.
- **תצוגה מקדימה של האדמין** (`/finance?view=resident`): פס `role=status` בסגנון באנר ה-indigo של DESIGN (`border-indigo-200 bg-indigo-50`), טקסט "תצוגה מקדימה — כך רואה דייר", `select` דירה `h-10 rounded-[10px]`, וכפתור `outline` "יציאה מתצוגת דייר" — מחוץ ל-`.portal-skin`. הפורטל עצמו ב-`preview` בלי כפתור התנתקות.

### פורטל — "דיווח על תקלה" (`/portal/report`) — חריג מוצהר (03/10/2026)

**מקור-האמת העיצובי:** `ref/issue-report-form.md` (המפרט) + `ref/Issue Report Form (standalone).html` ו-`ref/issue-report-form (1).png` (רפרנס ויזואלי). הרפרנס גובר על מסמך זה בהיקף המסך הזה בלבד, **למעט חריגות שהוחלטו (03/10/2026) וגוברות על הרפרנס:** תמונות בלבד (אין וידאו), עד 5, מונה "2/5 תמונות"; אין כפתור/מסך מעקב ואין אזכור לוואטסאפ — במסך 04 כפתור אחד "חזרה לדף הבית" (ראשי) והטקסט "חברת הניהול קיבלה את הדיווח ותטפל בו בהקדם."; סיכום 04 = מספר קריאה · מיקום · דחיפות · תמונות; אין שדה דירה. הקבצים: `src/components/portal/PortalIssueReport.tsx`, `src/app/portal/report/page.tsx`, `src/app/styles/portal-report.css`, `src/lib/portal/{issueReport,imagePrep}.ts`.

- **סקין:** תחת `.portal-skin`, כל המחלקות בקידומת `pir-` (`portal.css` כבר מחזיק `.hd`, `.foot`, `.chips`, `.note`, `.tag`). ערכי ה-px, הרדיוסים והגופנים 1:1 לרפרנס. העמודה `max-width:560px` במרכז; מ-601px עם גבול צד `var(--border)` על רקע `--bg` של הפורטל.
- **טוקנים:** כל צבע שיש לו מקבילה בסקין הפורטל — דרך המשתנה שלו (`--brand*`, `--ink*`, `--border*`, `--field`, `--red*`, `--green*`, `--amber*`). **חמישה ערכים בלי מקבילה — מקומיים למסך** (`.pir`): `--pir-field-err #FFF8F8` (רקע שדה בשגיאה) · `--pir-tile #FAFBFF` (אריחי מדיה, "+") · `--pir-btn-dis #DCE2FF` (כפתור השליחה לפני מוכנות) · `--pir-thumb #E9EDF5` (רקע ממוזערת) · `--pir-ring rgba(61,90,254,.12)` (טבעת פוקוס). לא נוספו לטוקנים הגלובליים.
- **סטיות מכוונות מהמוק הסטטי:** ריפוד עליון של הכותרת 10px (+safe-area) במקום 4px — ה-4px של הרפרנס יושבים מתחת לפס סטטוס מדומה. הצ'יפים המהירים מוצגים כל עוד "מיקום" ריק (גם במצב שגיאה — הדרך המהירה למלא אותו). שורת הממוזערות נשברת לשורה שנייה (5×64px לא נכנסים ב-320px). צ'יפים (30px) ו-× (22px) מקבלים hit-area של 44px ב-`::after`. ה-"+" פותח שורת בחירה "צילום / גלריה" מתחת לממוזערות (לא popover — לא חורג מהמסך ב-360px). **כפתור החזרה בראש המסך (סבב 3, 14/10/2026):** `.pir-icb` (אייקון בלבד) הוחלף ב-`.pir-back` — חץ **וגם** טקסט "חזרה" גלוי, עדיין 44px גובה — רונן ביקש דרך חזרה ברורה לסקירה.
- **כפתור השליחה:** נראה מושבת (`--pir-btn-dis`) כל עוד שדה חובה ריק ולא בוצע ניסיון (מצב 01), **אבל לחיץ** — הלחיצה היא הדרך למצב 03. מושבת באמת רק בזמן כיווץ תמונה או שליחה (ספינר על הממוזערות ועל הכפתור).
- **ולידציה:** בשליחה; מאז כל שדה שהציג שגיאה נבדק חי. באנר `role="alert"` "יש למלא N שדות חובה" (1 = "יש למלא שדה חובה אחד"), גלילה ופוקוס לשגיאה הראשונה. שגיאה בשדה בפוקוס שומרת את הגבול האדום עם טבעת אדומה.
- **הכניסה (`PortalShell`), עודכן 17/10/2026 (סבב 4, "ניקוי כפול דיווח על תקלה"):** `.top-report` (`pbtn-secondary pbtn-sm`, לא `.nav button`, כדי שלא יקרא כטאב שביעי) בשורת הניווט העליונה, בקצה השמאלי (אחרי `.nav`, לפני `.me`) — **הנתיב היחיד** לבעלים רגיל, בכל רוחב מעל 600px; **≤600px** שורת הטאבים כולה (כולל `.top-report`) מוחלפת בדוק הצף, "פתח תקלה" בתפריט ה-+.
  - **הכפתור הכחול הגדול מעל התוכן (`pbtn pbtn-primary pbtn-lg`, אייקון משולש אזהרה) הוסר לבעלים רגיל, בכל רוחב — לא רק הוסתר.** עד 14/10/2026 (סבב 2) זה היה הנתיב היחיד; מ-14/10 עד 17/10 (סבב 2–3) הוא נשאר **בנוסף** ל-`.top-report` שנוסף, בראש התוכן של כל טאב — כפילות, ולא רק בטאב "סקירה": רונן ביקש להסיר אותה. מ-17/10/2026 הוא מרונדר **רק** למשתמש restricted (טלפון חסום): אין לו `.top-report` (מוצג רק `!restricted`) ואין לו דוק (`PortalMobileDock` גם הוא `!restricted`-בלבד), ולכן בלעדיו לא יהיה לו שום דרך לדווח — אצלו הכפתור נשאר גלוי וברוחב מלא בכל רוחב (`.pir-entry`; המחלקה `.pir-entry-always` הוסרה — אין יותר מצב "לפעמים מוסתר" לנגד אותה).
  - נמדד 03/10/2026, שוב 14/10 ו-17/10: ה-top bar זהה לפיקסל ל-`main` ב-360/601/1181/1280/1440. הנתיבים (`.top-report`, ה-`.pir-entry` של ה-restricted) לא מוצגים בתצוגה המקדימה של האדמין — אין session פורטל.
  - **הדוק במסך `/portal/report` עצמו — תוקן בסבב 3 (14/10/2026):** סבב 2 הרכיב את `PortalMobileDock` גם במצב הטופס (01–03) וגם במצב 04 (הקבלה). **Phase 0 של סבב 3 מצא:** ה-`.pir-foot` הדביק (כפתור השליחה) קיבל אז פיצוי (`bottom:96px`) כדי לא להיות מכוסה — אבל **הגוף הנגלל** (`.pir-body`, אריחי/ממוזערות התמונות) לא קיבל שום פיצוי מקביל, כך שבגלילה לתחתית הדוק הצף יכול היה לכסות את אזור התמונות. **ההחלטה:** הדוק מורכב **רק** במצב 04 (הקבלה) — לא במצב הטופס כלל; `.pir-foot` חזר ל-`bottom:0` הרגיל (אין צורך בפיצוי כשאין דוק). **מצב 04 (`.pir-done-foot`, לא דביק) — תוקן בסבב 4 (14/10/2026):** Phase 0 של סבב 4 מצא שהכפתור "חזרה לדף הבית" עדיין לא קיבל שום פיצוי מול הדוק שכן כן מורכב במצב הזה — ראה "פורטל — דוק ניווט תחתון למובייל" למטה, "מסכים".

### פורטל — טאב "החלטות ופרוטוקולים" (`?tab=dec`) — חריג מוצהר (05/10/2026)

**מקור-האמת העיצובי:** `ref/portal/decisions-tab.md` (המפרט) + הטאב `dec` ב-`ref/portal/Tenant Portal (standalone).html` ו-`ref/portal/decisions-{desktop,mobile}.png`. הרפרנס גובר על מסמך זה בהיקף הטאב הזה בלבד, **למעט חריג אחד שהוחלט (05/10/2026) וגובר על הרפרנס: אין שורת צ'יפים של קטגוריות** (הכל / אסיפות דיירים / תקציב וכספים / תחזוקה ושיפוצים / פרוטוקולים). סרגל הכלים הוא **שדה החיפוש בלבד**, ולכן גם **תגית הנושא האפורה ירדה משורת ה-meta** — אין עמודת `topic` בסכימה, ואין במה לקבץ מלבד סוג המסמך. הקבצים: `src/components/portal/PortalDecisions.tsx`, `src/app/styles/portal.css` (הבלוק "החלטות"), `src/lib/decisions.ts`.

- **סקין:** תחת `.portal-skin`, ערכי ה-px של הרפרנס 1:1. מחלקות: `.dec-tools` · `.srch` · `.drows` · `.yr` · `.drow`/`.dmain`/`.dic`/`.dtx`/`.dmeta`/`.dbody`/`.dact` · `.fsz`. ה-`.chev` של הטאב מוגדר **תחת `.drow`** כי `portal.css` כבר מחזיק `.tw tr.exp .chev` בסקופ אחר.
- **מבנה:** רשימה שטוחה אחת, מהחדש לישן, חתוכה ב**מפרידי שנה** (`.yr`, Inter 700 13px `--ink-soft`, קו לשמאל) מעל כרטיס סרגל כלים. שורה מכווצת: אריח PDF 42×42 רדיוס 11 ב-`--red-soft`/`--red-ink` · כותרת 15.5px/600 · שורת meta 13px (**תגית סוג · תאריך `DD.MM.YYYY` · "PDF · גודל"**) · chevron שמסתובב 180° בפתיחה. פתוחה: `--brand-border` + צל רך, divider מקווקו, פסקת תקציר (14.5px, `max-width:640px`), ושני כפתורים.
- **רווח של 12px בין כרטיסי המסמכים (סבב 4, 14/10/2026):** Phase 0 מצא ש-`.drow + .drow { margin-top: 10px }` היה CSS מת — כל שורה ישבה ב-`<div key={d.id}>` עוטף משלה, כך ש-`.drow` לא היה אף פעם ה-sibling הישיר של `.drow` אחר, והכרטיסים נצמדו זה לזה בלי רווח באף רוחב. **התיקון:** הרשימה כולה (`PortalDecisions.tsx`) מרונדרת כ-`<Fragment key={d.id}>` במקום ה-`<div>` העוטף, כך ש-`.yr`/`.drow` הם ילדים ישירים של מכולה חדשה `.drows` — `display:flex; flex-direction:column; gap:12px` (כלל הברזל "Gap Over Margin" — ה-parent קובע את הריווח, לא margin נקודתי על `.drow`). `.yr` עצמו ירד מ-`margin:22px 0 10px` ל-`margin:10px 0 10px` כדי לפצות על ה-12px שה-`gap` תורם עכשיו גם לפני מפריד שנה (12+10=22, זהה לערך הקודם); ל-`.yr` הראשון ברשימה (אין `gap` לפניו) יש כלל נקודתי שמחזיר אותו ל-22px (`.drows > .yr:first-child`). חל על שני היעדים של הקומפוננטה — "החלטות ופרוטוקולים" ו"מאזנים" כאחד (אותו רכיב משותף).
- **תגית הסוג:** "החלטה" + המספר כשקיים ("החלטה 14/2026") ב-brand-soft (`--brand-soft`/`--brand-ink`, inline — אין לה tone מוכן ב-`portal.css`); "פרוטוקול" ב-`t-green`. **פרוטוקול לעולם לא נושא מספר**, גם אם יש ערך בעמודה.
- **סוג שלישי — "מאזן" (14/10/2026):** `doc_type` מרחיב ל-`'decision' | 'protocol' | 'balance'` (מיגרציה `20261014122339`, אדיטיבית — רק הרחבת ה-CHECK). **הטאב `dec` ממשיך להציג רק `decision`/`protocol`** (`listPublishedDecisions()` מסנן `doc_type <> 'balance'` ב-SQL) — "פרוטוקולים" **לא** קיבל טאב נפרד, החלטת מוצר מפורשת (הרשימה המאוחדת כאן נשארת כפי שהייתה, החלטה מוצהרת 05/10/2026). שורות `balance` חיות **בטאב נפרד "מאזנים"** (`?tab=bal`, `listPublishedBalances()`), שתפס את מקום הטאב "דוחות" שהוסר — אותה קומפוננטה (`PortalDecisions`, פרופ `kind="balances"`), תגית `t-amber`, לעולם לא נושאת מספר, אפס שינוי בסקין. מסך האדמין `/decisions` נשאר רשימה שטוחה אחת לשלושת הסוגים, בלי בורר/טאבים — אותה החלטה מ-05/10/2026, מורחבת.
- **צ'יפי סוג בטאב `dec` (14/10/2026, סבב 2) — לא הקטגוריות של הרפרנס:** "הכל · החלטות · פרוטוקולים" (`.chips`/`.chipf` — אותן מחלקות ש-`?f=` הכנסות/הוצאות משתמש בהן בטאב `tx`; לא הקטגוריות התמטיות שהוסרו ב-05/10/2026 לעיל, שנשארות לא-קיימות). מסנן לפי `doc_type` בלבד, קיים רק עבור `kind="decisions"` (היעד `balances` נושא סוג אחד, בלי צ'יפים). משתקף ב-URL (`?tab=dec&type=protocol`) דרך `window.history.replaceState` — בלי round trip לשרת, כמו `changeFilter` של טאב `tx`: הרשימה כבר כולה בצד הלקוח (אותו עקרון "live ו-local" של שדה החיפוש), אז צ'יפ הוא סינון מקומי בלבד. ב-+ של הדוק: "החלטות"/"פרוטוקולים" פותחים את הטאב עם הצ'יפ המתאים כבר נבחר (`PortalScreen` מעביר `initialType` + `key` כדי שהניווט הזה — להבדיל מלחיצה על צ'יפ בתוך הטאב — ירנדר את הקומפוננטה מחדש); "דיווח על תקלה"/"מאזנים" לא נושאים `type`.
- **הכפתורים:** "פתיחת המסמך" (`pbtn-primary pbtn-sm`, טאב חדש) ו"הורדה" (`pbtn-secondary pbtn-sm`, אותו נתיב עם `?download=1`). **בפורטל** שניהם מצביעים על `/api/portal/decisions/<id>/file` — **לעולם לא על `/api/files` ולא על ה-bucket**; מפתח האובייקט לא מגיע ללקוח כלל.
- **בתצוגת הצוות (`/finance?view=resident&tab=dec`, 07/10/2026):** לצוות אין session פורטל, ולכן הכפתורים הולכים בנתיב הצוות `/api/files/portal-decisions/<key>` (`portal_decisions:view`). **צוות בלי `portal_decisions:view`** (נכנס לתצוגה דרך `finance:view` בלבד) — השורה נפתחת כרגיל עם התקציר, אבל **במקום שני הכפתורים** מופיעה שורה אחת `.dlock` (13px, `--ink-muted`, אותו מרווח עליון של `.dact`): "תצוגה בלבד — פתיחת המסמך והורדתו דורשות הרשאת „החלטות ופרוטוקולים”." — ולא כפתורים שעונים 403 אחרי לחיצה. גם מפתח האובייקט לא נשלח אליו. ה-403 בנתיב נשאר כהגנה.
- **מצבים:** חיפוש בלי תוצאות → "לא נמצאו תוצאות" + "נסו מילת חיפוש אחרת או נקו את החיפוש." (ללא המילה "סינון" — אין סינון). **אין מסמכים כלל** → המצב הריק של הטאב (`.card.empty`, אריח PDF): "עדיין לא פורסמו החלטות או פרוטוקולים" — ולא שדה חיפוש מעל כלום.
- **מובייל (≤600):** אריח 38×38, כותרת 14.5px, `.fsz` (גודל הקובץ) מוסתר, כפתורים ברוחב מלא, `.dbody` בלי ההזחה של 56px. `padding-bottom` ל-dock התחתון מגיע מ-`portal-dock.css`, לא מהבלוק הזה — ראה "פורטל — דוק ניווט תחתון למובייל" למטה.
- **ניווט (עודכן 14/10/2026):** עד 14/10/2026 לפורטל לא היה bottom nav בשום רוחב — שורת ששת הטאבים (`.nav`) הייתה הניווט בכל רוחב, כולל מובייל. **מ-14/10/2026 יש דוק צף ב-≤600px** (`PortalMobileDock`, ref/mobile-bottom-nav — ראה הסעיף הבא); מ-601px ומעלה `.nav` נשאר הניווט בדיוק כפי שהיה (כולל הגלילה האופקית ב-≤1180px, ראה "פורטל בעלי הדירות — חריג מוצהר" למעלה) — השינוי חל **רק** על ≤600px. **סבב 2 (14/10/2026):** הדוק עצמו עבר מ-`PortalShell` בלבד ל**כל מסך פורטל אחרי התחברות** — גם `/portal/report` (שלא עבר דרך `PortalShell`), עם `tab={null}` (אין טאב "פעיל"); היעד היחיד שעדיין אין בו דוק הוא `/portal/login` (ה-OTP). ראה "פורטל — דוק ניווט תחתון למובייל" למטה.

### פורטל — דוק ניווט תחתון למובייל (≤600px) — חריג מוצהר (14/10/2026)

**מקור-האמת העיצובי:** `ref/mobile-bottom-nav/Mobile Bottom Nav.html` (פרוטוטייפ חי, כולל כל האנימציות) + `mobile-bottom-nav.md` (המפרט). הרפרנס גובר על מסמך זה בהיקף הדוק בלבד. הקבצים: `src/components/portal/PortalMobileDock.tsx` (ולוגיקת ה-magnification), `src/app/styles/portal-dock.css`, אייקונים חדשים ב-`src/components/portal/PortalIcons.tsx` (קידומת `Dock*`, 1:1 מה-ref — לא הגלייפים הקיימים של שאר הפורטל, גם כשהצורה קרובה).

- **נקודת שבירה:** הרפרנס הניח ≤767px; **בפועל ≤600px** — נקודת השבירה המוביילית הקיימת של הפורטל (הקסקייד 1180 → 900 → 600, "פורטל בעלי הדירות — חריג מוצהר" למעלה). ≤600px שורת הטאבים (`.nav`) מוסתרת (`display:none`) והדוק תופס את מקומה; **מ-601px ומעלה אין שינוי**.
- **משתנה `--dock-h` אחד לכל ההיסט מעל הדוק (סבב 4, 14/10/2026):** `calc(14px + 54px + env(safe-area-inset-bottom))` — ה-bottom offset של הגלולה, גובהה שלה, וה-safe-area ביחד, מוגדר פעם אחת על `.portal-skin` (`portal-dock.css`). הדוק עצמו נגזר ממנו (`bottom: calc(var(--dock-h) - 54px)`, ולכן גם הוא מכבד את ה-safe-area מעכשיו — לפני הסבב הזה `bottom:14px` קבוע התעלם ממנה). `.wrap` מקבל `padding-bottom: calc(var(--dock-h) + 16px)` ב-≤600 — לא מספר שרירותי אלא גובה הדוק + 16px, כך שהפריט האחרון בכל רשימה (כולל טאבי "החלטות"/"מאזנים") נגיש במלואו. כל כפתור fixed/sticky שצריך לשבת מעל הדוק עושה זאת עם `bottom: calc(var(--dock-h) + 12px)` לפחות (ראה המסך הבא).
- **מבנה הדוק (RTL, מימין לשמאל):** סקירה (בית) · הכנסות והוצאות (גרף) · **FAB (+)** · קרן שיפוצים (צבע) · החשבון שלי (משתמש). גלולה צפה `position:fixed;bottom:14px`, רקע `rgba(255,255,255,.92)`+`backdrop-filter:blur(12px)`, גובה בסיס 54px; פריטים 40px (`.di`), FAB 46px (`.fab`). פריט פעיל: `--brand-soft`/`--brand-ink` + נקודת אינדיקציה 4px. הפריט הפעיל מסונכרן מה-`tab` של השרת (לא state מקומי כמו בפרוטוטייפ) — "dec"/"bal" לא מסומנים כפעילים בדוק עצמו (אין להם פריט ייעודי; ראה תפריט ה-+).
- **תפריט פעולות מהירות (ה-+):** סיבוב 45° ל-X + רקע `--ink` בפתיחה (`.3s cubic-bezier(.34,1.56,.64,1)`); רקע כהה `rgba(15,23,42,.5)` על כל המסך; ארבעה כפתורי גלולה לבנים (פתח תקלה · החלטות · פרוטוקולים · מאזנים), stagger 50ms מהפריט הקרוב ל-FAB להחיצוני (`nth-last-child`), spring `cubic-bezier(.34,1.56,.64,1)`. **"החלטות" ו"פרוטוקולים" הם שני כפתורים ואותו טאב** (`?tab=dec`) — הרשימה המאוחדת לא התפרקה (ראה הסעיף הקודם) — **אך כל אחד פותח אותו עם צ'יפ הסוג המתאים כבר נבחר** (`?tab=dec&type=decision|protocol`, סבב 2 — ראה "צ'יפי סוג בטאב dec" למעלה); **"מאזנים" הוא היעד החדש היחיד** (`?tab=bal`), בלי `type`. בחירת פעולה מנווטת וסוגרת את התפריט — **לא toast** (ה-toast בפרוטוטייפ הדגמה בלבד). סגירה גם בלחיצה חוזרת על ה-+ ובלחיצה על הרקע הכהה.
- **Magnification — עכבר (1:1 לרפרנס) ומגע (סבב 2, 14/10/2026 — חריג מוצהר מעל הרפרנס):** בסיס 40px (FAB 46px) → +24px לפי מרחק המצביע (טווח 100px, עקומה ריבועית f²), lerp 0.25 ב-`requestAnimationFrame`, `align-items:flex-end`. כתוב ישירות ל-`style.width/height` דרך refs (לא state) כדי לא להילחם בקצב ה-spring. **עד 14/10/2026** זה היה מנוטרל לחלוטין במגע (`matchMedia('(hover:hover)')`) — בדיוק כפי שהרפרנס קובע ("Magnification רק בעכבר — במגע אין hover והאנימציה הייתה קופצת"); **זה מה שרונן דיווח עליו כ"האנימציה לא עובדת" באנדרואיד — לא באג, התנהגות מכוונת שהתבלבלה עם תקלה.** **מ-14/10/2026 (סבב 2):** אותו אלגוריתם בדיוק עוקב גם אחרי אצבע (`touchstart`/`touchmove` על `.dock`, לא על `.qmenu`) — משתנה `pointerX` משותף לעכבר ולמגע, בלי שינוי בנוסחה. `touch-action:none` על `.dock`/`.qa` מונע מהחלקה על הדוק לגלול את הדף שמתחתיו. מכשיר מובייל-רוחב-בעכבר (חלון דסקטופ שהוצר ל-≤600px) ממשיך לקבל את האפקט כרגיל — העכבר עדיין עכבר.
- **קפיצת לחיצה (Tap press-bounce, מגע בלבד — סבב 2, 14/10/2026, אין ברפרנס כלל):** כל פריט בדוק וכל כפתור ב-+ — `touchstart` מכווץ ל-`scale(.9)` (מהיר, `.1s ease`, מחלקה `.tap-press`); אם האצבע לא זזה מעל 10px עד `touchend` זה tap מאושר — קפיצה חזרה ב-`scale(1)` תוך `.3s cubic-bezier(.34,1.56,.64,1)` (מחלקה `.tap-release`), ורק **אחרי** שהאנימציה מסתיימת (300ms, `setTimeout`) מופעל ה-`click` של הכפתור עצמו (לא עותק מקבילי של ה-onClick — קריאה אמיתית ל-`el.click()`, שה-`e.preventDefault()` ב-`touchend` מנע מהדפדפן להפעיל קודם). תזוזה מעל 10px = swipe, לא tap: מבטל את `.tap-press` בלי `.tap-release` ובלי ניווט (המגניפיקציה למעלה ממשיכה לעבוד על אותה החלקה — שני מנגנונים נפרדים). **בעכבר אין שינוי בכלל** — קליק עכבר לא עובר דרך `TouchEvent` ומנווט מיידית כמו קודם, גם ל-FAB.
- **Tooltips:** בועה כהה מעל כל פריט ב-hover, fade+slide 180ms — 1:1 לרפרנס (hover בלבד, לא רלוונטי למגע).
- **"פתח תקלה" בתצוגה המקדימה של האדמין:** מושמט מתפריט ה-+ (אין session פורטל לאדמין) — אותו שער בדיוק כמו `.top-report` (ראה "פורטל בעלי הדירות — חריג מוצהר" למעלה, "הכניסה").
- **מסכים (סבב 2 הוסיף, סבב 3 — 14/10/2026 — צמצם):** הדוק מורכב גם ב-`/portal/report` (לא רק דרך `PortalShell`) — `tab={null}` שם — **אך מ-סבב 3 רק במצב 04 (הקבלה), לא במצב הטופס** (01–03): Phase 0 של סבב 3 מצא שהגוף הנגלל של הטופס (אריחי/ממוזערות התמונות) לא קיבל פיצוי מקביל לזה שקיבל `.pir-foot` הדביק, כך שהדוק הצף יכול היה לכסות את אזור התמונות בגלילה לתחתית. `.pir-foot` חזר ל-`bottom:0` (`portal-report.css`) — ראה פירוט ב-"פורטל — 'דיווח על תקלה'" למעלה. **מצב 04 — תוקן בסבב 4 (14/10/2026):** `.pir-done-foot` (לא דביק — הפריט האחרון בעמודת flex של `min-height:100dvh` עם `margin-top:auto`) לא קיבל שום פיצוי מול הדוק שכן כן מורכב שם, ונחת בדיוק מתחתיו — כפתור "חזרה לדף הבית" מכוסה. תוקן ב-`portal-dock.css` עצמו (לא ב-`portal-report.css`, כדי שכל חישוב ההיסט מהדוק יישב במקום אחד): `padding-bottom: calc(var(--dock-h) + 12px)` ב-≤600px בלבד (הדוק מוסתר מעל 600px ממילא).
- **אייקונים:** קבוצה נפרדת (`DockHomeIcon`, `DockTrendIcon`, `DockFundIcon`, `DockAccountIcon`, `DockPlusIcon`, `DockWrenchIcon`, `DockProtocolIcon`, `DockBalanceIcon`) — נתיבי ה-SVG של ה-ref בדיוק; "החלטות" בתפריט ה-+ משתמש ב-`DecisionsIcon` הקיים (אותו path בדיוק ברפרנס הזה וב-ref הקיים של הפורטל — צירוף מקרים, לא כוונה).

### מודול צ׳יפים — חריג מוצהר (08/2026)

**מקור-האמת העיצובי: `/var/billing-proof/Chip2.html` (חלון ההנפקה הרב-אישי) + `/var/billing-proof/Chip2.md` (השפה הוויזואלית — פלטה/טיפוגרפיה/מידות; זהה בתוכנו ל-`Chip.md` המקורי). הרפרנס גובר על מסמך זה בכל התנגשות, בהיקף מודול הצ׳יפים בלבד** (החלטת מוצר). הרפרנס המקורי `/var/billing-proof/whatsapp-broadcast/Chip.html` **הוסר מהדיסק** — העיצוב שנגזר ממנו מיושם בקוד וסעיף (א) להלן נשאר התיעוד שלו. ה-scope נאכף טכנית: כל הטוקנים מוגדרים כ-CSS vars תחת המחלקה **`.chips-skin`** (`src/app/styles/chips.css`) — שום ערך לא דורס את ה-`@theme` הגלובלי, ו-`font-num` הגלובלי נשאר Inter. אסור לייבא את פלטת הצ׳יפים למסכים אחרים.

**(א) נגזר ישירות מהרפרנס (מחייב 1:1) — חלון ההנפקה (`IssueChipSheet`):**

- פלטה: brand `#3D5AFE` (hover `#2E49E8`, soft `#EEF1FF`, ink `#2B3FB8`, border `#C9D3FF`) · ink `#141B34`/`#5A6386`/`#98A0BC`/`#C9CEE0` · גבולות `#E7EAF4`/`#D6DAEA` · רקע `#EEF1F8`, משטח משני `#FAFBFE`, hover `#F3F5FC` · ירוק `#22A06B` (soft/border/ink) · ענבר `#F5A524` · סגול `#7C4DFF` · אדום `#E5484D`.
- header גרדיאנט `linear-gradient(115deg,#2B3FB8,#3D5AFE 62%,#5872FF)`; 5 כרטיסי סעיף (ראש עם אייקון-tone + קו מפריד): דירה=כחול, בעל הצ׳יפ=סגול, סוג=ענבר, מספרים=כחול, עמלה=ירוק.
- כרטיסי תפקיד 2×2: ריק=גבול מקווקו + „השלם פרטים ›”; נבחר=גבול brand + רקע soft + טבעת + עיגול ✓; תגית „גר בדירה” (soft-blue, לבנה בנבחר).
- Segmented פיזי/אפליקציה: מיכל alt מרופד radius 13, פעיל=brand + צל.
- מספרי צ׳יפ: שורת הוספה (קלט מונו + „+ הוסף מספר”, Enter מוסיף) → תגיות; **אין מחיקת צ׳יפ מונפק** — הסרה קיימת רק לתגית *ממתינה* (טרם הונפקה); כיתוב „צ׳יפ שהונפק לא נמחק…”.
- מידות: קלט/כפתור 44px (footer 46px) · רדיוסים 22/16/13/11/9/6 · תגית 22px · טיפוגרפיה: כותרת 21/800, סעיף 15.5/800, תווית 13/700, קלט 14.5.
- Checkbox מסומן = **ירוק** `#22A06B` + ✓ לבן (22px, radius 7).
- **מספרים ב-IBM Plex Mono** (`--font-chip-mono` → `.chip-num`, `direction:ltr`, tabular) — חריג לחוק „Inter בלבד”; תקף רק בתוך `.chips-skin`.
- Footer: ראשי בהתחלה (RTL), spacer, „סגור” בסוף.

**(ב) הורחב לפי הפלטה (החלטות עיצוב שלי — הרפרנס לא מכסה):**

- **טבלת `/chips` — מ-28/11/2026 (לילה, רונן: „פחות תגיות וקישוטים, יותר סדר; אין גלילה בתוך הטבלה, אף פעם”) — מחליף את כל מה שמתחת לגבי מבנה הטבלה:** 12 עמודות, עובדה אחת בכל אחת, מימין לשמאל — דירה · מחזיק הצ׳יפ · סוג מחזיק · מספר צ׳יפ · סוג צ׳יפ · צ׳יפים למחזיק · סטטוס · הונפק · סיום שכירות · הזמנה · מנפיק · הערות. **רק הסטטוס תגית צבעונית** (22px, `--chip-green-soft` / `--chip-red-soft`); כל השאר טקסט 13/500 (`--chip-ink`; הונפק ומנפיק `--chip-ink-muted`), בלי מסגרת ובלי אייקון בתא — חוץ מפותחן ההערות, שהוא הטקסט עצמו. מחזיק: השם (כפתור טקסט, 13.5/700 → פאנל המחזיק) ומתחתיו, רק כשהמרשם קורא לתפקיד בשם אחר, „במרשם: X” (11.5/500 `--chip-ink-soft` — בלי צבע ובלי תגית; אותו דבר בחלון ההנפקה ובחלון ההזמנה ליד שדה השם, `.ci-regname`). „סיום שכירות”: התאריך; ענבר מודגש (`text-amber-700`) „עוד N ימים” / „חסר תאריך”; אדום מודגש (`text-red-700`) „הסתיים” והשורה `bg-red-50/80` — צבע של טקסט, לא תגית; התאריך מתחת ב-11.5 `--chip-ink-soft`. הערות: שורה אחת (`truncate`), תוויות „מזמין:” „לשומר:” „מסירה:” ב-700 `--chip-ink-muted`. **אין קופסת גלילה:** כל עמודה `minmax(0, fr)` (הסטטוס וההונפק עם רצפה של 70 / 62px), ערך ארוך נשבר, שום `after:` לא יוצא מהתא (אזור הלחיצה המוגדל של „הזמנה N” יצא פיקסל מתחת לקופסת `overflow-x-auto` והוליד פס גלילה — `docs/chip-orders.md`, „סגירת המודול לפני הפרסום”); כותרות 12/700 `--chip-ink-soft`, ארבע ממוינות (דירה, מחזיק, הונפק, סיום שכירות) עם חץ 14px. כרטיס צר מ-760px (container query) — כרטיס לכל צ׳יפ: `dl` של תווית (12/700 `--chip-ink-soft`) וערך, אותן 12 עובדות באותו סדר. מתחת: `Pagination` המשותף (§9), 50 לעמוד. **„הזמנות” — אותם כללים:** בלי קופסת גלילה (מתחת ל-897 / 734px — הכרטיסים), 50 לעמוד, התגיות כמילים (`ChipOrderTags`: 12.5/600 `--chip-ink-muted`, שלוש האזהרות 700 `--chip-red-ink`, מופרדות ב-` · `), בלי אייקונים בתוויות ובכפתורי הפעולה. העמודות שלה לא השתנו.
- ~~טבלת `/chips`: **שם המחזיק = העמודה הראשית** (מתחתיו דירה + badge תפקיד); מספר צ׳יפ כתגית-ref (פעיל=ירוק, לא-פעיל=**אדום** מקווקו+קו-חוצה); badges „לא במרשם”, „N צ׳יפים”, match-type; empty-state ייחודי לחיפוש.~~ (עד 28/11/2026.)
  - **ההזמנה של הצ׳יפ (27/11/2026, ערב — הכרעת רונן; הזמנה שנמסרה חיה כאן, דרך הצ׳יפים שלה):** צ׳יפ שהונפק להזמנה מציג מתחת לתגית המספר שורה אחת: **„הזמנה N”** (12.5/700 `--chip-brand-ink`, קו תחתון בריחוף, hit-area של 44px דרך `after:`) — כפתור שפותח את חלון ההזמנה, למי שיש לו `chips:edit` (כמו השורות); בלי ההרשאה טקסט 12.5/600 `--chip-ink-muted`. ~~אחריו אייקון ההערות של ההזמנה~~ — **מ-28/11/2026 (ערב, רונן) ההערות בעמודה משלהן, „הערות”** (אחרונה, `2fr`; הטבלה נשארת `min-w-[880px]` — ב-960px היא גללה הצידה ב-1280px עם תפריט הצד — ונכנסת לרוחב המסך מ-1280px; בדיקת e2e מקבעת את זה): `ChipOrderNotesText` — „מזמין: …”, „לשומר: …”, „מסירה (מי · מתי): …”, אחת אחרי השנייה עם ` · `, 12.5/500 `--chip-ink` והתוויות 700 בענבר; עד שתי שורות (`line-clamp-2`, ירידות שורה נקראות כרווח); ריחוף או לחיצה פותחים את אותו `Popover` של האייקון עם כל הערה במלואה. הערה ריקה לא מופיעה; צ׳יפ בלי הערות — „—”. **בטלפון** הטקסט נמצא ברצועה התחתונה של הכרטיס, מתחת ל„הזמנה N”. **בטלפון** הכרטיס מקבל רצועה תחתונה (`border-t`, `min-h-11`, `px-4 py-2`) עם אותה שורה: כפתור הכרטיס לא יכול להכיל כפתור, ולכן הכרטיס הוא `div` עם הכפתור והרצועה. מופיע רק למי שיש לו `chips_orders_manage:view` (השרת לא שולח את ההזמנה לאחרים). הייצואים של הלשונית מקבלים ארבע עמודות בסוף: „מס׳ הזמנה” ושלוש ההערות.
- KPI cards (4: פעילים · באפליקציה · אבדו ב-30 יום · דירות ללא צ׳יפ פעיל), פאנל מחזיק (`ChipHolderPanel`, קריאה בלבד), ChipsTab בפאנל הדירה, mobile cards — אנטומיית DESIGN.md עם פלטת הרפרנס. **`ChipDetailPanel` נמחק (09/2026)** — אין פאנל פרטים, אין טאב היסטוריה, אין מנגנון "בקר" (הטאב "ממתין לחסימה בבקר", כרטיס ה-KPI וכפתור "סומן בבקר" הוסרו; העמודה `controller_synced` נשארה ב-DB בלי UI). **כל לחיצה על צ׳יפ בכל מקום — שורת טבלה (דסקטופ+מובייל), שורה בפאנל המחזיק, שורה ב-ChipsTab, deep-link `?chip=` מהתראות — פותחת אך ורק את חלון ההנפקה של הדירה של אותו צ׳יפ.** למשתמש ללא `chips:edit` השורות אינרטיות (לחלון אין מצב קריאה).
- מה שהרפרנס לא מגדיר נופל ל-DESIGN.md: error state (`border-red-400 bg-red-50`), loading/skeletons, dialogs לאישורים, mobile, ו-touch targets (חיצי הפעולה מקבלים hit-area ‏44px גם כשהוויזואל 30px).
- **התפקיד השמור `other` מוצג „אורח” — בכל המודול (הכרעת רונן, 24/11/2026; עד אז „אחר”).** משמעות: צ׳יפ זמני שהשומר או ההנהלה מנפיקים לאורח. כך הוא נקרא בכל מקום שהתפקיד מוצג: badge התפקיד בטבלת `/chips` (שורה וכרטיס), כותרת פאנל המחזיק ו-ChipsTab בפאנל הדירה (`RESIDENT_ROLE_LABEL`), חלון ההנפקה (`ROLE_SHORT`), והודעות השגיאה של השרת שמזכירות את התפקיד. טקסט תצוגה בלבד: הערך השמור נשאר `other`; אין שינוי במסד, בחוזה ה-API או בלוגיקה — המערכת לא מנהלת תוקף או „זמניות”. „אחר” נשאר רק במקום שאינו התפקיד הזה: תג שורת דירה ב„פירוט עסקה” כשהשורה מערבת תפקידים שאינם בעלים + שוכר.

**התנגשויות שתועדו (הרפרנס ניצח, בהיקף המודול):** פונט מספרים (IBM Plex Mono במקום Inter) · גווני ink/גבולות/רקעים (וריאנט מוזז של ה-skin) · brand-hover `#2E49E8` במקום `#2c44e0` · גרדיאנט header שונה מ-§28.2 · גובה קלט 44px במקום `h-10` · checkbox ירוק במקום brand · רדיוסים ייעודיים · משפחות ירוק/ענבר/סגול hex במקום Tailwind tones · footer עם ראשי-בהתחלה במקום `PanelFooter` המשותף.

**(ג) חלון ההנפקה הרב-אישי (08/2026) — מקור כל אלמנט:**

| אלמנט | מקור |
|---|---|
| בלוק "בעל צ׳יפ" חוזר (`.oblock`): גבול 1.5 `--chip-violet-border` (`#DECDFF` — טוקן שנוסף מ-Chip2), radius 14, badge ממוספר מונו 28px, ראש שם+תפקיד, מצב ריק מקווקו | Chip2 ‏1:1 |
| מפריד (`.sepline`) + תווית "מספרי הצ׳יפ של {שם}" | Chip2 ‏1:1 |
| כפתור "+ הוסף בעל צ׳יפ" — רוחב מלא, 48px, מקווקו סגול-soft | Chip2 ‏1:1 |
| תגית ממתינה — **ענבר מקווקו**, מצב "ממתין להנפקה" + נקודה ענברית, X לבן-ענבר (אדום ב-hover); ‏409 → אדום + "מספר תפוס" | Chip2 ‏1:1 (מצב ה-409 — אקסטרפולציה) |
| תגית צ׳יפ **שמור** — פעיל = ירוק (`--chip-green-*`); **לא-פעיל = אדום** (09/2026, מחליף את האפור): גבול מקווקו `--chip-red-border`, רקע `--chip-red-soft`, מספר `--chip-red-ink` + קו-חוצה, badge "לא פעיל" לבן עם נקודה `--chip-red`, badge סוג וטוגל באותה משפחה. נבדל מתגית ה-409 הממתינה, שמשתמשת ב-`--chip-red` החזק ובתווית "מספר תפוס" | הנחיה גוברת (צילום עיצוב). **האדום חל על כל המודול, ללא חריגים** — חלון ההנפקה, טבלת `/chips` (`ChipNumberTag`/`StatusPill`), `ChipsTab` (`ChipRow`) ו-`ChipHolderPanel`, באותם ערכים בדיוק. מחוץ לחלון ההנפקה זה שינוי classes בלבד — אין טוגל בטבלה/בטאב/בפאנל המחזיק. התווית האחידה בכל המודול: **"לא פעיל"** (לא "מושבת") |
| בורר סוג פר-מספר (`.typemini` בשורת ההוספה) + badge סוג על כל תגית (אייקון+טקסט בגבול inline-start) | Chip2 ‏1:1, כולל התווית **"כרטיס"** (09/2026 — מחליף את "פיזי"; ערך ה-DB `chip_type='physical'` לא השתנה) |
| בורר תפקידים בתוך בלוק | **Chip2 ‏1:1 (החלטת משתמש 09/08, מחליפה את ההחלטה הקודמת לשמור 2×2)**: שורה קומפקטית אחת — 4 כפתורים `flex-1` בגובה 40px, radius 10, ✓ בתוך הכפתור; ‏sel=brand+טבעת, ‏taken=`.taken` (רקע alt, ✓ רפאים, not-allowed), תפקיד ללא פרטים=disabled; פרטי המרשם/"גר בדירה"/"השלם פרטים" עברו לשורת hint ‏(`.rhint`) מתחת לשורה, והשם/טלפון מתמלאים בשדות שמתחת |
| Footer | **הנחיה גוברת**: ראשי-בהתחלה נשמר (Chip2 הפך את הסדר בטעות — מסומן שם "unchanged") |
| X על בלוק | Chip2 מציג תמיד; **הוחלט**: מוצג רק לבלוק **בלי** צ׳יפים שמורים (הסרת בלוק לעולם לא "מעלימה" צ׳יפ קיים) |
| Toggle על צ׳יפ שמור בתוך החלון | **הנחיה גוברת (09/2026 — מחליפה את חוק הדיאלוגים):** פעולה מיידית בלחיצה אחת, **אפס דיאלוגים**. כיבוי → `window.confirm("להשבית את צ׳יפ <מספר>?")` בלבד, ואז `POST …/deactivate` עם `reason='unknown'`; הדלקה → `POST …/reactivate` בלי סיבה ובלי שאלה. optimistic: התגית מתחלפת מיד, כשל (כולל 409 "מספר תפוס") מחזיר אותה + `toast.error`. סדר התגית: **[טוגל] [badge סטטוס] [מספר] [badge סוג]**. אין מחיקה — צ׳יפ שהונפק לעולם לא נמחק |
| **תיקון מספר** על תגית שמורה (09/2026) | הנחיה גוברת: המספר בתגית הוא כפתור; לחיצה → שדה inline באותה תגית (`chip-num`, LTR, גבול brand + ring). **Enter/blur שומרים מיד** (כמו הטוגל), Escape מבטל. optimistic: המספר מתחלף מיד; `PATCH /api/chips/:id {chip_number}`; **409** כשצ׳יפ **פעיל** אחר מחזיק את המספר (בדיקה אפליקטיבית — האינדקס החלקי מכסה רק פעילים) → המספר חוזר + toast; מספר שכבר בחלון → toast בלי בקשה. האירוע: `chip_events` `event_type='note'`, `new_value={chip_number:{old,new}}`, `reason='תיקון מספר'` (בלי מיגרציה) |
| **עריכת בעל צ׳יפ על בלוק שמור** (09/2026) | הנחיה גוברת: שם/טלפון ניתנים לעריכה גם כשלבלוק יש צ׳יפים שמורים; **תפקיד** ניתן לשינוי רק לתפקיד שאף בלוק אחר לא מחזיק (`takenRoles`; „אורח” — הערך `other`, עד 24/11/2026 „אחר” — תמיד פנוי). השינוי חל על **כל** צ׳יפי הבלוק בשמירה, ב**אותה טרנזקציה** עם ההנפקה (`POST /api/chips` עם `updates:[{id, holder_name?, holder_phone?, resident_role?}]`, zod, all-or-nothing). ה-diff נמדד מול הערכים שהבלוק נזרע בהם (`orig`) — בלוק שלא נגעו בו לא שולח דבר. הפוטר: "הנפק צ׳יפ" / "שמור שינויים" / "שמור והנפק" לפי מה שיש. עמלה/הערות של שמורים — לא נערכים |


**(ד) הזמנות צ׳יפים (12/11/2026) — הרחבה של החריג, באותה פלטה:**

- **`/chips`** — מתג תצוגה „צ׳יפים | הזמנות” מתחת לשורת הכותרת, **רק** למי שמחזיק `chips_orders_manage` (אדמין / סופר אדמין). בלי ההרשאה העמוד נשאר בדיוק כמו שהיה. תצוגת ברירת המחדל: „צ׳יפים” (הבאנר, ה-KPI והטבלה בלי שינוי). „הזמנות” = `?view=orders`. כפתור פעיל: `--chip-ink` על לבן, 44px; מונה ההזמנות בטיפול בעיגול brand.
- **רשימת ההזמנות** (`ChipOrdersPanel`; מ-13/11/2026 **שורה לכל דירה בהזמנה פתוחה**; מ-25/11/2026 אחריהן גם הזמנות הקבלה — שנאספו ברגע שנרשמו — החדשה ראשונה, בלי להיספר במונה שעל הלשונית) — אותה אנטומיה של `ChipsTable`: כרטיס radius 16, גריד בשורות בדסקטופ (min-w 1024, ו-1186 עם עמודת הפעולה — מ-26/11/2026; עד אז 760 / 900; גלילה אופקית בכרטיס) וכרטיסים בטלפון. **עמודות, מימין לשמאל (מ-26/11/2026, תשלומים מקצה לקצה): מס׳ הזמנה · מזמין · תגיות · דירה · כמות · תאריך הזמנה · תשלום · חשבונית · סטטוס (· פעולה)** (מ-25/11/2026, סבב רביעי — הכרעת רונן — עד 26/11: מזמין · תגיות · דירה · כמות · תאריך הזמנה · סטטוס (· פעולה)). „מזמין” = השם, ומתחתיו תפקיד + טלפון — **בלי תגים** (וכשהחיפוש מצא את השורה דרך אדם אחר, שורת „בעל צ׳יפ בהזמנה: …”). שורה לחיצה רק עם `chips:edit`: לחיצת עכבר בכל מקום בשורה פותחת את החלון, ו**שם המזמין הוא כפתור אמיתי** — הידית של השורה למקלדת ולקורא מסך. לשורה עצמה אין `role="button"` (מ-24/11/2026), כי יושב בתוכה כפתור הפעולה, וכפתור בתוך כפתור אינו נחשף לטכנולוגיה מסייעת. **מ-24/11/2026 ומ-25/11/2026 (הכרעות רונן) — סרגל כלים קבוע בראש הכרטיס, עמודת תגיות, יישור העמודות ועמודת פעולה:**
  - **סרגל הכלים — רכיב אחד לשתי הלשוניות (`ChipsToolbar`, סבב רביעי):** בצד ההתחלה הפקדים של הלשונית (ב„צ׳יפים” — לשוניות הסטטוס; ב„הזמנות” — כפתורי הזמנות הבדיקה, רק כשיש כאלה: הסתר/הצג, מחק הכל), אחריהם **תיבת החיפוש** (44px, רדיוס 11, גבול 1.5, אייקון חיפוש; 340px ב„צ׳יפים”, 280px ב„הזמנות”; ב„הזמנות” placeholder „מס׳ הזמנה, דירה או שם” — מ-26/11/2026, עד אז „חפש לפי דירה או שם”; הנוסח המלא לא נכנס בתיבה, ויושב ב-`aria-label`: „חיפוש בהזמנות לפי מספר הזמנה, מספר דירה או שם”) ו**שלושת כפתורי הייצוא** (`ChipListExports`), שסוגרים את הסרגל בקצה הרחוק ובאותו סדר בשתי הלשוניות: **„הדפסה” · „ייצוא לאקסל” · „הורדה ל-PDF”** — כפתורי קו 44px באותו רדיוס, אייקון + טקסט (`Printer` / `FileSpreadsheet` / `FileText`), בגוון הניטרלי של המודול (לא כפתורי האייקון הצבעוניים של §5c — המודול הוא חריג מוצהר). **הסרגל מסתדר לפי רוחב הכרטיס — container query על הקופסה הדקה שלו — ולא לפי רוחב החלון (§9):** מתחת ל-720px הכול בערימה (פקדי הלשונית, תיבת חיפוש לרוחב הכרטיס, והכפתורים חולקים שורה — בטלפון שניים בשורה והשלישי מתחתם); 720–1139px — פקדי הלשונית בשורה משלהם, ומתחתם שורה אחת: תיבת החיפוש על מה שנשאר, והכפתורים; מ-1140px — שורה אחת, כשפקדי הלשונית לוקחים את הרוחב שנשאר ומתעטפים **בתוכו**, כך שתג שמופיע תוך כדי הקלדה („מציג תוצאות מכל הסטטוסים”) לא דוחף את תיבת החיפוש מתחת לסמן. שלושת הכפתורים פועלים על השורות שהלשונית מציגה כרגע — אחרי החיפוש והסינון — בלי בקשה לשרת, ועומדים לרשות כל מי שרואה את הלשונית. כשאין שורות להציג הם מעומעמים; בזמן הפקת קובץ הכפתור מציג ספינר.
  - **עמודת „תגיות”** — כל הסימונים של שורה, ורק שם: **„קבלה”** (מ-25/11/2026 — הזמנה שנרשמה בקבלה; כחול brand soft עם פעמון קבלה, כדי שייקרא כמקור ההזמנה ולא כסטטוס או כאזהרה; ראו (ז)), „בדיקה” (סגול), „טלפון לא אומת” (ענבר) ו„הודעה נכשלה” (אדום, עם ⚠ — מה שהיה אייקון בודד ליד השם; ה-`title` „שליחת הודעה נכשלה” נשאר). **מ-27/11/2026: „בוטל ב-PayPlus — נדרש ביטול וזיכוי”** — התג הראשון, אדום (`--chip-red-soft` / `--chip-red-border` / `--chip-red-ink`, אייקון `RotateCcw`): הזמנה ששולמה ש-PayPlus מראה מבוטלת או מזוכה. התג היחיד שהמילים שלו נשברות לשורה בתוך העמודה (הוא משפט; גובה מינימלי 24px), ובחלון ההזמנה אותו משפט בשורת `ci-reason ci-stop` מעל הכפתורים, לכל מי שפותח את ההזמנה. **מ-27/11/2026: „נסגרה ידנית”** — ענבר (`--chip-amber-soft` / `--chip-amber-border` / `--chip-amber-ink`, אייקון `Hand`), אחרי תג PayPlus: סופר אדמין סגר ידנית „ביטול וזיכוי” שנתקע. הסימון קבוע; בחלון ההזמנה שורת `ci-reason` ענבר (בלי `ci-stop`) עם השלב, מי, מתי והסיבה, ובשורת הזמנת קבלה בחלון ההנפקה „ההזמנה בוטלה · נסגרה ידנית”. תגים של 24px; כשאין רוחב לשניים הם יורדים שורה בתוך העמודה. שורה בלי תג — תא ריק, והשם שלה מתחיל באותו קו של שורה עם תג. מקור אחד (`chipOrderRowTags`) לטבלה, לכרטיס הטלפון ולשלושת הייצואים.
  - **כל ערך יושב מתחת לכותרת שלו (חוק לטבלה הזו):** שורת הכותרת וכל שורת גוף הן גריד נפרד, ולכן הן מסכימות על העמודות רק כשאף מסילה לא נקבעת לפי מה שהיא מחזיקה. כל מסילה היא רוחב קבוע (מס׳ הזמנה 64px · דירה 72px · כמות 56px · תאריך הזמנה 92px · פעולה 150px) או חלק יחסי עם רצפה משלו — `minmax(146px,1.5fr)` למזמין, `minmax(130px,1fr)` לתגיות, `minmax(88px,0.8fr)` לתשלום, `minmax(96px,0.8fr)` לחשבונית, `minmax(126px,1.2fr)` לסטטוס; לעולם לא `fr` חשוף, שהרצפה שלו היא התוכן (שם ארוך או כפתור רחב היו מזיזים את העמודות של אותה שורה בלבד). ולכל עמודה **יישור אחד**, שנכתב פעם אחת (`COL`) ונלבש על תא הכותרת ועל תאי הגוף: עמודות טקסט (מזמין, תגיות, תשלום, חשבונית, סטטוס, פעולה) מקצה ההתחלה; ארבע עמודות המספרים (מס׳ הזמנה, דירה, כמות, תאריך הזמנה) ממורכזות. מספר במונו (`.chip-num`, שהוא `direction: ltr`) יושב כ-inline **בתוך** התא: תא שהוא עצמו `.chip-num` מיישר את הטקסט שמאלה ויוצא מתחת לכותרת — זה מה שהזיז את „דירה” ואת „תאריך הזמנה” עד 25/11/2026. מספר דירה ארוך מהעמודה נשבר לשורה שנייה ולא גולש לעמודה השכנה. **הרצפות, עם הרווחים והריפוד של השורה בגודלם האמיתי, חייבות להיכנס ברוחב המינימלי של הטבלה** — אחרת העמודה האחרונה יוצאת מחוץ לשורה. גופן השורש הוא 17px, ולכן `gap-3` הוא 12.75px ו-`px-6` הוא 25.5px (לא 12 ו-24): עם עמודת הפעולה 1020 + 9×12.75 + 2×25.5 = 1185.75px, בתוך ה-1186px; בלעדיה 870 + 8×12.75 + 51 = 1023px, בתוך ה-1024px (מ-26/11/2026; עד אז 899.5 / 736.75 בתוך 900 / 760). שלוש המסילות של 26/11 נמדדו: „מס׳ הזמנה” ב-12px מודגש הוא 50px ומספר של חמש ספרות 35px; המילה הארוכה של „תשלום”, „בדיקה, ללא חיוב”, היא 81px; „ממתינה לחיבור מורנינג” נשבר לשתי שורות. ה-e2e מודד שאף שורה אינה רחבה מהטבלה.
  - **כרטיס הטלפון** — אותן עובדות, אחת מתחת לשנייה: השם; תפקיד + טלפון; התגיות (רק כשיש); „הזמנה N · דירה N · K צ׳יפים · תאריך” (מספר ההזמנה מ-26/11/2026; השורה נשברת בכל מקום — `overflow-wrap:anywhere`); שורת „תשלום: … · חשבונית: …” (12.5/600 `--chip-ink-muted`, כל ערך באותו מראה של העמודה שלו; מ-26/11/2026); גלולת השלב; והפעולה.
  - **החיפוש** מסנן שורות לפי מספר הזמנה (מ-26/11/2026: מילה של ספרות מוצאת הזמנה שהמספר שלה **מתחיל** בה — „10” מוצא 1042 ולא 2104, הכלל של מסך השומר; לדירה נשאר הכלל שלה), לפי מספר דירה ולפי שם — שם המזמין ושמות האנשים של השורה (שורות המחזיקים של אותה דירה בהזמנה, כולל מי שהצוות הוסיף בחלון). כמו בלשונית „צ׳יפים”: המילים נבדקות כולן, כל אחת בכל אחד מהשדות. שורה שנמצאה דרך שם של אדם שאינו המזמין מציגה מתחת לטלפון „בעל צ׳יפ בהזמנה: …” (12px, `--chip-brand-ink`). חיפוש בלי תוצאות = מצב ריק משלו (אייקון חיפוש, „אין הזמנות עבור „…””, ומתחת — מ-26/11/2026 — „החיפוש מכסה מספר הזמנה (מתחילתו), מספר דירה, שם המזמין ושמות בעלי הצ׳יפ שבהזמנה.”), נבדל מ„אין הזמנות פתוחות” (שמתחתיו מ-26/11/2026: „… הזמנה שנרשמה בקבלה, והזמנה שזוכתה, נשארות ברשימה.”).
  - **שלושת הייצואים — תיאור עמודות אחד לכל רשימה (`ListExport`, `src/lib/export/list-export.ts`)**, שממנו נכתבים האקסל, תצוגת ההדפסה וה-PDF — עמודה שנוספת לאחד לא יכולה להישכח באחר. **„הזמנות”** (`CHIP_ORDERS_EXPORT`; הכותרת „הזמנות צ׳יפים” — לא „… פתוחות” — מ-25/11/2026, כי הרשימה כוללת גם את הזמנות הקבלה שנאספו): שורה לכל שורה שעל המסך (דירה אחת של הזמנה), אחרי החיפוש ומתג הזמנות הבדיקה, ב-14 עמודות (מ-26/11/2026; עד אז 12): מס׳ הזמנה · תאריך הזמנה · שם המזמין · טלפון · תגיות · דירה · בעלי הצ׳יפ · כמות · סה״כ (₪) · **תשלום · חשבונית** · סטטוס · יעד להכנה · הזמנת בדיקה. „תשלום” — המילה של העמודה; „חשבונית” — מספר המסמך שהופק (אחרת תא ריק). הסכום הוא של שורת הדירה, כך שעמודה בקובץ ניתנת לסיכום. **„צ׳יפים”** (`CHIPS_EXPORT`, מ-25/11/2026): השורות שהטבלה מציגה — אחרי לשונית הסטטוס, החיפוש וסינון המחזיק — בעמודות שהטבלה מציגה, עובדה אחת לעמודה: מחזיק · דירה · תפקיד · מספר צ׳יפ · סוג · סטטוס · הונפק · מנפיק (בטבלה שלוש הראשונות יושבות בתא אחד). שם המחזיק הוא השם שהטבלה מציגה (`resolveChipHolder`: שם המרשם החי, לא שם ההנפקה).
    - **אקסל:** ExcelJS, גיליון מימין לשמאל, מספרים כמספרים, וטקסט שמתחיל כמו נוסחה נפתח כטקסט (`sanitizeCell`) — כמו ייצוא החייבים וייצוא הפורטל; תא ריק כשאין מה להציג. `chip-orders_YYYY-MM-DD.xlsx` / `chips_YYYY-MM-DD.xlsx`.
    - **הדפסה:** טבלה להדפסה בלבד ב-portal על ה-`body` (`#chips-print-root`, `PrintableChipList` — אחד לשתי הלשוניות), מוסתרת על המסך; ב-`@media print` כל שאר הילדים של ה-`body` מוסתרים (התפריט, הסרגל, הכפתורים) — אותו מנגנון של טבלת החייבים (`print.css`, המחלקות המשותפות `.app-print-*`), A4 לרוחב, כותרת („הזמנות צ׳יפים” / „צ׳יפים”), מספר השורות, הסינון הפעיל במילים ותאריך ושעת ההפקה. הטבלה מוסרת כשהדפדפן מודיע שההדפסה הסתיימה (`afterprint`), לא כש-`print()` חוזר — בטלפון `print()` אינו ממתין לחלון ההדפסה. **חוזה ב-`print.css` — כלל ההסתרה `body > *:not(#debtors-print-root)` לא משתנה לעולם:** עמוד ההדפסה של כרטיס החייב (`/debtors/[id]/print`, שהוא גם מה ש-`GET /api/debtors/[id]/pdf` מרנדר) מציג את השורש שלו רק משום שהסלקטור שלו (`body > div#debtor-detail-print`, ספציפיות 1,0,2) גובר על כלל ההסתרה (1,0,1). `:not(#id)` נוסף בכלל היה מעלה אותו ל-2,0,1 ומדפיס את כרטיס החייב ריק (נמדד 24/11/2026). שורש הדפסה חדש נחשף באותה דרך — בסלקטור משלו שגובר על הכלל (`body > div#chips-print-root`).
    - **PDF (`src/lib/export/list-pdf.ts`):** נבנה בדפדפן, באותו מחסנית של קובצי ה-PDF האחרים בפרויקט ובלי ספרייה חדשה — jsPDF + Heebo מוטמע, רגיל ומודגש (`pdf-heebo.ts`, `pdf-heebo-bold.ts`) + ה-bidi של מסמכי הרכש (`purchasing/bidi.ts`). A4 לרוחב, מימין לשמאל (העמודה הראשונה היא הימנית): כותרת הרשימה, „תאריך הפקה” עם תאריך ושעה, שורת „סה״כ N שורות · הסינון”; שורת כותרת בכל עמוד; שורות שלא נחצות בין עמודים; רוחב עמודות לפי התוכן (תאריך או טלפון לא נשברים, טקסט ארוך נשבר על מילים שלמות); ו**„עמוד X מתוך Y”** בתחתית כל עמוד. **הטבלה מצוירת ביד ולא ב-`jspdf-autotable`** (שמשמש את ה-PDF של טבלת החייבים, §5c): jsPDF מצייר משמאל לימין, ולכן כל שורה מסודרת ויזואלית ב-`toVisual()` — מספר, טלפון, תאריך ומילה באנגלית נשארים בסדר הקריאה שלהם — ונמסרת ל-`doc.text` עם `isInputVisual` + `isOutputVisual`, כדי ש-jsPDF לא יסדר אותה שוב. autotable קורא ל-`doc.text` בעצמו בלי שני הדגלים; במדידה של 25/11/2026 (קריאת הגליפים המצוירים חזרה מהקובץ) מילה עברית ומספר באותו תא החליפו מקומות. עמודה שאינה טקסט חופשי (מספר, טלפון, תאריך, מספר צ׳יפ) מצוירת כשורה משמאל לימין, כדי שסימן בתחילתה לא יקפוץ לצד השני של הספרות, ותאריך לא נפרד מהשעה שלו לשורה שנייה; ערך בעמודה כזו שיש בו עברית (דירה ששמה „מחסן 12”) הוא שורה עברית, ומצויר מימין לשמאל — בהדפסה עושה את זה `<bdi>` בתוך התא. תו שאין לו גליף בגופנים המוטמעים (כתב אחר, אימוג׳י) נכתב „?” ולא נעלם (`pdfText`) — jsPDF היה משמיט אותו בלי להודיע. `chip-orders_YYYY-MM-DD.pdf` / `chips_YYYY-MM-DD.pdf`.
  - **נכנסת בכרטיס מ-1280px (החלטת רונן 3.5, 27/11/2026):**
    - **כשהכרטיס צר מהטבלה המלאה** (container query `@max-[1185px]`, ובלי עמודת פעולה `@max-[1023px]`), השורה נפרסת לשתי שורות של ה-grid במקום לגלול לצד: „תאריך הזמנה” יורד מתחת ל„מס׳ הזמנה”, ו„תגיות” יורד מתחת ל„מזמין”.
    - **בלי כפילות:** אלה אותם תאים ואותם תאי כותרת, במיקום מפורש (`col-start` / `row-start`). שום דבר לא מצויר פעמיים, וכל ערך נשאר מתחת לכותרת שלו, שזזה איתו. עמודת הפעולה ותא הכותרת שלה תופסים את שתי השורות (`row-span-2`). המרווח בין השורות הוא `gap-y-1`.
    - **המסילות במצב הזה:** מס׳ הזמנה 64 · מזמין `minmax(130px,1.5fr)` · דירה 64 · כמות 56 · תשלום `minmax(84px,.8fr)` · חשבונית `minmax(96px,.8fr)` · סטטוס `minmax(112px,1.2fr)` · פעולה 150. הסכום: 756 + 7×12.75 + 51 = 896.25px (מינימום 897px), ובלי פעולה 734px.
    - **מתחת לרוחב הזה** הטבלה גוללת בתוך הכרטיס כמו קודם (1024px עם תפריט פתוח). הקו והצל של עמודת הפעולה מופיעים רק אז (`@max-[896px]`).
    - **נאכף ב-e2e:** ב-1280, ב-1440 וב-1920 הטבלה לא רחבה מהכרטיס.
  - **אייקון הערות (27/11/2026):** בתא „מזמין”, אחרי השם, ובכרטיס הטלפון בפינה. `StickyNote` ב-18px `text-amber-600` עם hit-area של 44px.
    - מוצג רק כשיש להזמנה הערה. לחיצה עליו לא פותחת את החלון.
    - ריחוף או הקשה פותחים `Popover` (‏320px, `openOnHover`) עם קופסת `ChipNoteBlock` לכל הערה, בסדר קבוע: „הערת המזמין”, „הערה לשומר”, „הערת מסירה” (עם שם הכותב והשעה).
    - אין עמודה רחבה להערות.
  - ~~**הזמנה מהאתר שנמסרה נשארת בטבלה** (27/11/2026), אחרי ההזמנות הפתוחות, עם התווית „נאסף”.~~ **מ-27/11/2026 בערב (הכרעת רונן): הזמנה מהאתר שנמסרה יוצאת מהטבלה**, כמו מ-13/11/2026. היא חוזרת רק כשהחיפוש הוא מספר ההזמנה השלם (השורות מגיעות מהשרת ומצטרפות לרשימה), או כשמשהו בה עוד לא סגור (ביטול שהגיע מ-PayPlus, „ביטול וזיכוי” שנתקע, מסמך מורנינג שלא הופק). בשני המקרים עם התג **„נמסרה”** בעמודת „תגיות”: ירוק (`--chip-green-soft` / `--chip-green-border` / `--chip-green-ink`), אייקון `PackageCheck`, 24px כמו שאר התגים, אחרי „בוטל ב-PayPlus” ו„נסגרה ידנית” ולפני „קבלה”. הזמנת קבלה לא מקבלת את התג — היא נמסרת ברגע שנרשמה, ו„קבלה” אומר את זה.
  - **עמודת „פעולה”** (רק עם `chips_orders_manage:edit`; בלעדיה — תשע העמודות שלפניה) — **הצעד הבא של ההזמנה**, בלי לפתוח את החלון. **כל עוד חסרים צ׳יפים — אין כפתור בכלל (סבב רביעי, הכרעת רונן):** תווית ניטרלית שאינה לחיצה, **„בהמתנה”** (גלולה אפורה 24px עם שעון חול — גבול `--chip-border-strong`, רקע `--chip-hover`, טקסט `--chip-ink-muted`), ומתחתיה שורת מה שחסר (11.5px, `--chip-ink-muted`: „חסר צ׳יפ אחד” / „חסרים N צ׳יפים”, ובהזמנה של כמה דירות „… בהזמנה”). כפתור „מוכן לאיסוף” מעומעם נקרא כאילו ההזמנה מוכנה. התווית לא עוצרת את הלחיצה: לחיצה עליה, כמו על כל מקום בשורה, פותחת את חלון ההנפקה — שם מנפיקים את מה שחסר. **רק כשכל הצ׳יפים של ההזמנה כולה הונפקו ונשמרו** (שורה היא דירה אחת, והסטטוס שייך להזמנה — גם דירה שהחיפוש הסתיר נספרת) מופיע הכפתור **„מוכן לאיסוף”** (brand, 36px ו-hit-area של 44px). הזמנה מוכנה → **„נאסף”** (ירוק `--chip-green`). **הזמנה שכבר נאספה** — הזמנת קבלה, ששולמה ונמסרה במקום (25/11/2026) — **אין בה מה ללחוץ:** תווית „נאסף” אפורה (אותה גלולה של „בהמתנה”, עם ✓✓), לא כפתור; השורה שמתחתיה פותחת את החלון. כל אחד נפתח ב-`AlertDialog` אישור (§12): ב„מוכן לאיסוף” — שתישלח הודעה למזמין (בשמו) במייל ובוואטסאפ; ב„נאסף” — שההזמנה יוצאת מהרשימה ושלא נשלחת הודעה; ובהזמנה של כמה דירות — שהסימון חל על כולן. אותן נקודות קצה, אותה הרשאה, אותן הודעות ואותן רשומות audit של כפתורי החלון. „דחה” ו„מחק הזמנת בדיקה” נשארו בחלון בלבד. אחרי הפעולה השורות מתעדכנות במקומן (בלי שלד טעינה — השלד מוצג בטעינה הראשונה בלבד). **בכרטיס הטלפון** אותו כפתור ברוחב הכרטיס, 44px — או התווית „בהמתנה” עם השורה שמתחתיה. **העמודה נשארת גלויה:** כשהכרטיס צר מהטבלה (מינימום 1186px עם העמודה — מ-26/11/2026 זה רוב החלונות כשפאנל התפריט פתוח; עד אז 900px, חלון של 1024–1280px) הטבלה נגללת לרוחב בתוך הכרטיס, והעמודה `sticky` לקצה הרחוק של הכרטיס — עם קו דק וצל רך בצד ההתחלה שלה רק במצב הזה (container query, `@max-[1185px]`; עד 26/11/2026 `@max-[899px]`). **רווח תחתון של הכרטיס (`mb-16`, רק כשיש עמודת פעולה):** הכרטיס הוא הדבר האחרון בעמוד, והכפתורים יושבים בפינה של כפתור העוזר הצף (`AgentFab`, `fixed bottom-6 left-6`) — בגלילה עד הסוף השורה האחרונה עולה מעליו, כמו הרווח שמשאירה בקרת העמודים במסכים אחרים.
  - **עמודת „תשלום” (26/11/2026)** — מילה אחת, איך שולמה ההזמנה (`chipOrderRowPayment`, `CHIP_ORDER_PAYMENT_LABEL`): „אשראי” / „אשראי · בדיקה” (sandbox) / „מזומן” / „העברה” / „מזומן או העברה” (הזמנת קבלה מלפני הפיצול) / „בדיקה, ללא חיוב” — 13px, 600, `--chip-ink-muted`; **„זוכה” / „זוכה חלקית” — 700, `--chip-red-ink`**. אין מה לומר (הזמנה של Grow) — „—” ב-`--chip-ink-soft`. טקסט ולא תג: זו עובדה על ההזמנה, לא סימון.
  - **עמודת „חשבונית” (26/11/2026)** — המסמך הראשון של ההזמנה (`chipOrderRowDocument`): **הופק** — המספר כקישור ללשונית חדשה (`.chip-num` 13px, 700, `--chip-brand-ink`, אייקון `ExternalLink` 14px, קו תחתון ב-hover, טבעת focus brand; hit-area של 44px ב-`::after`; הלחיצה **לא** פותחת את השורה — `stopPropagation`), ומספר בלי קישור — `.chip-num` 700 `--chip-ink`; **בתור** — „בהפקה” (מורנינג מחובר) או „ממתינה לחיבור מורנינג” (אין מפתח), 12.5px, 600, `--chip-ink-muted`, `leading-[1.35]` (נשבר לשתי שורות); **נכשל** — „לא הופקה”, 700, `--chip-red-ink`; הזמנת בדיקה / אין מסמך — „—”. קישור נבנה רק מכתובת `https` (`safeDocumentUrl`).
  - **הזמנה מהאתר שזוכתה (26/11/2026)** נשארת בטבלה אחרי ההזמנות הפתוחות, לקריאה: „זוכה” בעמודת התשלום, ובעמודת הפעולה כלום.
- **גלולת שלב** (`ChipOrderStagePill`, 24px, radius 7, גבול 1): ממתין לשיוך = ענבר · שויכו X מתוך Y = brand · שויך = ירוק soft · מוכן לאיסוף = **ירוק מלא** (רקע `--chip-green`, טקסט לבן — נבדל מ„שויך”) · **נאסף = אפור** (`--chip-hover` / `--chip-ink-muted`; מ-25/11/2026 — רק הזמנת קבלה מופיעה בלשונית במצב הזה, ומ-26/11/2026 גם הזמנה מהאתר שזוכתה אחרי שנאספה). „באיחור” = גלולה אדומה מלאה עם שעון, ליד השלב. `ChipOrderStatusPill` (סטטוס ההזמנה עצמה) נשאר לעמוד המעקב בלבד.
- **חלון ההזמנה הנפרד (`ChipOrderSheet`) הוסר (13/11/2026).** שורה בלשונית פותחת את **חלון ההנפקה עצמו** (`IssueChipSheet`) על הדירה, בלי שום שינוי בשלד שלו: הדירה נעולה, ובלוק המזמין (התאמה לפי טלפון, או בלוק חדש ממולא מההזמנה) מקבל מתחת לשם ולטלפון:
  - **„עדכן בכרטיס הדייר”** — כפתור outline brand ‏44px עם אייקון, ממש מתחת להערה הענבר של הבלוק. לחיצה → `AlertDialog` אישור (§12) שמציג את השם והטלפון שייכתבו ואת התא (בעלים/שוכר/מפעיל), ובבעלים — אזהרה ענבר על פתיחת הפורטל. בלי `contacts:edit` הכפתור כבוי עם שורת הסבר. מחליף את טבלת ההשוואה ותיבות הסימון של שלב האישור שהוסר.
  - **„פרטי הזמנה”** (`ChipOrderSectionCard`, אחד לכל הזמנה פתוחה של אותו אדם) — כרטיס פנימי radius 13, גבול 1.5 `--chip-brand-border`, רקע `--chip-panel-alt`, p-4: כותרת (אייקון brand + „פרטי הזמנה” + מספר מונו + תגי „בדיקה”/„טלפון לא אומת”) → שורות תווית/ערך (תווית 120px, 12.5/700 soft; ערך 14/600) → „שויכו X מתוך Y” (+ „N ממתינים לשמירה” בענבר) → אזהרת עודף ענבר (`role=alert`) → כפתורים 44px: „מוכן לאיסוף” brand, „נאסף” ירוק, „דחה” ו„מחק הזמנת בדיקה” outline אדום. דחייה ומחיקה — `AlertDialog` (אישור + שדה טקסט אחד בדחייה). קישור „צפייה בחוזה” ≥44px.
  - לבלוק המזמין אין X (הוא מחזיק את סעיפי ההזמנה). Escape בזמן שחלון אישור של הסעיף פתוח סוגר רק אותו.
- **העמוד הציבורי `/chip-order`** ועמוד המעקב — `.chips-skin` מחוץ ל-AppShell: פס גרדיאנט המודול (padding-top כולל safe-area), כרטיסים שעולים 40px על הפס, רוחב תוכן 720px, gutter של 16px בטלפון. שדות `INPUT_CLS` בגופן **16px בטלפון** (בלי zoom ב-iOS) ו-14.5px מ-sm. „אני” = segmented בשלושה תאים (בעלים · שוכר · מפעיל). כמות = − n + בכפתורים של 44px. שורת סה״כ בפס `--chip-ink` כהה. ~~קלט הקוד: שדה יחיד עם `autocomplete="one-time-code"`, מונו 26px. התשלום: iframe של Grow בתוך כרטיס, גובה 680px.~~ (הוסרו 26/11/2026 — אין שלב קוד ואין Grow; התשלום — (ה), וה-CSS שלהם — `.cr-otp`, `.cr-skip`, `.cr-payframe`, `.cr-note` — נמחק.) השלבים בעמוד המעקב = 3 עיגולים — שולם · מוכן לאיסוף · נאסף (ירוק כשהושלם; מ-13/11/2026, בלי „אושר”). **מ-26/11/2026, כשמורנינג הפיק את המסמך:** שורת קישור בעמוד המעקב — אייקון `FileText` 20px ב-`--chip-brand` + „החשבונית / הקבלה של ההזמנה” (14.5/600, `--chip-brand`, קו תחתון, לשונית חדשה; רק כתובת `https`). מצב סגור = כרטיס יחיד עם שעון „ההזמנות ייפתחו בקרוב”.

**(ה) עמוד ההזמנה הציבורי `/chip-order` — עיצוב 20/11/2026, חריג מוצהר (הרפרנס גובר על DESIGN.md בהיקף המסך הזה בלבד):**

- **מקור-האמת:** `ref/chip-order/chip-purchase-page-v2.html` (+ `.png`). הקבצים: `src/components/chip-order/{ChipOrderShell,ChipOrderForm,ApartmentCombo,ChipOrderConfirmation}.tsx`, `src/app/styles/chip-order-page.css` (כל המחלקות `cr-*` וכל הטוקנים `--cr-*` תחת `.cr-skin`, בתוך `@layer components`; אסור לייבא אותם למסך אחר). עמוד המעקב ומסך „ההזמנות ייפתחו בקרוב” עוברים דרך אותו `ChipOrderShell` (hero חדש), והתוכן שלהם נשאר על טוקני `--chip-*`.
- **פלטה וטיפוגרפיה:** רקע `#F4F5FA`, brand `#3D5AFE` (hover `#2C44E0`, soft `#ECEFFF`, ink `#243BB5`), שדה ~~`#EEF2FE` בלי גבול~~ **מ-28/11/2026: לבן עם גבול 1px `#CFD5E3` (`--cr-line`), placeholder ב-`#8A92A6`; שדה כבוי באמת — מילוי `#F4F5FA`, גבול `#E8EAF2`, טקסט `#8A92A6` (ראו „אזור התשלום” למטה)** (focus: לבן + גבול brand + טבעת soft 3px), ink `#1A2233`/`#5B6479`/`#8A92A6`/`#B4BACB`, סה״כ `#2149BA`. Heebo לטקסט, **Inter למספרים** (`.cr-num`: tabular, `direction:ltr; unicode-bidi:isolate`) — לא IBM Plex Mono של `.chips-skin`. סכומים בפורמט הרפרנס „240₪” (`formatIlsAfter`).
- **מבנה:** hero בצבע brand (‏86px תחתון) שהכרטיסים עולים עליו ‏62px, רוחב 760px; כרטיסי פתיח, „ההזמנה”, „פרטי התקשרות”, „אישור ותשלום”, כרטיס האישורים והכפתור; מסך אישור עם „פרטי הבניין וההנהלה” וקונפטי. **מ-26/11/2026 — טופס אחד (הכרעת רונן):** כל הכרטיסים על המסך מההתחלה, אין שלב קוד ואין שלב „המשך לתשלום”; מתחת לכרטיס הכפתור, רק בהזמנה אמיתית כשמורנינג מחובר — `.cr-foot` „הקבלה תישלח למייל לאחר התשלום” (וגם מתחת למסך האישור).
- **Mobile first:** עמודה אחת עד 620px, הגרידים של הרפרנס מ-621px (נקודת השבירה שלו). gutter ‏16px בטלפון (20px בדסקטופ). שדות בגודל 16px בטלפון (אין zoom ב-iOS), 14px מ-621px.
- **סטיות מכוונות מהרפרנס (שלי, 20/11/2026):** (1) חץ ה-combobox של הדירה בצד הסיום (שמאל) — ברפרנס הוא יושב בצד ההתחלה ועולה על הטקסט; (2) שדה ת״ז בעל הכרטיס ברוחב העמודה (ברפרנס `width:254px` קבוע, שובר טלפון); (3) מצב שגיאה לפי DESIGN.md (`#F87171` / `#FEF2F2` + הודעה אדומה מתחת לשדה) — לרפרנס אין; (4) „טלפון נייד” בשורת אדם מסומן `*` (חובה — כל צ׳יפ נקשר לשם ולטלפון); (5) כפתורי הכמות (36×34) ומחיקת השורה (32) מקבלים hit-area של 44px בלי לשנות את הוויזואל; (6) „תנאי ההזמנה” מההגדרות מוצגים כ-`details` מעל תיבות האישור כשהם מוגדרים; (7) פס „מצב בדיקה, אין חיוב” ופס סביבת ה-sandbox של Grow נשארו (ענבר). **(26/11/2026: פס ה-Grow ירד עם Grow; בקישור הבדיקה עם ה-sandbox של PayPlus הפס הוא „מצב בדיקה — תשלום בכרטיס בדיקה, אין חיוב אמיתי”, ובלעדיו — „מצב בדיקה, אין חיוב”.)**
- **תיקוני 21/11/2026 (החלטת רונן, גוברים על הרפרנס):** (8) מחיר אחיד לכל צ׳יפ — טבלת הפירוט היא שורה אחת (פריט · כמות · מחיר ליחידה · סה״כ), בלי תת-הטקסט „2 הכרטיסים הראשונים לכל דירה” ובלי שורת „כרטיס בקרת כניסה — נוסף”; (9) אין מקסימום לדירה ואין מקסימום להזמנה, וכפתור ה-+ לעולם לא מושבת בגלל מגבלה (נשארה רק תקרת האחסון של 50 צ׳יפים לדירה בהזמנה אחת — CHECK ב-DB — שמוצגת רק כהודעת שגיאה בשליחה); (10) בפרטי הבניין במסך האישור טלפון מחלקת הגבייה הוא `04-8500184` (ברפרנס `04-83411881` — שגוי). **צהריים 21/11 (רונן):** (11) במקום (9) — עד 10 כרטיסים לדירה בהזמנה אחת (על כל שורות הדירה); ה-+ לא מושבת, ולחיצה או שליחה מעבר ל-10 מציגות את ההודעה `.cr-err` מתחת לכמות ו-`.cr-qty` במצב `.cr-bad`; (12) שדה „הערות” (textarea, רשות, עד 500) מתחת לשורת הכתובת ב„פרטי התקשרות”, באותו עיצוב של שדות הכרטיס (`.cr-fld textarea`); (13) כותרת מסך האישור „תודה על הזמנתך!” ושתי פסקאות `.cr-msg` במקום הטקסט של הרפרנס.
- **„פרטי ההתקשרות זהים לפרטי השורה הראשונה” (26/11/2026, הכרעת רונן — לא ברפרנס):** בראש הכרטיס „פרטי התקשרות”, תיבת סימון בעיצוב של תיבות האישור (`.cr-agree`: 20px, `accent-color` brand, שורה של לפחות 44px), **מסומנת כברירת מחדל**. מסומנת — במקום שני השדות (טלפון נייד, מייל) שורה לקריאה בלבד `.cr-sameline` (13.5px/500 `--cr-muted`; הערכים ב-`<bdi class="cr-num">` 600 `--cr-ink`, „—” כשריק): „העדכונים והקבלה יישלחו אל: <טלפון> · <מייל>” — הערכים של השורה הראשונה, כפי שהוקלדו, ומתעדכנים עם כל שינוי בה. באותו זמן המייל של השורה הראשונה חובה: בתווית שלו `*` ואחריו `.cr-lblnote` („חובה — לשם תישלח הקבלה”, משקל 500, `--cr-soft`), ושגיאות פרטי ההתקשרות (מייל חסר, טלפון שאינו נייד ישראלי) מוצגות על שדות השורה הראשונה במצב השגיאה הרגיל. לא מסומנת — שני השדות חוזרים בדיוק כמו קודם, ממולאים בערכי השורה הראשונה. הכתובת וההערות לא השתנו. נבדק ב-`e2e/chip-orders.spec.ts` („the contact box: …”).
- **חסימת כרטיס האשראי:** שדות הכרטיס הם UI בלבד — בלי `name`, לא נקראים, לא נשלחים, לא נשמרים, `autocomplete="off"`. יוחלפו בשדות המתארחים של הסולק כשייבחר. **(הוחלף ב-25/11/2026 — השדות של PayPlus, למטה.)**
- **שדות הכרטיס של PayPlus (Hosted Fields, 25/11/2026)** — כש-PayPlus מוגדר (25/11/2026: רק בקישור מצב הבדיקה, סביבת בדיקות; מ-26/11/2026 גם בהזמנה אמיתית, כשהחיוב האמיתי חמוש) הסעיף „אישור ותשלום” מחזיק את השדות האמיתיים, באותה רשת ובאותו סדר של הרפרנס: מספר כרטיס + ת״ז בעל הכרטיס, ומתחתם שם בעל הכרטיס + תוקף + CVV. הרכיב: `src/components/chip-order/PayPlusCardFields.tsx`. כללי העיצוב:
  - **התיבה שלנו, הטקסט שלהם.** מספר הכרטיס, התוקף וה-CVV הם מסגרות של PayPlus. כל אחת יושבת בתוך `.cr-hf` — תיבה שלנו שמציירת את השדה **בדיוק כמו `.cr-fld input`**: גובה 44px, רדיוס 10px, מילוי `--cr-field`, גבול שקוף, ובפוקוס לבן + גבול brand + טבעת soft 3px. המסגרת עצמה שקופה ובלי גבול, והטקסט שבתוכה מעוצב דרך ה-SDK (`SetHostedFieldsStyles`): משקל 600, `#1A2233`, placeholder `#B4BACB` במשקל 500, ספרות משמאל לימין, **16px בטלפון ו-14px מ-621px** (שאילתת media בתוך מסגרת רואה את רוחב המסגרת, ולכן הגודל נקבע מרוחב העמוד ברגע הפתיחה).
  - **הטקסט שבתוך המסגרת, כפי שנקבע מול המסגרת האמיתית (25/11/2026):** Inter 600 עם ספרות טבלאיות, כמו `.cr-fld input.cr-num`; ריפוד 14px; ה-CSS נבנה ב-`hostedFieldsCss` (`src/lib/chipOrders/card.ts`) — **בלי מירכאות בכלל** (המסגרת הופכת אותן ל-`&#34;` וההצהרה נפסלת), עם הבורר `html body main #hosted-fld` (הכלל של המסגרת עצמה, `html main #hosted-fld`, גובר על בורר חלש יותר), והפונט דרך `@font-face` שמצביע על `/api/public/chip-order/card-font` (מקור `https` ציבורי בלבד; בלי הפונט הספרות מוצגות במשפחת הגיבוי, באותו גודל ומשקל). **תיבת מספר הכרטיס** היא משמאל לימין עם `padding-inline-start: 28px`: יחד עם 14px של הטקסט, המספר מתחיל 42px מהקצה השמאלי — כמו ב-input שברפרנס — והאייקון נשאר בצד ימין.
  - **טבעת הפוקוס מסומנת ב-JS** (`.cr-hf-focus`): `:focus-within` לא רואה פוקוס בתוך מסגרת ממקור אחר, ומעבר ממסגרת למסגרת לא שולח אירוע לעמוד.
  - **שגיאה:** ה-SDK מסמן מסגרת שנדחתה במחלקה `__payplus_hosted_fields_err_fld`; התיבה מקבלת את מצב השגיאה של DESIGN.md (`#F87171` / `#FEF2F2`). לשדות שלנו (שם, ת״ז) — אותו מצב + הודעה אדומה מתחת לשדה. הודעת הכישלון של החיוב עצמו — `.cr-alert` מעל הכפתור, תמיד בעברית שלנו ולא הטקסט של הסולק.
  - **החוזה בשורת שוכר (27/11/2026, ערב — 2.2):** הקובץ נשאר בדפדפן עד השמירה שממשיכה לתשלום. בתוך `.cr-upl` שם הקובץ, ואחריו **„החלפה”** (`.cr-uplrep`: 700, `--cr-brand`, קו תחתון, לא מתכווץ) — כל הפקד בוחר קובץ אחר. בדיקת הסוג והגודל מוצגת **ברגע הבחירה** (`.cr-err` מתחת לפקד), לא רק אחרי לחיצה; חוזה חסר עדיין מחכה ללחיצה, כמו כל שדה. **בזמן שהקבצים נשלחים** — מעל כפתור התשלום, בכרטיס האישור, `.cr-upnote` (אותו פס כחול-בהיר של `.cr-ppinfo`: גבול `#cfd7ff`, רקע `--cr-brand-soft`, 13.5/700 `--cr-brand-ink`, radius 12, ‏`10px 14px`): „שולחים את ההזמנה עם החוזה — N%” (או „… עם K קבצים”), ומתחתיו `<progress>` (`.cr-upbar`: 6px, מעוגל, מסילה `#dfe5ff`, מילוי `--cr-brand`). נעלם כשהשליחה נגמרת; אם היא נכשלה, כל מה שהוקלד והקבצים נשארים.
  - **לפני שההזמנה נשמרה** התיבות מציגות את טקסט ה-placeholder של הרפרנס ב-`opacity .65`, והשדות שלנו כבויים — הסעיף נראה כמו ברפרנס, אבל אי אפשר להקליד בו (חלון תשלום דורש הזמנה קיימת). מתחת: שורת הסבר אפורה (`.cr-pphint`). אחרי השמירה: פס כחול-בהיר „הזמנה N נשמרה וממתינה לתשלום” (`.cr-ppinfo`). **(מ-26/11/2026 ההזמנה נשמרת לבד כשהפרטים שלמים: `.cr-pphint` — „שדות הכרטיס ייפתחו מיד כשכל הפרטים שלמעלה יושלמו”; `.cr-ppinfo` — „שומרים…” בזמן שמירה, ואחריה „הזמנה N נשמרה וממתינה לתשלום — סה"כ N₪”; שמירה אוטומטית שנכשלה — `.cr-alert.cr-alert-top` בראש הסעיף; שדות שנפתחו מחדש בסכום אחר — `.cr-pphint` „הסכום עודכן ל-N₪ — יש להזין שוב את פרטי הכרטיס”.)**
  - **הכפתור הראשי** משנה טקסט לפי השלב: „המשך לתשלום — ₪N” → „אימות והמשך לתשלום” → „תשלום מאובטח — ₪N”; בזמן פתיחה / חיוב / אימות — מושבת עם ספינר; חלון שפג או נגמרו הניסיונות — „פתיחת חלון תשלום חדש”. **(מ-26/11/2026 — כפתור אחד: „תשלום מאובטח — N₪” מההתחלה, כבוי (`opacity .45`) עד שתיבות האישור מסומנות; בזמן פתיחה / חיוב / אימות — „פותחים את התשלום…” / „מבצעים את התשלום…” / „מאמתים את התשלום…” עם ספינר; „בדיקה חוזרת של התשלום”; „פתיחת חלון תשלום חדש”. תיבת אישור שלא סומנה — `.cr-agree.cr-bad`: מסגרת `#f87171` (2px, מרווח 2px) סביב התיבה, והודעת `.cr-err` מתחת לכפתור.)**
  - **כפתורי הארנקים — Google Pay / Apple Pay (26/11/2026)** — מעל שורות הכרטיס, בתוך `.cr-ppbox`: `.cr-wallets-row` (‏14px מעל), וכל ארנק הוא מסגרת של PayPlus ברוחב מלא ובגובה 48px (המראה של ה-SDK; לא מעוצב אצלנו), אחד מתחת לשני ברווח 10px. ארנק שדף התשלום לא מציע (או מכשיר שלא יכול לשלם ב-Apple Pay) לא מצויר, וכשאין אף אחד השורה כולה מוסתרת. **לא חמוש** (הטופס לא שלם, לא נשמר, תיבות האישור לא מסומנות, או שיש חיוב בדרך): השורה `inert` ו-`aria-disabled`, `opacity .5`, ומעליה כפתור שקוף שלנו (`.cr-wallet-gate`, radius 10, `aria-label` „השלמת הפרטים לפני תשלום”, טבעת focus 3px `--cr-brand-soft`) — לחיצה עליו מראה מה חסר. מתחת: המפריד `.cr-walletsep` „או תשלום בכרטיס אשראי” (12.5/600 `--cr-soft`, קו דק משני הצדדים) — רק כשמוצג ארנק. בזמן חיוב בארנק — `.cr-pphint` „התשלום בארנק הדיגיטלי מתבצע — יש להשלים אותו בחלון שנפתח.”
  - **חלון 3-D Secure** של חברת האשראי: ה-SDK מוסיף אותו ל-`<body>` בפריסה קבועה של 500×500 שלא נכנסת בטלפון, ולכן הפריסה שלנו — ממורכז, לכל היותר `100vw − 24px` על `100dvh − 24px`, רדיוס 14px, מעל רקע כהה (`.cr-3ds-backdrop`).
  - **ה-SDK משנה את ה-DOM בעצמו** (מחליף placeholders במסגרות ומסיר שדה שדף התשלום לא מבקש). לכן הבלוק הוא HTML קבוע ש-React מצייר פעם אחת, והמחלקות שלו נכתבות ב-`chip-order-page.css` — לא ב-JSX. הרשת מתיישרת לבד כשהשדה ת״ז או שם הוסר (`:has`).

- **אזור התשלום „פרטי תשלום” (28/11/2026, משימה של רונן — מקור-האמת: `ref/chip-order/payment-section-ref.png`, מחוץ ל-git).** מהרפרנס נלקחו הפריסה והתחושה בלבד. לא נלקחו: בלוק פרטי החשבון, החידוש האוטומטי, שם הסולק, הסכום, שם האתר ותגית „256-bit SSL”.
  - **השדות בכל הטופס הציבורי** (`.cr-fld input`, `textarea`, והתיבות `.cr-hf` של PayPlus): רקע לבן, גבול 1px `--cr-line` (`#CFD5E3`), placeholder ב-`--cr-soft`, ופוקוס כמו קודם (גבול brand + טבעת soft 3px). **רק שדה כבוי באמת** נראה מושתק: מילוי `--cr-bg`, גבול `--cr-border`, טקסט `--cr-soft`. זה כולל את תיבות הכרטיס לפני שחלון התשלום נפתח (`.cr-ppbox[data-state="idle"]`). ה-placeholder בתוך המסגרות של PayPlus הוא `#8A92A6` (`hostedFieldsCss`).
  - **כרטיס אחד „פרטי תשלום”**, עם אייקון כרטיס בתיבת `.cr-cic` של brand-soft ותת-הכותרת „מלאו את פרטי הכרטיס כאן. אין צורך לעבור לאתר חיצוני.”. בתוכו, לפי הסדר:
    1. פס „הזמנה N נשמרה”;
    2. הלשוניות;
    3. הפאנל;
    4. תנאי ההזמנה;
    5. תיבות האישור;
    6. הכפתור;
    7. „הסליקה מבוצעת באמצעות חברת הסליקה PayPlus.” (`.cr-payby`, ‏12px, `--cr-soft`);
    8. שורת העזרה.
  - **הלשוניות** (`.cr-methods` / `.cr-method`): כפתורי רדיו אמיתיים (`fieldset`, `input type="radio"` מוסתר ויזואלית), כך שחיצים ו-screen reader עובדים.
    - כל לשונית: גובה מינימלי 64px, רדיוס 14px, גבול `--cr-line`. אייקון 40×40 ברדיוס 11px, מוצג מ-480px. כותרת 800 ‏14.5px, תת-שורה 500 ‏12px `--cr-soft`, ונקודת רדיו 20px.
    - לשונית נבחרת: גבול brand עם טבעת 1px, אייקון לבן על brand. פוקוס מקלדת: טבעת soft 4px.
    - הרשת `repeat(auto-fit, minmax(min(100%, 150px), 1fr))`: זו לצד זו כשיש מקום, ואחת מעל השנייה כשאין (בטלפון של 390px הן זו לצד זו, ב-340px אחת מעל השנייה).
    - „כרטיס אשראי / מזינים כאן, בלי לצאת מהאתר” נבחרת כברירת מחדל.
    - **מ-28/11/2026 (ערב) „ארנק דיגיטלי” לא מוצגת בכלל** (`OFFER_WALLETS = false`; הסיבה — `docs/chip-orders.md`, „לשונית הארנק מוסתרת”). כשתוחזר: „ארנק דיגיטלי” מוצגת רק כש-PayPlus צייר ארנק במכשיר הזה, ותת-השורה שלה מונה רק את הארנקים שצוירו (Apple Pay · Google Pay). bit לא קיים ב-Hosted Fields ואין לו הגדרה, ולכן הוא לא מוצג אף פעם.
  - **פאנל הכרטיס** (`.cr-cardpanel`): גבול `--cr-border`, רדיוס 14px, רקע `#FCFCFE`, ריפוד 16px (‏18×20 מ-621px). בתוכו:
    - למעלה, בירוק: „טופס מאובטח ומוצפן” עם מנעול (`.cr-safe`).
    - „מספר כרטיס” ברוחב מלא.
    - „תוקף” ו-„CVV” באותה שורה, בכל רוחב.
    - „שם בעל הכרטיס” ו-„תעודת זהות של בעל הכרטיס” באותה שורה מ-621px. מתחת לת״ז: „נדרש על ידי חברות האשראי בישראל לאימות העסקה.” (`.cr-idhint`).
    - למטה, עם מנעול ירוק: „פרטי הכרטיס נשלחים מוצפנים ישירות לחברת הסליקה ואינם עוברים או נשמרים בשרתים שלנו.” (`.cr-secure`).
    - **סמלי מותגי הכרטיסים (מ-28/11/2026, ערב):** בראש הפאנל, מול „טופס מאובטח ומוצפן” (`.cr-cphead`; בפאנל צר הם יורדים מתחת לשורה הירוקה). רק המותגים ש-PayPlus מונה ב-`supported_cards` כשחלון התשלום נפתח (`cardBrandsFrom`), בסדר הרפרנס: Visa, Mastercard, Amex, ישראכרט, Diners. לפני התשובה — אין סמלים. כל סמל: SVG פשוט בתוך קופסה לבנה 44×30, גבול 1px `--cr-border`, רדיוס 7px, רווח 6px (`.cr-brands`). בלשונית הארנק הפאנל מוסתר (`hidden`, לא מוסר), והמסגרות שומרות את מה שהוקלד.
  - **פאנל הארנק** (`.cr-walletpanel`): כפתורי PayPlus, עם אותו כלל תיבות האישור של 28/11 (מעומעמים ומכוסים, ושורת `.cr-consentline`). בלשונית הזו כפתור התשלום לא מוצג, ובמקומו השורה „התשלום בארנק הדיגיטלי מתבצע בלחיצה על כפתור הארנק שלמעלה.” (`.cr-walletnote`).
  - **תיבות האישור** (`.cr-agrees`): כל תיבה בשורה עם גבול משלה (`--cr-border`, רדיוס 12px, ריפוד 13×14, רווח 10px). השגיאה לפי DESIGN.md (`#F87171` / `#FEF2F2`).
  - **הכפתור:** „תשלום מאובטח · N ₪” עם מנעול, ברוחב מלא, בלי שינוי בצורה. בזמן פתיחה / חיוב / אימות הטקסט מתחלף כמו קודם.
  - **שורת העזרה** (`.cr-help`): „נתקעת בתשלום? כתבו לנו בוואטסאפ ונעזור” עם אייקון, 700 ‏13px, `--cr-green-ink`, קו תחתון ומטרת מגע של 44px. נפתחת בכרטיסייה חדשה (`target=_blank`, `rel=noopener noreferrer`) אל `https://wa.me/972…`.
    - המספר נשמר בהגדרות הזמנת הצ׳יפים (`/settings`, „וואטסאפ לעזרה בתשלום”). ברירת המחדל `0526628944`. ריק — השורה לא מוצגת.
  - **חלון ההנפקה בקבלה** משתמש באותו רכיב (`PayPlusCardFields`), ולכן מקבל את השדות הלבנים ואת פאנל הכרטיס, בלי הלשוניות (אין שם ארנקים).

**(ו) חלון ההנפקה „הנפקת צ׳יפ” (`IssueChipSheet`) — עיצוב v2 מ-24/11/2026, חריג מוצהר (הרפרנס גובר על DESIGN.md ועל (א)–(ד) בהיקף החלון הזה בלבד):**

- **מקור-האמת:** `ref/chip-order/chip-issue-admin-v2.html` (ה-`<title>` שלו „הנפקת צ׳יפ — ממשק ניהול v2”, וב-`:root` שלו `--panel-w:780px`) + `chip-issue-admin-v2.png` + `README-admin.md`. מחליף את `chip-issue-admin.html` (v1, 20/11/2026). באותה תיקייה נמצא גם הרפרנס של עמוד ההזמנה הציבורי (`chip-purchase-page-v2`, סעיף (ה)) — מסך אחר. הקבצים: `src/components/chips/IssueChipSheet.tsx` (בורר המצב + החלון בלי הזמנה), `src/components/chips/issue-sheet/{parts,OrderIssueSheet,OrderTransaction}.tsx`, `src/components/chips/ChipOrderSection.tsx` („עדכן בכרטיס הדייר”), `src/app/styles/chip-issue-sheet.css` (מחלקות `ci-*` וטוקנים `--ci-*` תחת `.ci-skin` על ה-`SheetContent`, בתוך `@layer components`; אסור לייבא אותם למסך אחר). הערכים הועתקו מה-CSS של הרפרנס ואומתו אלמנט-אלמנט (מיקום, גודל וסגנון מחושב) מול הרפרנס עצמו ברוחבים 1440 / 780 / 700 / 540 / 390.
- **הפאנל:** `Sheet side="left"`, צמוד לקצה השמאלי ובגובה מלא. **הרוחב — 60% מרוחב המסך, ולא פחות מ-780px (הכרעת רונן, 24/11/2026, סטייה מוצהרת 11; מחליף את ה-780px הקבועים של הרפרנס):** שני משתנים, `--ci-panel-w: 60vw` ו-`--ci-panel-min: 780px`, מוחלים כ-`width: min(max(var(--ci-panel-w), var(--ci-panel-min)), 100%)` (המחלקה `.ci-panel`). כלומר 60vw מ-1300px ומעלה (1366 → 820px, 1440 → 864px, 1920 → 1152px), 780px מתחת לזה, ורוחב המסך כולו כשגם 780px לא נכנסים — כמו שהיה. לא `55vw` ולא סולם הרוחב של §12. **מה נמתח ומה לא:** השדות, הבלוקים וכרטיס העסקה גדלים עם החלון; „אני” נשאר עד 420px; שורות הטקסט הקבועות קצרות ממילא (הארוכה שבהן 509px), ו**שורה בשדה „הערה” נשארת באורך שיש לה ברפרנס — 676px**: הקופסה שלו גדלה עם החלון ונשארת מיושרת לשורות שמעליה, והעודף הוא ריפוד בצד הסיום (`padding-inline-end: max(14px, calc(100% - 692px))`) — כך טקסט רציף לא נמתח לשורה אחת ארוכה. נבדק ב-1366 / 1440 / 1920. צל `12px 0 60px rgba(16,22,40,.25)`, בלי קו גבול. `.ci-panel` היא המחלקה היחידה של החלון שיושבת ב-`@layer utilities` (אחרי של Tailwind): ה-`Sheet` המשותף מעצב את ה-popup ב-utilities (`text-sm`, צבע טקסט, `shadow-2xl`), ו-utility גובר על כל מחלקה של `@layer components`.
- **Header:** כחול שטוח `#3D5AFE` (לא הגרדיאנט של §12 / §28.2), `18px 22px`: אריח אייקון 42px, כותרת 19/800, תת-כותרת 12.5/500 `#D6DDFF`, כפתור סגירה 36px.
- **גוף:** ריפוד 20px, רווח 16px בין הסעיפים, גולל למטה בלבד — הכלל של הרפרנס כמות שהוא, **בלי `overflow-x: hidden`** (שרק מסתיר). **שום דבר לא בולט מהקופסה שלו:** סעיף, בלוק וכרטיס העסקה חותכים (`overflow: hidden`, של הרפרנס), ולכן מה שעלול להיות רחב מהם — שם, מייל, כתובת, מספר צ׳יפ (עד 64 תווים) או הודעת שרת — נשבר לשורות (`overflow-wrap: anywhere`) במקום להיחתך. נבדק בערכים ארוכים במיוחד מ-1440 עד 320px, בשני המצבים.
- **שני מצבים, אותו חלון:** עם הזמנה — „בעלי הצ׳יפ” ואז „פירוט עסקה והערות”; בלי הזמנה — „דירה / יחידה” (בורר הדירה עם יצירה inline), „בעלי הצ׳יפ”, „פרטי המזמין”, „תשלום והערות”, בלי פירוט העסקה. **מ-25/11/2026 החלון בלי הזמנה הוא „הנפקה בקבלה” — סעיף (ז); „עמלת הנפקה (₪)” ו„החיוב בוצע” הוסרו משני המצבים.**
- **בלוק בעל צ׳יפ:** תג מספר 30px, שם 14.5/800, תגית תפקיד (בעלים = `brand-soft`, שוכר = ענבר, מפעיל / אורח = אפור `--ci-field`), „דירה N”, כפתור הסרה 32px. **„אני” = ארבעה כפתורים נפרדים** (`.ci-roleseg`: grid של ארבע עמודות, רווח 8px, עד 420px; כפתור 40px ברדיוס 10; הנבחר brand מלא + צל): **בעלים / שוכר / מפעיל / אורח**. „אורח” הוא השם על המסך של הערך `other` — הסכימה וה-API לא השתנו — ומ-24/11/2026 זה שמו בכל מודול הצ׳יפים (ראו (ב)). שורת שם מלא (2fr) + דירה לקריאה בלבד (1fr) + תיבת כמות (.8fr); שורת טלפון נייד + מייל; הערת ענבר; **„עדכן בכרטיס הדייר” (38px, אייקון עיפרון) תמיד בשורה אחת** (`white-space: nowrap`).
- **הקצאת צ׳יפים:** כותרת + „לפי ההזמנה: N כרטיסים” + מונה „שויכו X מתוך Y” (ענבר; ירוק כשמלא); שורת הוספה ב-grid `1fr auto auto` (שדה מספר · כרטיס / אפליקציה · „הוסף”); שורת צ׳יפ 41px עם מתג פעיל / מושבת; מצב ריק מקווקו; שורת רמז; „הוסף בעל צ׳יפ” מקווקו 46px.
- **פירוט עסקה:** כותרת (מספר הזמנה + תגים; „בדיקה” עם אייקון מבחנה), **רשת פרטים בשלוש עמודות מיושרת לימין**, שורת דירה (כמות ומחיר), שורות מחיר, פס סה״כ כהה `#141A2E`, שורת הסטטוס. מתחת: „הערה” (שורת העמלה — „עמלת הנפקה (₪)” + „החיוב בוצע” — הוסרה ב-25/11/2026, עם ה-CSS שלה). בהזמנת קבלה נוספים לכותרת התג „קבלה” (`.ci-tag.ci-brand`) ולרשת הפרטים שני תאים: „אמצעי תשלום” ו„התשלום נרשם על ידי”; השלב „נאסף” בתג אפור (`.ci-tag.ci-grey`). **מ-26/11/2026 — שלושה בלוקים מתחת לרשת הפרטים** (`.ci-invblk`: רקע לבן, קו תחתון `--ci-border`; ראש `.ci-invblkh` — אייקון `--ci-soft` + כותרת 12.5/800 `--ci-ink`, ריפוד `12px 14px 0`; התוכן ברשת שלוש העמודות של הפרטים, `.ci-invwho`):
  - **„תשלום”** (תמיד; שני התאים של הזמנת הקבלה עברו לכאן): „אמצעי תשלום” (`STORED_PAYMENT_LABEL` — „אשראי” / „מזומן” / „העברה בנקאית” / „מזומן או העברה”), „סכום ששולם” (בהזמנת בדיקה שלא חויבה — „בדיקה, ללא חיוב”); בכרטיס — „סביבה” בתג (`.ci-tag.ci-amber` „סביבת בדיקות” / `.ci-tag.ci-green` „חיוב אמיתי”), „כרטיס” (`••••` + ארבע ספרות, `.ci-num`), „מספר אישור”, „מועד החיוב”; בקבלה — „התשלום נרשם על ידי … · תאריך ושעה”.
  - **„זיכוי”** (רק כשיש מצב זיכוי, או זיכוי בדרך): בראש — תג המצב (ירוק „זוכה במלואו”, ענבר „זוכה חלקית”, אדום „דורש זיכוי ידני”, אפור „לא נדרש (בדיקה)”); תאים — „סכום שזוכה”, „מועד הזיכוי”, „בוצע על ידי”, „דרך” („זיכוי” / „דחייה” / „ביטול הזמנת קבלה” / „בממשק PayPlus”), „סיבת הזיכוי”; זיכוי בדרך — שורת `.ci-reason.ci-quiet` „בקשת זיכוי נשלחה ל-PayPlus — ממתינה לתשובה”; המילים של PayPlus כשצריך להחזיר ידנית — `.ci-reason` (ענבר).
  - **„מסמכים”** (תמיד): שורה לכל מסמך מורנינג (`.ci-docs` → `.ci-doc`, 13/600, קו מקווקו בין שורות): הסוג מודגש („חשבונית” / „זיכוי”), הסכום (Inter), ובקצה — המספר כקישור ללשונית חדשה (`.ci-doclink`, Inter 13/700, אייקון קישור, hit-area של 44px ב-`::after`, טבעת focus brand) או המצב (`.ci-docstate` 12.5/700 — „בהפקה” / „ממתינה לחיבור מורנינג”; „לא הופקה” ב-`--ci-red-ink`). מסמך שנכשל — הסיבה בשורה משלו (`.ci-docerr`, 12/500 אדום, נשבר בכל מקום). בהזמנת בדיקה — „בהזמנת בדיקה לא מופק מסמך”, ובלי מסמכים — „לא הופקו מסמכים להזמנה” (`.ci-invnote`, 12.5/500 `--ci-soft`). כשיש מסמך שנכשל, לאדמין ולסופר אדמין: **„הפק חשבונית שוב”** (`ci-btn ci-line` עם אייקון מסמך, `.ci-docact`).
- **„מוכן לאיסוף” בלחיצה אחת, ושמירה שמשאירה את החלון פתוח (הכרעת רונן, 24/11/2026):** הכפתור לחיץ ברגע ש**כל צ׳יפ שהוזמן מכוסה** — בצ׳יפ שמור (פעיל, מקושר לשורת הדירה) או במספר תקין שעדיין ממתין בחלון; החישוב לפי שורת דירה, כמו הכלל של השרת, ומספר שהשרת כבר דחה כתפוס לא נספר. **לחיצה אחת שומרת את כל מה שממתין בחלון ורק אז מסמנת את ההזמנה מוכנה** (אותה בקשת שמירה של „שמור שינויים”, ואחריה אותה בקשת `ready`). שמירה שנכשלה (מספר תפוס, ולידציה) לא מסמנת כלום, והשגיאה מוצגת כמו בכל שמירה; מספר תפוס שעוד ישב בשדה ההקלדה (לא נוסף ב„הוסף”) הופך לשורה משלו — אדומה, עם X — כדי שיהיה מה לסמן ובמה להסיר, והסירוב מפסיק לחסום ברגע שהמספר הוסר או הוחלף. **מ-25/11/2026 (ערב, הכרעת רונן): פעולה שהושלמה סוגרת את החלון.** „מוכן לאיסוף”, „שמור שינויים” ו„נאסף” סוגרים אותו; הודעת ההצלחה (toast) מוצגת בעמוד, והשורה שמאחור מתעדכנת במקומה, עם „נאסף” להזמנה מוכנה. שמירה או סימון שנכשלו משאירים את החלון פתוח עם השגיאה. (מ-24/11 עד אז החלון נשאר פתוח אחרי הצלחה ואחרי שמירה.) כלל השרת לא השתנה (הזמנה מוכנה רק כשכל הצ׳יפים שלה הונפקו), וההודעות על שינוי סטטוס כמו שהיו.
- **שורת הסיבה (`.ci-reason`) — מתחת לכפתורים, תמיד על המסך:** בכל מצב שבו „מוכן לאיסוף” אינו לחיץ מוצגת שורת טקסט עם הסיבה (12.5/600, אייקון „!” 13px, `role="status"`) — לא רק `title`, שלא נראה במסך מגע. בענבר (`--ci-amber-ink`) כשמשהו עוד חסר: „יש לשייך את כל הצ׳יפים שהוזמנו — חסרים N צ׳יפים” · „יש להסיר או להחליף את מספר הצ׳יפ התפוס שמסומן באדום” · „יש לתקן את הפרטים המסומנים באדום בבעלי הצ׳יפ”. באפור שקט (`.ci-quiet`, `--ci-soft`) כשההזמנה כבר המשיכה: „ההזמנה כבר מוכנה לאיסוף — השלב הבא: „נאסף”” · „ההזמנה כבר נאספה” (בהזמנת קבלה: „הזמנת קבלה: שולמה ונמסרה במקום — ההזמנה סגורה”) · „ההזמנה נדחתה”. כשהכפתור לחיץ — אין שורה. אינה ברפרנס (סטייה 12).
- **שורת הסטטוס — הפעולות האמיתיות בלבד:** „מוכן לאיסוף” · „נאסף” · „דחה”, ובקצה הרחוק „מחק הזמנת בדיקה” (רק בהזמנת בדיקה). **„בטיפול” של הרפרנס אינו מצויר — סטייה מוצהרת (10).** שלושת הכפתורים מצוירים תמיד, בשלושה מראות: **השלב שההזמנה נמצאת בו** = כפתור קו בעוצמה מלאה שאינו נלחץ (`disabled` + `aria-current="step"`); **הצעד הבא** = הכפתור המלא („מוכן לאיסוף” להזמנה ששולמה, „נאסף” כשהיא מוכנה); **מה שלא אפשרי כרגע** = מעומעם, עם `title` שמסביר. להזמנה ששולמה אין סימון שלב בשורה — מצבה מוצג בתג „סטטוס” שברשת הפרטים. הפעולות עצמן לא השתנו (paid → ready → collected, או paid → rejected). **בלי חור:** השורה היא `flex` עם רווח קבוע של 9px, ולכן הכפתורים צמודים זה לזה מקצה ההתחלה בכל רוחב, בשורה אחת או בשבירה. **הזמנה שנסגרה במקום אחר:** לשונית ההזמנות אינה מתרעננת מעצמה, ולכן שורה שמשתמש אחר כבר סגר עדיין פותחת את החלון — אז הסימון הוא על שלב הסגירה („נאסף” או „דחה”), וכל השאר מעומעם. **„זיכוי” (26/11/2026)** — `ci-btn ci-danger` עם אייקון החזר, אחרי „דחה”, לאדמין ולסופר אדמין בלבד: הזמנה מהאתר ששולמה בכרטיס, שלא זוכתה ושאין לה זיכוי בדרך (וגם הזמנת קבלה באשראי שבוטלה והזיכוי שלה לא עבר). כשיש שני כפתורים אדומים („זיכוי” ו„מחק הזמנת בדיקה” — הזמנת בדיקה שכרטיס בדיקה שילם), רק הראשון נדחף לקצה הרחוק (`.ci-btn.ci-danger + .ci-btn.ci-danger { margin-inline-start: 0 }`). `AlertDialog` (אישור הרסני, `p-6`): „לזכות את הזמנה N?”, תיאור שאומר מה קורה (הסכום שיוחזר, בסביבת הבדיקות או דרך PayPlus; הצ׳יפים הפעילים יושבתו; תופק חשבונית זיכוי; הזמנה פתוחה תיסגר כ„נדחה”; המזמין יקבל מייל ווואטסאפ, בלי הסיבה), `Textarea` „סיבת הזיכוי (חובה)” (`aria-label="סיבת הזיכוי"`), „חזרה” / „בצע זיכוי”. ב„דחה” של הזמנה ששולמה בכרטיס — כפתור האישור „דחה והחזר תשלום”.
- **Footer:** דביק. **„שמור שינויים” (46px, brand, צל) בקצה השמאלי ו„סגור” צמוד מימינו** (רווח 10px) — לא `PanelFooter`, ולא „ראשי בהתחלה” של (א).
- **מספרים:** כל מספר, טלפון, מייל, תאריך ומחיר ב-`.ci-num` — Inter, `tabular-nums`, `direction:ltr; unicode-bidi:isolate`. בשדות קלט הגופן נשאר Heebo (כך יוצא מה-cascade של הרפרנס עצמו, וכך הצילום שלו), עם אותם כיוון וספרות טבלאיות. `tabular-nums` יושב בכלל נפרד (`.ci-skin.ci-panel :is(…)`): ה-minifier מזיז את ההצהרה אל לפני `font` shorthand שבאותו כלל, וה-shorthand מאפס אותה — נמצא בקובץ הבנוי, ונתפס בבדיקת ה-e2e.
- **נקודות שבירה — של הרפרנס בלבד:** **700px** (רשת הפרטים לשתי עמודות; „שם מלא” בשורה משלו; כפתורי „אני” ברוחב מלא) ו-**540px** (טלפון / מייל ושורת ההוספה לעמודה אחת; „אני” 2×2; שורת הדירה נשברת; „מחק הזמנת בדיקה” לא נדחף לקצה). אין נקודת שבירה אחרת — ה-640px של v1 בוטל; הפריסה זזה בשני הרוחבים האלה בלבד (נבדק גם ב-701 וב-541). **שאילתת media שלישית קיימת בקובץ ואינה מזיזה פריסה:** רצפת ה-zoom של iOS — שדות הקלט 16px במסך מגע מתחת ל-768px ובטלפון שוכב (סטייה 6).
- **נשאר מהמערכת בלי מקום ברפרנס, בשפה שלו:** החלון בלי הזמנה כולו; שורת החוזה (קישור „צפייה בחוזה” + תאריך סיום); התגים „בדיקה”, „טלפון לא אומת” ו„באיחור”; תגית „קודם”; מספר שממתין לשמירה (שורה ענבר מקווקוות עם X) ומספר תפוס (שורה אדומה); תיקון מספר inline (לא `prompt()`); אזהרת העודף; ההערה „חלים על ההזמנה כולה”; רמזי התפקידים; מצב שגיאה לפי §6; שלד טעינה.
- **סטיות מכוונות מהרפרנס (24/11/2026):** (1) hit-area של 44px (`::after`) סביב כל בקרה שהרפרנס מצייר קטנה מזה — כפתורי 38 / 40 / 42px, סגירה, הסרה, מתג, X — בלי לשנות את הוויזואל; (2) `tabular-nums` על כל המספרים, לפי הנחיית המשימה — ברפרנס ה-`font` shorthand מבטל אותו בחלק מהמקומות, ולכן רוחב של מספר שיש בו הספרה 1 שונה בפיקסלים בודדים; (3) ברשת הפרטים ערך LTR ארוך שנשבר (מייל) מיושר לימין (`text-align: right` במקום `start`); שורה אחת נראית זהה; (4) הכפתורים `white-space: nowrap`, ומספר צ׳יפ או הודעה ארוכים במיוחד נשברים לשורות (`overflow-wrap: anywhere`) — ברפרנס הם היו נחתכים בבלוק (בצילום הרפרנס — לא ב-HTML שלו — הופיעו פס גלילה אופקי וכפתור בשתי שורות); (5) אייקון שורת הרמז לא נמעך ברוחב צר (`flex: none`); (6) שדות הקלט 16px **במסך מגע בלבד** — מתחת ל-768px, או טלפון שוכב (`max-height: 480px`): iOS מגדיל את העמוד לתוך שדה קטן מזה ונשאר מוגדל. אלה הרוחב והגובה של הרצפה הכלל-מערכתית ב-`responsive.css`, בתוספת התנאי `pointer: coarse` לשני הענפים — כך שבחלון מחשב, בכל רוחב, ובטאבלט מגע, השדות 14px כמו ברפרנס; (7) „שמור שינויים” מעומעם עד שיש שינוי תקין, וכפתור ההסרה מעומעם לבעל צ׳יפ מההזמנה ששולמה — מצבים, לא עיצוב; (8) הגרש בטקסטים `׳` כמו בכל הפרויקט, לא `'`; (9) אנימציית הכניסה והרקע המעומעם הם של ה-`Sheet` המשותף (§12), לא של הרפרנס; (10) **„בטיפול” הוסר משורת הסטטוס (הכרעת רונן, 24/11/2026):** הרפרנס פותח את השורה בכפתור רביעי, „בטיפול”. במערכת אין סטטוס כזה — הזמנה ששולמה פשוט פתוחה, ואין בשרת מעבר אל „בטיפול” — ולכן האלמנט הוסר לגמרי: לא מעומעם ולא תווית. בשורה נשארו הפעולות האמיתיות בלבד; (11) **רוחב הפאנל 60% מהמסך ולא פחות מ-780px (הכרעת רונן, 24/11/2026)** במקום `--panel-w:780px` הקבוע של הרפרנס — ובעקבותיו שורה בשדה „הערה” מוגבלת ל-676px (האורך שלה ברפרנס) אף שהקופסה גדלה; (12) **שורת הסיבה מתחת לכפתורי הסטטוס** (`.ci-reason`) — אלמנט שאינו ברפרנס, בשפה שלו. **שוכפל כמות שהוא, כולל המוזרות:** ברפרנס כל `span` ברשת הפרטים מקבל את גודל התווית וצבעה (11px אפור) — גם שתי הספרות של „שויכו X מתוך Y”.
- **שומר רגרסיה:** `e2e/chip-orders.spec.ts`, הקבוצה „staff: the look of the issue window” — על הזמנות משלה ומחוץ לרצף הפונקציונלי, כדי שכשל קוסמטי לא ידלג על „save → ready → collected”. (1) „the layout: …” ב-1920 / 1440 / 1366 / 1300 / 1299 / 1024 / 780 / 701 / 700 / 541 / 540 / 390 / 320: רוחב הפאנל (60% מהמסך, לא פחות מ-780px, לא יותר מהמסך) והיצמדותו לשמאל; שורה בשדה „הערה” עד 676px בכל רוחב, כשהקופסה שלו ברוחב כרטיס העסקה (עד 25/11/2026 — ברוחב שורת העמלה, שהוסרה); שורת הסיבה מתחת לכפתורים; הגוף לא רחב ממה שהוא מציג, **ואף קופסה חותכת (פאנל, סעיף, בלוק, כרטיס) לא מסתירה תוכן** — `scrollWidth` של הגוף לבדו לא רואה מה שנחתך בתוך סעיף; נקודות השבירה לפיקסל (701 עדיין רחב, 541 עדיין אמצעי); הטקסט של „עדכן בכרטיס הדייר” בשורה אחת (גובה 38px לבדו לא מוכיח זאת); סדר הפוטר; גודל הטקסט וצבעו של הפאנל (שגוברים על ה-utilities של ה-`Sheet`); שדות 14px במחשב בכל רוחב; שורת הסטטוס — שלושת הכפתורים בלבד, בלי „בטיפול” ובלי סימון שלב להזמנה ששולמה, צמודים בלי חור בכל רוחב (`statusRowGaps`); ספרות Inter טבלאיות. (2) „a touch phone gets 16px fields…” — טלפון מגע עומד ושוכב 16px, טאבלט מגע 14px. (3) „an order closed somewhere else…” — שורה של הזמנה שנאספה / נדחתה מאחורי המסך: הסימון על שלב הסגירה, ואף כפתור סטטוס לא לחיץ. ומחוץ לקבוצה, בבדיקה „without an order: …”: התפקיד השמור `other` נקרא „אורח” גם בטבלת `/chips` ובפאנל המחזיק, ו„אחר” לא מופיע שם. **מ-24/11/2026 (סבב שלישי):** ברצף הפונקציונלי — „שמור שינויים” משאיר את החלון פתוח, שורת הסיבה מתעדכנת עם כל מספר, ו„מוכן לאיסוף” בלחיצה אחת שומר ומסמן; „… with a number another chip holds” — מספר תפוס: כלום לא נשמר ולא מסומן; הקבוצה „staff: the Orders tab” — כפתור הסטטוס בשורה (כבוי עם סיבה, אישור, עדכון במקום, כרטיס הטלפון, העמודה הדביקה ב-1024px) והחיפוש, קובץ האקסל (נקרא חזרה ב-ExcelJS) וההדפסה (`window.print` מוחלף בבדיקה שקוראת את העמוד ב-print media); „the menu: …” — „צ׳יפים” תחת „אבטחה”. **מ-25/11/2026 (סבב רביעי):** בקבוצה „staff: the Orders tab” — עמודת הפעולה (תווית „בהמתנה” בלי אף כפתור בתא, לחיצה עליה פותחת את החלון, ורק כשכל הצ׳יפים שמורים „מוכן לאיסוף”); „the table: …” — סדר העמודות, התגיות בעמודה משלהן, ו**כל ערך מתחת לכותרת שלו** ב-1920 / 1440 / 1280 / 1024 (`offItsHeader`: התא באותה מסילה של תא הכותרת, באותו יישור, והתוכן במקום שבו יושבת התווית — קצה ההתחלה או מרכז מול מרכז, בסטייה של עד פיקסל), וכרטיס הטלפון; החיפוש עם שלושת הייצואים של „הזמנות”; ו„the chips tab: …” — אותם שלושה כפתורים באותו מקום בשתי הלשוניות, ואקסל / הדפסה / PDF של לשונית „צ׳יפים” על השורות שהטבלה מציגה. **ה-PDF נבדק לפי מה שמצויר** (`tests/helpers/pdf-painted.ts` קורא את הגליפים חזרה בסדר הציור דרך המפה של הגופן המוטמע): מילה עברית מצוירת מהסוף להתחלה, וטלפון, תאריך ומספר — בסדר הקריאה; מחלץ טקסט רגיל מסדר עברית מחדש בעצמו ואינו מבחין בין טלפון הפוך לנכון. בדיקות היחידה: `tests/chip-list-export.test.ts`, `tests/chip-orders-rows.test.ts`.
- **הזמנה סגורה — קריאה בלבד (25/11/2026):** בחלון של הזמנה שנאספה או נדחתה (כך נפתחת תמיד הזמנת קבלה, וכך גם הזמנה מהאתר שנסגרה מאחורי המסך) שדות האנשים וה„הערה” נעולים, שורת ההוספה ו„הוסף בעל צ׳יפ” כבויים, „עדכן בכרטיס הדייר” והערת הענבר אינם מוצגים, ו„שמור שינויים” כבוי. בראש הבלוקים שורת הסבר אחת (`.ci-info`: רקע `--ci-brand-soft`, גבול `#D5DCFF`, טקסט `--ci-brand-ink`, 12.5/500, אייקון „!” — לא ענבר: זו לא אזהרה). המתג של צ׳יפ ותיקון המספר נשארים פעילים — אלה פעולות של הצ׳יפ.
- **נשארו בתוקף מ-21/11/2026 (החלטת רונן):** אין מגבלת צ׳יפים פעילים לדירה ואין שדה „סיבת חריגה”; „פירוט עסקה” מציג שורת מחיר אחת להזמנה במחיר אחיד, והזמנה שנוצרה לפני 21/11 מוצגת עם שתי שורות המחיר שנמכרה בהן.

**(ז) הנפקה בקבלה — „הנפק צ׳יפ”, החלון בלי הזמנה (25/11/2026, הכרעות רונן; הרחבה של (ו), באותה שפה):**

החלון אוסף את מה שטופס ההזמנה הציבורי אוסף ורושם איך הצ׳יפים שולמו; **אצל המנהל אף שדה חדש אינו חובה** (אין `*`, פרט לאמצעי התשלום כשיש צ׳יפים חדשים). אין לזה רפרנס — הכול מצויר בטוקנים ובמחלקות של החלון (`ci-*`, תחת „Reception” ב-`chip-issue-sheet.css`). הרכיבים: `src/components/chips/issue-sheet/reception.tsx`.

- **סדר הסעיפים:** „דירה / יחידה” ← „בעלי הצ׳יפ” ← **„פרטי המזמין”** (אייקון אדם, „לא חובה · נשמרים עם הצ׳יפים החדשים שבשמירה הזו”) ← **„תשלום והערות”** (אייקון ארנק ירוק, „חל על כל הצ׳יפים החדשים בשמירה הזו”).
- **שורת שלושת השדות (`.ci-ordrow`: `1.35fr 1fr 1.35fr`, רווח 12px):** שם מלא · טלפון נייד · מייל — בבלוק בעל הצ׳יפ (במקום שורת שני השדות) וב„פרטי המזמין”. **שורת הכתובת (`.ci-addrrow`: `2fr 1fr .8fr`):** כתובת מגורים נוכחית (רחוב ומספר בית) · עיר · מיקוד — אותן תוויות ואותם placeholders של העמוד הציבורי. בנקודות השבירה של החלון: מתחת ל-700px שתי עמודות (המייל / הרחוב בשורה משלו), מתחת ל-540px עמודה אחת.
- **ברירת מחדל של המזמין:** השם והטלפון (ומ-28/11/2026 גם המייל) מציגים את של בעל הצ׳יפ הראשון של השמירה ועוקבים אחריו עד שמקלידים בהם; שדה שהוקלד בו נשאר.
- **מילוי ממרשם הדיירים (29/11/2026, רונן):** בחירת „בעלים” / „שוכר” ממלאת בבלוק שם, טלפון נייד ומייל מהמרשם (לשוכר גם תאריך סיום חוזה, כשיש במערכת). החלפת תפקיד ממלאת מחדש **רק כל עוד לא הוקלד דבר בבלוק**; אחרי הקלדה היא משנה את התפקיד בלבד. „אורח” — בלי מילוי. **כמה אנשים באותו תפקיד:** מתחת לכפתורי התפקיד שורת בחירה `.ci-personfld` / `.ci-personseg` — תווית „במרשם N בעלים” וכפתורי שמות בגובה 40px עם אזור מגע של 44px, `aria-pressed` על השם שבבלוק; מופיעה רק כשיש יותר מאדם אחד לתפקיד. **כתובת המזמין:** ממולאת משורת הכתובת של הדירה במרשם רק כשבעל הצ׳יפ הראשון הוא הבעלים שבמרשם; שדה שהוקלד בו נשאר.
- **חוזה של שוכר (`.ci-leasegrid`: `1.7fr 1fr`; בבלוק של שוכר או מפעיל, ובכל בלוק שכבר יש לו חוזה):** לפני העלאה — כפתור מקווקו „צרף חוזה” (42px, `--ci-brand-ink`, אייקון העלאה; ה-`input[type=file]` מכסה את התווית בשקיפות מלאה — התווית היא הפקד, עם מסגרת focus); בזמן ההעלאה — ספינר ו„מעלה…”; אחריה — **„צפייה בחוזה”** (קישור 44px עם אייקון, לשונית חדשה), שם הקובץ, ושני קישורי טקסט „החלף” ו„הסר” (hit-area של 44px). מי שאין לו הרשאה לפתוח חוזים רואה „החוזה צורף” בירוק במקום הקישור. לצדו „תאריך סיום חוזה” (`input type="date"`). קובץ שאינו PDF או תמונה, או גדול מ-10MB, נדחה במקום עם הודעת שגיאה לפי §6.
- **הסכום — טבלת הפירוט ופס הסה״כ של העמוד הציבורי, בגוונים של החלון:** `.ci-brk` (גבול 1, רדיוס 12; שורת כותרת `#FAFBFF` 11.5/700; שורה אחת „כרטיס בקרת כניסה”; עמודות `minmax(0,1fr) 70px 90px 90px`, ומתחת ל-540px `minmax(0,1fr) 38px 58px 66px`) — מוצגת רק כשיש צ׳יפים חדשים; ומתחתיה `.ci-paytotal` — פס כחול `#2149BA` (הכחול של סה״כ העמוד הציבורי, לא ה-navy של „פירוט עסקה”), רדיוס 13, „סה״כ לתשלום” 14.5/700 והסכום 22/800 Inter. ב„ללא חיוב” הפס מציג 0₪ עם „ללא חיוב” מתחת לכותרת. **הסכום אינו שדה** — אין בסעיף אף `input`.
- **אמצעי תשלום (`.ci-payseg`, `role="radiogroup"`):** כרטיסי בחירה — אריח אייקון 30px + שם האמצעי 13.5/800 + שורת משנה 11.5/500; גובה 60px לפחות, רדיוס 11, גבול `--ci-border-strong`. שלושה בשורה כשמצויר „אשראי”, שניים בלעדיו; מתחת ל-540px אחד מתחת לשני. **אין ברירת מחדל:** אף אחד לא מסומן. הנבחר: גבול ו-inset של brand, רקע `--ci-brand-soft`, האריח הופך brand מלא עם ✓, ושורת המשנה ב-`--ci-brand-ink` מודגש. **„אשראי”** (`.ci-soon`): מעומעם, גבול מקווקו, „יופעל לאחר חיבור הסליקה” — לא נלחץ לעולם, ו**מצויר רק לאדמין ולסופר אדמין** (השרת מחליט; לאחרים הוא לא נשלח בכלל). **„מזומן או העברה”:** „הסכום התקבל במלואו בקבלה”, ואחרי הבחירה „אישור: התקבלו 150₪” — הבחירה היא האישור. **„ללא חיוב”:** „אורח, צוות או החלפה”.
  **מ-26/11/2026 (תשלומים מקצה לקצה) — ארבעה לאדמין, שלושה לאחרים:** „אשראי” · „מזומן” · „העברה בנקאית” · „ללא חיוב” (`.ci-payseg.ci-four`: ארבעה בשורה; מתחת ל-700px שניים בשורה; מתחת ל-540px אחד), ובלי „אשראי” — שלושה (`.ci-three`). **„אשראי” פעיל** כשהחיוב האמיתי חמוש — שורת משנה „חיוב בכרטיס דרך PayPlus” — או כשרק סביבת הבדיקות מוגדרת — „מצב בדיקה בלבד — ללא חיוב”; בלי שניהם נשאר `.ci-soon` המעומעם. **„מזומן”** („הסכום התקבל במלואו בקבלה”) ו**„העברה בנקאית”** (אייקון בנק, „הסכום הועבר במלואו לחשבון”) — אחרי הבחירה „אישור: התקבלו N₪”, והבחירה היא האישור, כמו קודם. אחרי תשלום באשראי שעבר, שאר האמצעים כבויים (האמצעי נעול).
- **למה אי אפשר לשמור (`.ci-reason.ci-flat`, אותה שורה של שורת הסיבה בחלון ההזמנה):** „יש לבחור אמצעי תשלום כדי להנפיק את הצ׳יפים החדשים” — מתחת לאמצעים, כל עוד יש צ׳יפים חדשים ולא נבחר דבר; „שמור שינויים” כבוי עד אז. **„מזומן או העברה” מאשר סכום:** אם אחרי הבחירה הסכום שעל המסך השתנה (נוסף או הוסר צ׳יפ), האפשרות חוזרת למצב לא מסומן והשורה אומרת „הסכום לתשלום השתנה — יש לבחור שוב „מזומן או העברה” כדי לאשר את הסכום החדש” (מ-26/11/2026: „הסכום לתשלום השתנה — יש לבחור שוב את אמצעי התשלום כדי לאשר את הסכום החדש”). כשאין צ׳יפים חדשים האמצעים מעומעמים ומתחתם שורת הסבר שקטה (`.ci-payhint`) — עריכה בלבד אינה דורשת תשלום. **באשראי (26/11/2026)** אותה שורה אומרת „יש להשלים את התשלום באשראי לפני השמירה”, „הסכום שנגבה באשראי אינו הסכום לתשלום עכשיו — יש להחזיר את מספר הצ׳יפים, או לבטל את ההזמנה (זיכוי)” או „תשלום בדיקה אינו מנפיק צ׳יפים — יש לבטל אותו (זיכוי בסביבת הבדיקות) כדי להמשיך”.
- **„אשראי” — לוח התשלום (`.ci-cardpay`, `receptionCard.tsx`; 26/11/2026)** — מתחת לאמצעים, כש„אשראי” נבחר (עמודה, רווח 10px):
  - **מתג מצב הבדיקה** (`.ci-cardtest`, רק כשסביבת הבדיקות מוגדרת): שורה ענבר — `--ci-amber-soft`, גבול `--ci-amber-border`, radius 11, `min-height: 44px`, כל השורה היא ה-label של ה-`Switch` — „מצב בדיקה — סביבת הבדיקות, ללא חיוב” (13/800), וכשהחיוב האמיתי כבוי גם „חיוב אמיתי כבוי — האשראי פועל כאן במצב בדיקה בלבד.” (12/500) והמתג נעול דלוק.
  - **מה חסר** (`.ci-reason.ci-flat`): „יש למלא שם מזמין (לפחות שתי אותיות) לפני תשלום באשראי”, „אין צ׳יפים חדשים לתשלום בשמירה הזו”, „בתשלום בקבלה אפשר להנפיק עד 50 צ׳יפים בשמירה אחת” — ובזמן שיש סיבה השדות לא מוצגים.
  - **השדות של PayPlus** — אותו `PayPlusCardFields` של העמוד הציבורי, בעור שלו (`.cr-skin.ci-crbox`, בלי הקופסה של העמוד ובלי ארנקים); שגיאה — `.ci-alert`; שורת מצב — `.ci-reason.ci-flat.ci-quiet`.
  - **הכפתור** (`.ci-cardact`): „חיוב N₪” (`ci-btn ci-primary ci-cardcharge` — 44px, ריפוד צד 22px, 14px; במצב בדיקה „חיוב N₪ · בדיקה”), עם ספינר בזמן „פותחים את התשלום…” / „מבצעים את החיוב…” / „מאמתים את התשלום…”; תשלום שלא אושר — „בדוק שוב” (`ci-line`); חלון שמת — „פתיחת חלון תשלום חדש” (`ci-line`).
  - **שולם** (`.ci-cardpaid`, ירוק: `--ci-green-soft`, גבול `#BFE8CF`, radius 11): „שולם באשראי N₪ · הזמנה N” + „„שמור” מנפיק את הצ׳יפים על ההזמנה הזו.” **שולם בבדיקה** (`.ci-cardpaid.ci-test`, ענבר): „תשלום הבדיקה התקבל (הזמנת בדיקה N) — בדיקה אינה מנפיקה צ׳יפים” + `ci-btn ci-danger` „בטל וזכה בסביבת הבדיקות”.
  - **סגירה אחרי תשלום אמיתי שלא נשמר** — `AlertDialog` (`p-6`): „לסגור בלי לשמור את הצ׳יפים?”, „התשלום בוצע אך הצ׳יפים לא נשמרו — ההזמנה נשארת בטבלת ההזמנות; משם אפשר לבטל ולזכות.”, „חזרה לחלון” / „סגור בלי לשמור” (אדום).
  - **בזמן חיוב שעוד לא אושר** (מבצעים / מאמתים / „בדוק שוב”, 26/11/2026): אמצעי התשלום נעול על „אשראי”, בחירת הדירה נעולה ו„שמור שינויים” כבוי עד שהחיוב מוכרע; „בדוק שוב” נשאר גלוי גם כשחסר משהו בחלון. סגירה פותחת את אותו `AlertDialog` בנוסח משלו: „לסגור לפני שהחיוב באשראי אושר?”, „החיוב נשלח ועדיין לא התקבל עליו אישור. אם יאושר, ההזמנה תופיע בטבלת ההזמנות בלי צ׳יפים — משם אפשר לבטל ולזכות.”
  - **חלון תשלום של מספר צ׳יפים / מצב אחר** (שונה מהחלון הנוכחי, בהמתנה לחידוש): הכפתור כבוי ומציג „פותחים את התשלום…” עם ספינר — לעולם לא סכום של חלון קודם; תג „· בדיקה” נלקח מהחלון הפתוח, לא מהמתג.
  - **חלון 3-D Secure** נסגר לבד אחרי 10 דקות בלי תשובה (ואז נבדק מול השרת אם חויב); אין לו כפתור סגירה גלוי — פתוח להכרעת רונן.
- **מה שנשמר בשמירה קודמת, על הבלוק (`.ci-recs`):** מתחת להקצאת הצ׳יפים, כרטיסון לכל שמירה (רקע `#FBFCFE`, גבול 1, רדיוס 10): „הנפקה בקבלה” / „הזמנת קבלה N”, התאריך, תג — „ללא חיוב” אפור (`.ci-tag.ci-grey`) או „שולם X₪ · מזומן או העברה” ירוק (מ-26/11/2026 „שולם X₪ · ” + האמצעי שנשמר: „מזומן” / „העברה בנקאית” / „אשראי”; הזמנה מלפני הפיצול — „מזומן או העברה”) — מספר הצ׳יפים, ושורה „מזמין: שם · טלפון · מייל · כתובת · נרשם ע״י …”. לקריאה בלבד. תשלום באשראי שלא הושלם אינו שמירה, ולא מופיע כאן.
- **בפאנל המחזיק (`ChipHolderPanel`, `.chips-skin` — לא חלון ההנפקה):** מתחת לכרטיס „הצ׳יפים של …” כרטיס שני באותה אנטומיה (רדיוס 16, כותרת עם אריח אייקון 34px `FileText` ב-`--chip-brand-soft`), **„פרטים שנשמרו בהנפקה”**, רק כשיש מה להציג: רשת של עד שלוש עמודות (תווית 12/700 `--chip-ink-soft`, ערך 13.5/600) — מייל · חוזה שכירות („צפייה בחוזה” כקישור 44px למי שמותר לו; אחרת „צורף · שם הקובץ”) · תאריך סיום חוזה — ומתחתיה כרטיסון לכל שמירת קבלה (רקע `--chip-panel-alt`, רדיוס 11): „הנפקה בקבלה” / „הזמנת קבלה N”, תאריך, תג 22px („ללא חיוב” אפור / „שולם X₪ · מזומן או העברה” ירוק — מ-26/11/2026 עם האמצעי שנשמר, כמו בחלון) ושורת „מזמין: …”. לקריאה בלבד.
- **נבדק (e2e):** „the look of the window without an order” — ב-1440 / 1024 / 780 / 701 / 700 / 541 / 540 / 390 / 320 שום דבר לא נחתך ולא גולל הצידה (עם מייל וכתובת ארוכים במיוחד), השורות מתקפלות בשתי נקודות השבירה של החלון בלבד, כל אמצעי תשלום בגובה 44px לפחות, שדות 14px במחשב, והסכום ב-Inter טבלאי.


**(ח) סבב שישי — מי אסף, ביטול הזמנת קבלה, תשלום על צ׳יפים נוספים, כפתור סגירה אחד (25/11/2026, הכרעות רונן; הרחבה של (ד), (ו) ו-(ז), באותה שפה):**

- **בחירת מי אסף (`CollectorPicker`, `src/components/chips/CollectorPicker.tsx`) — רכיב אחד לשלושת המקומות שבהם הזמנה נסגרת כ„נאסף”:** מסך המסירה של השומר (§45; הבחירה חובה), חלון האישור של „נאסף” בטבלת „הזמנות”, וחלון האישור של „נאסף” בחלון ההזמנה (בשניהם רשות — לחיצה נוספת על השם מבטלת את הבחירה). **שורות, לא Select:** `role="radiogroup"`, כל אדם שורה בגובה 48px לפחות (`min-h-12`, `rounded-lg`, גבול 1) — עיגול בחירה 20px בצד ההתחלה, השם 16/700, ובהזמנה של כמה דירות „דירה N” בקצה. נבחר: גבול `brand`, רקע `brand/5`, העיגול מלא עם ✓. אין ברירת מחדל באף אחד מהמקומות. צבעים ניטרליים (slate + brand) ולא טוקנים של `.chips-skin` — כי הרכיב חי גם במסך השומר, שאינו במעטפת הצ׳יפים.
- **„נאסף” שואל תמיד לפני הסימון** (`AlertDialog`, §12 — אישור): בחלון ההזמנה זה חדש (עד היום סימן מיד). הכותרת „לסמן את הזמנה N כנאספה?”, התיאור „ההזמנה תצא מרשימת ההזמנות הפתוחות. לא נשלחת הודעה למזמין.”, מתחתיו „מי אסף את הצ׳יפים? (לא חובה)” עם הבוחר, ואז „ביטול” / „סמן כנאסף”.
- **„פירוט עסקה” של הזמנה סגורה — שורות חדשות ברשת הפרטים (`.ci-invwho`):** „נאסף על ידי” (השם, או „לא צוין”) ו„נמסר על ידי” (מי סימן · „מסך מסירת הצ׳יפים” / „ההנהלה” · תאריך ושעה); בהזמנת קבלה שבוטלה — „בוטלה על ידי” (מי · מתי) ו„סיבת הביטול”.
- **„בטל הזמנת קבלה”** — כפתור `ci-btn ci-danger` (אדום, עם אייקון פח — הסגנון של „מחק הזמנת בדיקה”) בקצה שורת כפתורי הסטטוס, **רק** בהזמנת קבלה שעדיין „נאסף” ורק לאדמין ולסופר אדמין (מ-26/11/2026 גם בהזמנת קבלה „שולם” שהכרטיס שילם והצ׳יפים שלה לא נשמרו). `AlertDialog` (אישור הרסני; `p-6`): כותרת „לבטל את הזמנת הקבלה N?”, תיאור שאומר מה קורה (נשארת בטבלה כ„בוטל”, הצ׳יפים מושבתים ולא נמחקים, לא נשלחת הודעה, החזר כסף מחוץ למערכת, אי אפשר לבטל את הביטול; **מ-26/11/2026 החלק של הכסף לפי האמצעי:** אשראי — „יבוצע זיכוי מלא לכרטיס דרך PayPlus.”; מזומן / העברה — „את הכסף מחזירים ידנית במזומן / בהעברה”, ובהזמנה שיש לה חשבונית „; תופק חשבונית זיכוי במורנינג”; הזמנה מלפני הפיצול — „החזר הכסף — אם שולם — נעשה ידנית, מחוץ למערכת.”), `Textarea` לסיבה (חובה; `aria-label="סיבת הביטול"`), „חזרה” / „בטל הזמנת קבלה” (אדום; כבוי עד שהוקלדה סיבה של שני תווים).
- **„בוטל” — הסטטוס של הזמנת קבלה שבוטלה, בכל מקום שהוא מוצג:** גלולת השלב באדום רך (`--chip-red-soft` / `--chip-red-ink`, גבול `--chip-red-border` — `STAGE_TONE.cancelled`), תווית הפעולה בטבלה באותו גוון עם אייקון `Ban` (לא כפתור), התג `ci-tag ci-red` בפירוט העסקה, ו„בוטל” במקום „דחה” על הכפתור השלישי (המסומן, לא לחיץ). בכרטיסון „מה שנשמר” שעל הבלוק ובפאנל המחזיק — התג „ההזמנה בוטלה · סכום” באדום רך. הזמנה מהאתר שנדחתה נשארת „נדחה”.
- **התג „צ׳יפים נוספים”** — בעמודת התגיות של טבלת „הזמנות”, אחרי „קבלה”: אפור (`--chip-panel-alt`, גבול `--chip-border-strong`, `--chip-ink-muted`) עם אייקון `PlusCircle`; ובכותרת „פירוט עסקה” של הזמנת הקבלה — `ci-tag ci-grey` „צ׳יפים נוספים להזמנה N”.
- **סעיף התשלום של הצ׳יפים הנוספים (`.ci-extrapay`)** — בחלון של הזמנה מהאתר, מתחת ל„פירוט עסקה” ומעל „הערה”, **רק כשיש בשמירה מספרים מעבר לכמות ששולמה**: קופסה (גבול `--ci-border-strong`, רדיוס 13, ריפוד 14, רקע לבן) שבראשה שורת ההסבר הכחולה (`.ci-info`: „נוסף צ׳יפ אחד / נוספו N צ׳יפים מעבר לכמות ששולמה באתר. ההזמנה מהאתר והסכום שלה לא משתנים…”) ומתחתיה **אותו רכיב `ReceptionPayment` של (ז)** — טבלת הפירוט, פס הסה״כ, שלושת אמצעי התשלום בלי ברירת מחדל, ושורת הסיבה. הכלל של (ז) חל כלשונו: בלי בחירה אין שמירה ואין „מוכן לאיסוף”; „מזומן או העברה” מאשר את הסכום שעל המסך, וסכום שהשתנה מבטל את הבחירה. **בהזמנת בדיקה „מזומן או העברה” כבוי** (`cashOff` של `ReceptionPayment`), ושורת המשנה שלו אומרת „בהזמנת בדיקה לא נרשם תשלום” — נשאר „ללא חיוב”. **(מ-26/11/2026: „מזומן” · „העברה בנקאית” · „ללא חיוב” — בלי „אשראי” גם לאדמין, השרת לא מקבל כרטיס לנוספים; בהזמנת בדיקה שני הראשונים כבויים.)** כשהשרת ספר את הנוספים או את סכומם אחרת מהחלון, החלון נטען מחדש (המספרים שממתינים נשמרים) והבחירה מתאפסת.
- **צ׳יפ נוסף ששולם בקבלה, בבלוק של האדם:** שורת צ׳יפ רגילה עם התגית הקטנה „נוסף · קבלה” (`.ci-tag-mini`, כמו „קודם”), אחרי הצ׳יפים של ההזמנה ולפני ה„קודמים”; אינו נספר ב„שויכו X מתוך Y”, **ובלוק שיש בו צ׳יפ כזה אינו ניתן להסרה** (כמו בלוק עם צ׳יפים). ב„פירוט עסקה”, מתחת לסה״כ — שורה לכל הזמנת קבלה כזו (`.ci-invlines`): „צ׳יפים נוספים ששולמו בקבלה — הזמנת קבלה N · K צ׳יפים” והסכום, ו„בוטל” באדום אם בוטלה.
- **פאנל המחזיק (`ChipHolderPanel`) — כפתור סגירה אחד:** ה-X הלבן של הכותרת (44px, `rounded-[11px]`, גבול `white/25`, `aria-label="סגור"`). ה-X המובנה של רכיב ה-`Sheet` המשותף כבוי (`showCloseButton={false}`, כמו בכל פאנל — §12), ול-`SheetContent` נוסף `dir="rtl"`. עד 25/11/2026 שני הכפתורים ישבו זה על זה.
- **נבדק (e2e):** `e2e/chip-orders.spec.ts` — „staff: extra chips of a web order, and cancelling the reception order they made” (סעיף התשלום, אישור הסכום שמתבטל, התגיות, הביטול, כפתור הסגירה היחיד — 44px) ו„staff: leases nobody saved”.

**(ט) „ביטול וזיכוי” של הזמנת קבלה, ומייל המסמכים (27/11/2026, אחרי בדיקת ה-₪1; הרחבה של (ד), (ו) ו-(ח), באותה שפה):**

- **אישור אחד, שלושה מקומות** (`ReceptionCancelDialog`, `src/components/chips/ReceptionCancelDialog.tsx`; `AlertDialog`, §12, `p-6`): השורה של הזמנת קבלה בחלון ההנפקה של הדירה, השורה בטבלת „הזמנות”, וחלון ההזמנה. כותרת „ביטול וזיכוי — הזמנת קבלה N”; „סכום: X₪. הפעולה מבצעת, לפי הסדר:” ואחריה רשימה ממוספרת (`ol`, `ps-5`, 13.5px) — שלב שהושלם בירוק (`text-emerald-800`) עם ✓; הצ׳יפים שיושבתו בתיבת אזהרה לפי הפלטה (`border-amber-200 bg-amber-50 text-amber-900`, `p-3`, `rounded-lg`) עם המספרים (`dir="ltr"`); שלב שנעצר — תיבת `role="alert"` אדומה (`border-red-200 bg-red-50 text-red-900`) מעל הרשימה. סיבה — `Textarea` (`min-h-[96px] px-3 py-2`) בפעם הראשונה; בהמשך שורת „סיבת הביטול: …”. הכפתורים: „חזרה” + אדום מלא (`bg-destructive`, `h-11 px-4`) — „ביטול וזיכוי X₪” / „נסה שוב”.
- **בשורה של הזמנת הקבלה בחלון ההנפקה** (`.ci-recact` ב-`chip-issue-sheet.css`, תחת `@layer components`): `ci-btn ci-danger` (38px + שטח לחיצה 44px של `ci-btn`), ולידו — כשנעצר — `.ci-recstop` (אדום, 12px).
- **בשורה בטבלת „הזמנות”** (`RowCancel`, `ChipOrdersPanel`): כפתור קו אדום (`border-[var(--chip-red-border)] text-[var(--chip-red-ink)]`, hover `--chip-red-soft`, אייקון `Ban`), באותן מידות של כפתור הפעולה (36px עם שטח לחיצה 44px; בכרטיס הטלפון `h-11 w-full`), במקום התווית „נאסף” (עמודת הסטטוס אומרת אותה); נעצר → „המשך ביטול” ומתחתיו שורה אדומה 11.5px.
- **בחלון ההזמנה:** הכפתור שהיה „בטל הזמנת קבלה” — „ביטול וזיכוי” / „המשך ביטול וזיכוי”; מתחת לשורת הכפתורים, כשנעצר — `ci-reason ci-stop` (אדום). בבלוק „מסמכים”: שורת `ci-docmail` (12px, `--ci-soft`) — „מורנינג שלח למייל …” / „לא נשלח במייל — אין מייל בהזמנה”, ולמסמך זיכוי שני המספרים.

**(י) הזמנת משרד ובחירת סיום ההנפקה (15/12/2026, הכרעות רונן; הרחבה של (ד), (ו) ו-(ז), באותה שפה — אין רכיב או מחלקה חדשים):**

- **„הזמנה חדשה”** (`StaffOrderSheet`): כפתור קו ליד „הנפק צ׳יפ” (46px, רדיוס 11, גבול 1.5 `--chip-border`, אייקון `ClipboardPlus`), לכל מי שמחזיק `chips_orders_manage:edit` או `chips_orders_create:edit`. פותח את אותה מסגרת של חלון ההנפקה (`IssueSheetFrame`, Sheet משמאל — יצירה, §12) עם כותרת „הזמנת צ׳יפים”. שלושה סעיפים: „דירה” (אותו בורר `ci-aptbtn` + Popover, חיפוש לפי מספר), „הדייר” (`RoleSegment` בעלים / שוכר / מפעיל, `PersonSegment` כשבמרשם כמה אנשים לתפקיד, שם וטלפון ב-`ci-frow`), „כמות ותשלום” (שדה כמות, `PaySummary` — הפירוט ופס הסה״כ של (ז), וכרטיסי `ci-payseg` לשני הסימונים „שולם במזומן” / „שולם בבלינק” — שניים בשורה, אחד מתחת ל-540px, בלי ברירת מחדל; הבחירה מאשרת את הסכום שעל המסך ושינוי כמות מבטל אותה). **אין שדה מספר צ׳יפ.** שורת „למה אי אפשר” (`ci-reason ci-flat`) מתחת לסימונים; הכפתור הראשי „צור הזמנה”.
- **„סיום ההנפקה”** (`PickupChoice`, `issue-sheet/reception.tsx`): כרטיסי `ci-payseg` לשתי האפשרויות „נאסף” / „מוכן לאיסוף”, תווית `ci-lbl ci-strong` עם `*`, בלי ברירת מחדל, שורת סיבה עד שנבחר. בחלון „הנפק צ׳יפ” — מתחת לאמצעי התשלום, רק כשנבחר מזומן / העברה / אשראי וישנם צ׳יפים חדשים. בחלון של הזמנת משרד שממתינה — סעיף משלו „סיום ההנפקה” בתחתית, עם שורת `ci-info` (איך שולם ומי רשם, וכמה מספרים להזין) ושורת `ci-reason ci-flat` כשהמספרים אינם בדיוק הכמות; „מוכן לאיסוף” כצעד נפרד ושאלת „לסמן מוכן לאיסוף?” לא מוצגים להזמנה כזו.
- **פקידה עם `chips_orders_create` בלבד:** `/chips` מציג רק את לשונית „הזמנות” (עם המונה) ואת „הזמנה חדשה”; השורות לא נלחצות.
- **נבדק (e2e):** `chip-staff-order.spec.ts` — הטופס, הרשימה וההשלמה; `chip-orders.spec.ts` — בחירת הסיום בכל רוחבי חלון „הנפק צ׳יפ” (שניים בשורה, אחד מתחת ל-540px, כל אפשרות 44px לפחות).

---

## 35. שקיפות כספית — לשוניות, תאריכון, פרסום חודש, קרן שיפוצים

מודול `/finance` נבנה על הקומפוננטות המשותפות (`Section` / `PanelFooter` / `Field`, Sheet לפי §12,
טבלה בגרסת הטוקנים של `DebtorsTable` + כרטיסים במובייל דרך `roomy:`, `KpiCard`). הדפוסים של המודול:

### לשוניות (`components/finance/FinanceTabs.tsx`)

שתי לשוניות בראש העמוד, בדפוס §16 בלי מונים: "שוטף" (ברירת מחדל, בלי פרמטר) ו"קרן שיפוצים"
(`?tab=fund`). כפתור `h-11 rounded-xl px-4 text-sm font-semibold` עם אייקון; פעיל = `bg-blue-600`
(שוטף) / `bg-violet-600` (קרן) + `text-white shadow-soft-sm`; לא פעיל = `border border-line bg-white
text-ink-2 hover:bg-row-hover`. המעבר שומר את `?m=` כדי שחזרה ל"שוטף" תחזיר את התקופה.

### תאריכון בלחיצה אחת (`components/finance/PeriodPicker.tsx`) — מחליף את חצי החודש

טריגר `h-[38px] rounded-[10px] border border-[#e2e8f0] bg-white px-3` עם `CalendarDays`, תווית התקופה
(`text-[17px] font-extrabold`, `min-w-[128px]`) ו-`ChevronDown`. הפאנל: שורת «כל YYYY» — חץ שנה קודמת
מימין (`ChevronRight`), הכותרת עצמה כפתור שבוחר את השנה, חץ שנה הבאה משמאל; מתחתיה גריד
`grid-template-columns: 2.75rem 4.5rem repeat(3, 1fr)` בשורות של `2.75rem`: כל שורה = רבעון עם תווית
לחיצה "רבעון N", כל צמד שורות = תווית אנכית "מחצית א׳/ב׳" (`[writing-mode:vertical-rl] rotate-180`,
`row-span-2`), ושלושה תאי חודש `rounded-lg text-[13px] font-semibold`. מצבים: נבחר `bg-blue-600
text-white`; בתוך תקופה נבחרת `border-blue-200 bg-blue-50 text-blue-700`; החודש הנוכחי `ring-1
ring-inset ring-blue-300`; **חודש עתידי `text-slate-300 cursor-not-allowed` ולא לחיץ** (וכך גם רבעון /
מחצית / שנה שטרם התחילו); **חודש שפורסם = נקודה ירוקה** `h-1.5 w-1.5 bg-emerald-500` בפינת ה-end.
**כל לחיצה בוחרת וסוגרת** — אין מצב טווח ואין לחיצה שנייה. מחשב (`min-width: 768px`): פאנל מעוגן
`absolute start-0 top-full w-[400px] rounded-xl border p-4 shadow-soft-md` עם שכבת סגירה
`fixed inset-0`; מובייל: `Sheet side="bottom"` (`rounded-t-2xl p-4`, safe-area) — אותה קומפוננטה, אותו
גריד, מטרות מגע `min-h-11`. הבחירה נכתבת ל-`?m=` בדקדוק `YYYY-MM · YYYY-Qn · YYYY-Hn · YYYY`
(`lib/finance/period.ts`), ב-`startTransition`; השרת מרנדר מחדש וה-client מקבל `key={tab:period}`.

### טוגל פרסום חודש (`components/finance/PublishToggle.tsx`)

מופיע ליד התאריכון **רק כשנבחר חודש בודד** (לא בדוח תקופה, לא בלשונית הקרן): `Switch` + תגית
`h-[38px] rounded-[10px] border px-3 text-sm font-semibold` — "מוצג לדיירים" (`Eye`,
`border-emerald-200 bg-emerald-50 text-emerald-700`) / "מוסתר מדיירים" (`EyeOff`, `border-slate-200
bg-slate-50 text-slate-600`). נשמר מיד (`PUT /api/finance/month-status`), אופטימי עם rollback. צופה
רואה את התגית בלי ה-Switch. בחודש מפורסם מוצג באנר ירוק קבוע מעל ה-KPI (`border-emerald-200
bg-emerald-50 text-emerald-900`): "חודש זה מוצג לדיירים — שינויים ייראו מיד".

### דוח תקופה (`components/finance/PeriodReportView.tsx`)

לרבעון / מחצית / שנה: 3 `KpiCard` (הכנסות · הוצאות · עודף בתקופה, טון `amber` בגירעון), ואז "הכנסות
לפי סעיף" ו"הוצאות לפי סעיף" — טבלה `table-fixed` עם `<colgroup>` [סעיף | סה"כ 160 | ממוצע חודשי 160]
(אותו רוחב `COL_PX.amount` של טבלאות החודש); לחיצה על שורה פותחת מתחתיה שורת `colSpan={3}` עם
גרף עמודות `recharts` בגובה 220px לפי חודש (עטיפה `dir="ltr"`, ציר X `reversed`, ציר Y מימין — כמו
`CollectionChart`; ירוק `#16a34a` להכנסה, אדום `#e5484d` להוצאה). במובייל — כרטיסים שנפתחים לגרף.
כשיש בטווח חודשים מוסתרים — באנר `amber` בראש: "X מוסתר מדיירים — אצלם הדוח יכלול N מתוך M חודשים".
חודשים עתידיים בטווח לא נספרים (המכנה של הממוצע = חודשי התקופה עד החודש הנוכחי).

### לשונית הקרן (`components/finance/FundTab.tsx`, `FundLedgerTable.tsx`, `FundTargetDialog.tsx`)

בלי בורר חודש — הכול מצטבר. כרטיס KPI אחד `rounded-2xl border border-line bg-white p-5`: "נגבה מתוך
יעד" (`text-[26px] font-bold text-emerald-700` / `text-lg` ליעד) + אייקון עריכה `h-11 w-11` שפותח
**Dialog** לשדה בודד (§12) — `Field` "יעד גבייה (₪)"; שורת "אחוז גבייה" ופס `h-2.5 rounded-full
bg-slate-100` עם מילוי `bg-emerald-500` (`role="progressbar"`, נחתך ב-100%); ושלושה מדדים ב-`dl`
`grid sm:grid-cols-3` (`rounded-xl border bg-surface-2 p-4`): נגבה (emerald) · יצא (rose) · יתרה בקרן
(ink, `amber` כששלילית). כרטיס "יצא לפי מטרה": כל סעיפי ההוצאה של הקרן, גם ב-0 ₪ — שם (+ תגית
"מושבתת") · פס יחסי `bg-rose-400` על `bg-slate-100` · סכום; קישור "ניהול מטרות" →
`/finance/settings#renovation-fund`. "כל תנועות הקרן": `FundLedgerTable` — יומן אחד, מהחדש לישן,
`<colgroup>` [תאריך 112 | מטרה / תיאור | הכנסה 160 | הוצאה 160 | פעולות 112] מאותם קבועים; הכנסה מציגה
`MM/YYYY` (חודש הרישום), הוצאה `DD/MM/YYYY`; תנועה מחודש שלא פורסם מקבלת תגית `bg-amber-50
text-amber-700` "לא פורסם". הכפתורים בלשונית: "הוצאה מהקרן" ו"הפקדה לקרן" — אותו `EntrySheet` עם
`section='renovation_fund'`: שדה הסעיף נקרא "מטרה" בהוצאה ומציע רק מטרות פעילות של הקרן.

### תצוגת דייר (`components/finance/ResidentViewToggle.tsx`, `ResidentViewClient.tsx`, `ResidentMonthView.tsx`)

מתג `Switch` בתוך תווית `h-11 rounded-xl border px-3 text-sm font-semibold` עם `Eye` — "תצוגת דייר" —
ליד הלשוניות; פעיל = `border-indigo-200 bg-indigo-50 text-indigo-800`. כותב `?view=resident` (שומר
`tab` ו-`m`). במצב הזה: באנר קבוע `role="status"` `border-indigo-200 bg-indigo-50 text-indigo-900`
"אתה צופה כמו דייר — מוצגים רק חודשים שפורסמו, בלי פרטים פנימיים" עם `Button variant="outline"`
"יציאה מתצוגת דייר" (`LogOut`); אין כפתורי הוספה, אין טוגל פרסום ובאנרי פרסום, אין עריכת יעד /
"ניהול מטרות", אין עמודות ספק / מס׳ חשבונית / קבצים / פעולות, אין תגיות "לא פורסם" ואין "מושבתת".
התאריכון ב-`residentMode`: חודש שלא פורסם `text-slate-300 cursor-not-allowed` כמו חודש עתידי, רבעון /
מחצית / שנה לחיצים רק אם יש בהם חודש מפורסם; המקרא: "חודש שפורסם — רק אלה זמינים". חודש בודד =
`ResidentMonthView`: 3 `KpiCard` + טבלאות לפי סעיף `[תאריך 112 | תיאור | סכום 160]` (הוצאה) /
`[תיאור | סכום 160]` (הכנסה) מאותם קבועים; דוח תקופה = שורת מידע `border-line bg-surface-2`
"כולל N מתוך M חודשים" (`Info`) במקום באנר האזהרה; אף חודש לא פורסם = `rounded-lg border bg-card p-12`
"עוד לא פורסמו חודשים".

### סעיפים ומטרות (`/finance/settings`, `CategorySheet.tsx`)

אין יותר שדה "חלק בתקציב": ה-`section` נקבע לפי הכרטיס שממנו נוצר הסעיף — "סעיפים — תקציב שוטף"
(`Tags`, כחול) או "מטרות — קרן שיפוצים" (`PiggyBank`, סגול, `id="renovation-fund"` + `scroll-mt-24`
לקישור מהלשונית). בכרטיס הקרן: "מטרות (הוצאות מהקרן)" ו"סעיפי הפקדה (הכנסות לקרן)". סעיף/מטרה עם
תנועות לא נמחקים — רק מושבתים (`Switch` inline, 409 במחיקה).

### אייקון סטטוס Google Drive (`components/finance/DriveStatusIcon.tsx`)

אייקון `h-4 w-4` יחיד ליד כל קובץ, עם Tooltip: `CloudUpload text-amber-500` = ממתין לגיבוי ·
`Cloud text-emerald-600` = גובה · `CloudOff text-red-500` = נכשל (הסיבה ב-Tooltip, וציון "מוצו
הניסיונות" אחרי 5). בשורת טבלה מוצג האייקון של המצב הגרוע ביותר בין הקבצים, בתוך צ׳יפ
`Paperclip N` (`h-9`, `h-11` במובייל) שפותח `Popover` עם רשימת הקבצים (קישור ל-proxy + גודל + סטטוס).

### יישור העמודות בין הטבלאות (`components/finance/table-shared.tsx` → `EntryGroupTable.tsx`, `FundLedgerTable.tsx`)

טבלאות ההכנסות וההוצאות הן אותה קומפוננטה, אך עם מבנה עמודות שונה (הכנסות: תיאור · סכום · קבצים · פעולות;
הוצאות: תאריך · ספק · מס׳ חשבונית · תיאור · סכום · קבצים · פעולות). כדי ש"סכום", "קבצים" ו"פעולות" ישבו
על אותו קו אנכי: `<Table className="table-fixed min-w-[960px]">` + `<colgroup>` עם רוחבים קבועים (px)
מקונסטנטה אחת, `COL_PX` ב-`table-shared.tsx` (יחד עם `TABLE_CLASS`, `HEAD_CLASS`, `fmtDate` ו-`RowActions`
— כל טבלה של המודול, כולל יומן הקרן ודוח התקופה, מייבאת משם) — **סכום 160 · קבצים 128 · פעולות 112**,
ובהוצאות גם **תאריך 112 · מס׳ חשבונית 144**. שאר העמודות (תיאור; ספק + תיאור) מתחלקות ברוחב הנותר, עם `truncate` + `title`.
שורות הקבוצה והסה״כ: `colSpan` מכסה **רק** את העמודות שמימין ל"סכום", תא הסכום נפרד, ותא ריק
`colSpan={2}` לקבצים/פעולות — כך הסכום נופל בדיוק בעמודה שלו. יישור זהה בשתיהן: סכום `text-center`,
קבצים `text-center`, פעולות `text-end`. מתחת ל-960px עטיפת ה-`Table` (`overflow-x-auto`) גוללת
אופקית — אותה גלילה בשתי הטבלאות — במקום למחוץ את עמודות הטקסט; מתחת ל-`roomy` מוצגים כרטיסים.

### שדה ספק עם טקסט חופשי (`components/finance/SupplierSearchField.tsx`)

וריאציה של שדה החיפוש הניתן-לניקוי (§6): `Search` ב-start, `X` ב-end כשיש ערך, רשימת תוצאות
`absolute` מתחת לשדה (`rounded-md border-slate-200 bg-white shadow-lg max-h-64`). בחירה = ספק
מהטבלה (שורת אישור ירוקה "ספק מרשימת הספקים"); הקלדה חופשית = שם חופשי (שורת הסבר אפורה).
**לא יוצר ספק** לעולם.


---

## 36. תור ההצעות מבלינק (`/contacts` + כרטיס הדירה)

הסנכרון מבלינק לא דורס שדה של דייר שהוא חולק עליו — הוא מציע, ורונן מכריע
(29/09/2026). שני משטחים, שניהם מהפלטה הקיימת, בלי צבע חדש.

### כפתור התור (ראש `/contacts`)

```tsx
<Button variant="outline" className="gap-2 border-amber-200 bg-amber-50 text-amber-700
                                     hover:bg-amber-100 hover:text-amber-800">
  <RefreshCcwDot className="h-4 w-4" /> {n} הצעות מבלינק
</Button>
```

יושב ראשון בשורת הפעולות (לפני "ייבוא Excel"), **ומצויר רק כש-`n > 0`** — תור ריק
אינו חדשות. הספירה מגיעה מה-server component בטעינה הראשונה; הרשימה עצמה נטענת
רק בלחיצה. ענבר ולא אדום: זו החלטה שממתינה, לא תקלה.

### פאנל התור (`contact-suggestions-panel.tsx`)

`Sheet` תקני לפי §12 (‏`side="left"`, סולם הרוחב, כותרת gradient, גוף
`bg-slate-50/60 p-5`, `PanelFooter`). שורה לכל דירה+שדה, בקלף לפי §9b:

- כותרת השורה: `דירה {n}` + צ׳יפ שדה (`bg-slate-100 text-slate-600`) + זמן יחסי.
- הערכים בשורה אחת: **שלנו** `text-muted-foreground line-through`, ‏`ArrowLeft`
  אפור, **המוצע** `font-semibold text-slate-900`. טלפונים `dir="ltr" tabular-nums`.
  ערך ריק = "— ריק".
- שתי פעולות בקצה: "אשר" `border-emerald-200 text-emerald-700` · "דחה"
  `border-rose-200 text-rose-600` (אותו ניסוח של כפתור המחיקה ב-`PanelFooter`).
  במובייל הן נערמות מתחת לערכים (`flex-col` → `sm:flex-row`).
- ב-footer "אשר הכל" דרך `PanelFooter`, עם `AlertDialog` לאישור (§12 — פעולה
  רוחבית על נתונים קיימים). **מ-03/10/2026 הוא חל רק על הקבוצה השנייה** (ראו למטה).
- תור ריק = מצב ריק לפי §17 עם `Inbox`; טעינה = שלושה `h-20 animate-pulse`.

**שתי קבוצות (03/10/2026).** הגוף מחולק לשתי `section`, כל אחת עם כותרת
`text-sm font-bold text-slate-900` + אייקון 16px ושורת הסבר `text-xs text-muted-foreground`:
1. **"משפיעות על הגישה לפורטל"** (`KeyRound`, `text-amber-600`) — טלפון, "שיוך לפורטל",
   "ניתוק מהפורטל" ושם בעלים חדש. אישור אחד-אחד בלבד.
2. **"שאר ההצעות"** (`ListChecks`, `text-slate-500`) — שמות ומיילים; רק עליהן "אשר הכל".

שורת "שיוך"/"ניתוק" מציגה אדם במקום שני ערכים: שם `font-semibold` · טלפון `dir="ltr"` ·
צ׳יפ תפקיד `rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700`; כפתור
האישור נקרא "שייך" / "נתק". שם בעלים חדש מקבל **שני כפתורים במקום "אשר", ללא ברירת מחדל**
(`OwnerNameDecision`): "תיקון שם" (`PenLine`, ירוק כמו "אשר") ו"החלפת בעלים" (`UserRoundCog`,
`border-amber-200 text-amber-700`), שפותח `AlertDialog` עם רשימת הטלפונים שינותקו והטלפון
החדש שיאושר; כפתור האישור בו הרסני (`bg-destructive`). הערות מצב בשורה — `text-xs
text-amber-700`: "ממתין להחלטה על שם הבעלים" (טלפון בעלים שמחכה — כפתור האישור מושבת),
"אישור יסמן בכרטיס הדירה סוג דייר "שוכר"". בתג שבכרטיס הדירה — אותם שני כפתורים בגודל `xs`.
שורת "ניתוק" אומרת למה נוצרה, `text-xs text-slate-600` (מידע, לא אזהרה): "למה: הטלפון לא נמצא
ב-Bllink בדירה הזו" / "למה: הטלפון רשום ב-Bllink כלא פעיל" (`UNLINK_REASON_LABEL`). ההתאמה מול
Bllink לפי טלפון קודם — "ניתוק" לעולם לא נוצר בגלל שם שונה (03/10/2026). בעלים נוסף שהטלפון
שלו פשוט לא מופיע ב-Bllink **לא מקבל שורת "ניתוק"** — הסרה שלו רק ידנית מכרטיס הדירה; רק
"לא פעיל" ב-Bllink מוריד אותו לתור.

### תג ההצעה בכרטיס הדירה (`MainDetailsCard`)

מתחת לשדה שיש לו הצעה פתוחה, ברוחב מלא:

```tsx
<div className="mt-1 flex flex-wrap items-center justify-end gap-1.5
                rounded-md border border-amber-200 bg-amber-50 px-2 py-1">
  <span className="text-[11px] font-semibold text-amber-700">בלינק:</span>
  <span className="text-xs font-semibold text-amber-900">{proposed}</span>
  {/* Check ירוק · X ורוד — כפתורי אייקון p-1 עם Tooltip */}
</div>
```

אותו ענבר של הכפתור, כך שהתג והכפתור נקראים כאותו דבר. האייקונים הם כפתורי
`Tooltip` בלבד — הטקסט המלא ("אשר — הערך ייכתב כאן" / "דחה — שלכם נשאר, וההצעה
לא תחזור") יושב ב-Tooltip ולא על הכרטיס.

### סימון מקור השדה ("ידני · תאריך")

שורת כיתוב אחת מתחת לערך, `text-[11px] text-slate-400`, בלי אייקון ובלי רקע:
`ידני · 29.09` או `בלינק · 29.09`, והמשפט המלא ב-Tooltip. **רק שדה שמישהו באמת
שינה** מקבל אותה — שדה שאיש לא נגע בו פשוט אין לו שורה, וכך הכרטיס לא מתמלא
בסימונים.

### שורות שמופיעות רק כשיש מה לומר (29/09/2026)

התור גדל משלושה שדות לשישה (`owner_name`, `owner_phone`, `owner_email`,
`tenant_name`, `tenant_phone`, `tenant_email`), אבל **הכרטיס לא גדל איתו**:
"שם שוכר", "מייל בעלים" ו"מייל שוכר" מצוירות רק כשיש **ערך, הצעה פתוחה או
חותמת מקור**. לרוב הדירות אין שוכר, ולכן שורה ריקה קבועה הייתה עלות בלי תועלת.
ארבע השורות הוותיקות (מספר דירה, בעל הדירה, שני הטלפונים) נשארות תמיד.

כתובת מייל היא `<a href="mailto:…">` עם `dir="ltr"` וקו תחתון ב-hover — קריאה
בלבד; עריכה נעשית ברשימת הדיירים. כיוון הערך בתג ובפאנל נקבע מטבלה אחת
משותפת (`SUGGESTION_FIELD_IS_NUMERIC`): טלפונים וכתובות LTR, שמות בכיוון הדף.

---

## 37. תקלות מפורטל הדיירים במודול התקלות (03/10/2026, כרטיס דייר וקנבן לפי שלב טיפול — שלב ג׳)

תקלה שבעל דירה פתח ב-`/portal/report` היא שורה רגילה של `issues` (`source='portal'`) — אותה טבלה,
אותו קנבן, אותו פאנל עריכה (`IssueFormPanel`, Sheet לפי §12). הכותרת שלה: **"דיווח דייר · <מיקום>"**.
הרכיבים ב-`components/issues/IssueReporter.tsx`:

- **סימון "דיווח דייר"** (`ResidentReportStrip` + `RESIDENT_REPORT_ACCENT`) — מחליף את התגית הקטנה בצוות.
  טון **violet** של §2 (אותה משפחה של המסנן "מדיירים"), אייקון `Megaphone`, הטקסט
  "דיווח דייר · <שם> · דירה <מספר> · <תפקיד>" (התפקיד — בעלים / שוכר / מפעיל — מ-03/10/2026; מדווח לא
  מזוהה: "דיווח דייר · לא מזוהה"). **אין צבע חדש** — רק
  `violet-50/200/500/700` מהפלטה של Tailwind ש-§2 מתעד.
  - **כרטיס קנבן** (`variant="card"`): פס ברוחב הכרטיס מעל הכותרת — `border-b border-violet-200 bg-violet-50
    px-3.5 py-1.5 text-[12px] font-semibold text-violet-700`, אייקון `h-3.5`; והכרטיס כולו
    `border-s-[3px] border-s-violet-500` (גם ב-hover).
  - **שורת טבלה** (`variant="row"`): מתחת לכותרת — `rounded-md bg-violet-50 px-2 py-0.5 text-[12px] font-semibold
    text-violet-700`; ה-accent על התא הראשון (`border-s` של השורה ב-RTL). בכרטיס המובייל — על ה-`li`.
  - **ראש חלון התקלה** (`variant="panel"`): באנר ראשון בגוף הפאנל — `rounded-xl border border-violet-200 bg-violet-50
    px-4 py-3 text-sm font-bold text-violet-700` + accent.
- **בלוק "נפתח ע״י"** (`IssueReporterSection`) — `Section` §8 עם `Megaphone`, `iconTone="violet"` (בלי תגית
  ב-`headerSlot` — הבאנר מעליו נושא את הסימון); מיד אחרי הבאנר, לפני "פרטי התקלה", קריאה בלבד. `dl` בשורות
  label/value (כמו `MainDetailsCard`): `dt text-base font-medium text-muted-foreground`, `dd font-semibold text-slate-900`.
  שורות: שם · דירה · טלפון · מיקום · קומה / אזור · מספר קריאה. **הטלפון:** `<a href="tel:+972…">` בתצוגה ישראלית
  (`050-111-1112`, `font-num`, `text-brand`, `min-h-11`) + כפתור העתקה 44px עם Tooltip — **רק** ל-`contacts:view`
  (`canSeeReporterPhone`); בלי ההרשאה השורה לא קיימת והערך לא נשלח ב-API. מדווח לא מזוהה + `contacts:view`:
  שורת השם "לא מזוהה — טלפון 052-…".
- **הקנבן — ארבע עמודות לפי שלב טיפול** (`lib/issues/board.ts`, מימין לשמאל): ממתין לשיוך (`amber-500`) ·
  לטיפול היום (`rose-500`) · בטיפול (`blue-500`) · בוצע (`emerald-500`) — אותה מסגרת עמודה ואותו כרטיס כמו קודם.
  **לוח ידני (מ-04/10/2026):** כרטיס חדש נכנס לראש העמודה שהכלל נותן לו (שיוך + `due_date`, "היום" לפי
  Asia/Jerusalem), ומשם רק גרירה מזיזה אותו (`issues.board_column`); הסדר בעמודה = `sort_order`. בכרטיס: תגית הדחיפות כמו קודם;
  **"באיחור X ימים"** (`rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700`) לתאריך שעבר;
  **צ'יפ תאריך** (`rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700` + `CalendarDays h-3`,
  "05/10 · 10:00") לכל כרטיס עם תאריך שאינו באיחור ("באיחור" — בעמודת "לטיפול היום" בלבד, כמו קודם).
  **גרירה:** לכל עמודה ולכל מיקום, כולל בתוך העמודה; הכרטיס נוחת בדיוק במקום השחרור ולא משתנה בו שום שדה
  אחר. "בוצע" — סוגר את התקלה כמו קודם. בזמן גרירה: העמודה `border-blue-300 bg-blue-50/60` (כמו קודם), הכרטיס
  שמעליו ינחת `ring-2 ring-blue-300` (אותו סימון של לוח המשימות), ונחיתה בתחתית — פס `h-1 rounded-full bg-blue-300`
  מתחת לכרטיס האחרון; שחרור במקום הנוכחי — בלי סימון. גרירה לא פותחת את חלון התקלה; לחיצה פותחת.
  **לוח ידני לגמרי** (אושר ע״י רונן 04/10/2026): כרטיס לא משנה עמודה לבד — לא בחצות, לא בשיוך מטפל, לא בשינוי תאריך.
- **שורת יוצר בתחתית הכרטיס (06/10/2026, הורחבה 07/10)** — רכיב אחד, `components/shared/CreatedByLine.tsx`,
  בשלושה כרטיסים: קנבן התקלות (האלמנט האחרון, אחרי המטפלים), **קנבן המשימות** (השורה האחרונה — מתחת למטפלים
  ולרצועת המחזוריות) ו**מסך העובד** ב-`/issues` (מתחת לכפתור הפעולה, `mt-4` כמו שכניו בכרטיס). `border-t
  border-slate-200 pt-2 text-xs text-muted-foreground` (+ `self-stretch` בקנבנים), הטקסט "נוצר ע״י <שם> · 04/10/2026
  22:13" — התאריך והשעה בשעון ישראל (`formatStamp(created_at, '/')`), עטופים `dir="ltr" font-num tabular-nums
  whitespace-nowrap` (07/10: בכרטיס צר התאריך והשעה לא נשברים לשתי שורות — החותמת יורדת שורה כיחידה אחת). השם =
  `created_by_name` של השורה (`issues` / `tasks`; snapshot מרגע היצירה; בדיווח דייר — שם המדווח). שורה בלי יוצר —
  תאריך ושעה בלבד. תצוגות הטבלה — בלי השורה.
- **מגע (04/10/2026)** — אותו לוח, אותו סימון נחיתה, אותו endpoint; רק בעלי `issues:edit` (בלי ההרשאה — אין גרירה ואין
  "העבר אל…"):
  - **לחיצה ארוכה** (~500ms, סבילות ~10px) מרימה את הכרטיס: `relative z-30 scale-[1.02]` + ה-shadow של hover הקיים
    (`shadow-[0_10px_22px_-8px_rgba(15,23,42,0.18)]`), `transition-none`, והכרטיס עוקב אחרי האצבע; רטט קצר (`vibrate`)
    איפה שנתמך. תנועה לפני ה-500ms = גלילה רגילה; לחיצה קצרה = פתיחת החלון. ליד קצה אזור הגלילה הלוח נגלל לבד.
    הכרטיסים `select-none [-webkit-touch-callout:none]` (בלי בחירת טקסט ו-callout בלחיצה ארוכה).
  - **מ-768px (טאבלט ומעלה):** הגרירה עוברת בין עמודות ובתוכן, כמו בעכבר.
  - **מתחת ל-768px (טלפון):** הגרירה מסדרת רק בתוך העמודה של הכרטיס (הכרטיס זז אנכית בלבד). לעמודה אחרת — כפתור
    **"העבר אל…"** בכל כרטיס (`IssueMoveToMenu`, `md:hidden`): אייקון `ArrowLeftRight h-4 w-4`, אזור לחיצה `h-11 w-11`
    (`-my-2` כדי לא להגביה את שורת הכותרת), `rounded-lg text-slate-500 hover:bg-slate-100`, ליד תגית הדחיפות. פותח
    `Popover` (`PopoverContent w-56 p-2`, כמו רשימת הקבצים של §שקיפות): כותרת "העבר אל…" `px-3 pt-1 pb-1 text-xs
    font-semibold text-slate-400`, ושורה לכל אחת משלוש העמודות האחרות — `min-h-11 rounded-lg px-3 py-2 text-sm
    font-medium text-slate-700 hover:bg-slate-50` עם נקודת הצבע של העמודה (`h-2.5 w-2.5 rounded-full`). בחירה →
    הכרטיס בראש העמודה; "בוצע" → סגירה כמו גרירה ל"בוצע". הכפתור והתפריט לא פותחים את חלון התקלה.
- **מסננים** בסרגל `/issues` — כפתורי toggle בגובה ה-Selects (`h-10 rounded-lg border px-3 text-sm
  font-medium`, `aria-pressed`): "מדיירים" (`Megaphone`, פעיל `border-violet-200 bg-violet-50 text-violet-700`) — בשתי
  התצוגות; "ממתין לשיוך" (`UserX`, פעיל `border-amber-200 bg-amber-50 text-amber-700`) ו"לטיפול היום"
  (`CalendarClock`, פעיל `border-rose-200 bg-rose-50 text-rose-700`) — **בטבלה בלבד** (בקנבן הן עמודות);
  כבוי `border-slate-200 bg-white text-slate-600`.
- **מסך העובד** (`worker-issue-detail` / `worker-issues-view`) — לא השתנה: המיקום כפי שהדייר כתב בשורת `MapPin`,
  והתגית הקטנה "פורטל דיירים" (`PortalSourceTag`, soft pill §10 `bg-violet-100 text-violet-600`) + שם + דירה
  (`IssueSourceLine`). בלי טלפון.

---

## 38. פורטל לפי תפקיד (03/10/2026; פושט 17/10/2026 — "פישוט גישת פורטל"; כותרת
    צומצמה לברכה בלבד 17/10/2026 — "כותרת הפורטל — ברכה בלבד")

כל הרכיבים מהפלטה הקיימת — **אין צבע ואין טוקן חדשים**.

- **פורטל — כותרת:** שורה אחת בלבד, "שלום, {שם פרטי}" — `firstName()` על השם מהזהות האחידה
  (`lib/portal/identity.ts`, אותו שם שמוצג בכל הפורטל), קוסמטי בלבד ולא מגביל אף גישה. אין שם,
  שם ריק, או שם של חברה/תאגיד (`isCompanyName` — מתחיל ב"חברת" או מכיל "בע\"מ" על כל איותיו) →
  **"שלום"** בלבד, בלי מילה ראשונה ובלי תפקיד נטען; אין שם → גם באווטאר `AccountIcon` במקום
  ראשי תיבות. **אין יותר שורה שנייה** — "דירה 1210 · בעלים" / "דירות 520, 1001 · בעלים · שוכר"
  (שהיו שם עד 17/10/2026) הוסרו: ברשימת דירות ארוכה השורה הזו דחקה את שם הבניין והטאבים. הרשימה
  לא אבדה — "החשבון שלי" (`PortalAccountView`) כבר מציגה בלוק לכל דירה עם תגית תפקיד משלו,
  בלי תלות בשורה הזו. `.me .nm` עם `white-space:nowrap` + `overflow:hidden` + `text-overflow:ellipsis`
  + `max-width:160px` (`portal.css`) — הדרך היחידה שנותרה לטקסט הקצר הזה להיות ארוך מדי היא שם
  פרטי חריג, לא מספר הדירות.
- **"החשבון שלי" — תגית תפקיד:** `.tag.t-gray` הקיימת (`data-role`), ליד "דירה N" בכותרת כל בלוק
  (`.acc-block > h2` — `flex items-center gap 10px`), ובדירה יחידה — בסוף שורת המשנה (`.acc-sub`, flex
  עם gap 8px).
- **כרטיס הדירה, "טלפון ← דירות בפורטל":** צ׳יפ תפקיד `rounded-full bg-blue-50 px-2 py-0.5 text-[11px]
  font-medium text-blue-700` ליד השם; המקור לפי תפקיד ("רשומת השוכר", "איש קשר — מפעיל").

**הוסר ב-17/10/2026 ("פישוט גישת פורטל", ראה Decisions Log):** מסך "זהויות פורטל"
(`PortalIdentitiesSection`, לשעבר `/admin/portal-blocked`), חלונות "אדם אחד"
(`IdentityApprovalPanel`) ו"ערוך שם" (`EditIdentityNameDialog`), ואזהרת ההזנה "אותו אדם?"
(`PhoneEntryDialog`) על כרטיס הדירה / פאנל החייב / אישור הצעות בלינק. כל טלפון עם קישור roster
פעיל (owner/tenant/operator) נכנס לפורטל אוטומטית וללא שלב אישור, גם כשלדירות שלו שמות שונים.

**הוסר ב-17/10/2026 ("כותרת הפורטל — ברכה בלבד", ראה Decisions Log):** שורת הדירות/התפקידים
בכותרת הפורטל עצמה (לא ב"החשבון שלי" — ראה למעלה) ו-`rolesLabel` כקריאה בקוד הייצור (נשאר
כפונקציה נבדקת ב-`lib/portal/identity.ts`, ללא קורא ייצור כרגע).


---

## 39. ניטור שגיאות — Sentry (07/10/2026)

אין כאן רכיב UI חדש. הסעיף קיים כי מסך השגיאה הכללי (`src/app/global-error.tsx`, "משהו השתבש")
ושגיאות השרת נשענים על Sentry, ומי שנוגע בהם צריך לדעת מה פעיל ואיך מפעילים. פירוט מלא, כולל אימות:
`docs/monitoring.md`.

- **שרת ו-edge — מופעלים בזמן ריצה.** `SENTRY_DSN` נקרא מ-`/etc/billing/billing.env` בכל עלייה של
  השירות (`sentryRuntimeOptions(process.env)`, `src/lib/sentry-options.ts`). **`sudo systemctl restart
  billing.service` מספיק כדי להפעיל או לכבות** — בלי build ובלי deploy. ב-journal מופיעה שורה אחת בכל
  עלייה: `Sentry initialized` או `Sentry disabled (no DSN)`. ה-DSN עצמו לא נרשם.
- **דפדפן — נקבע בזמן build, וכבוי בפרודקשן.** לדפדפן אין `process.env`, ולכן `instrumentation-client.ts`
  קורא את `SENTRY_CLIENT_DSN` שה-`env` של `next.config.ts` מטמיע מסביבת ה-build. ה-DSN נמצא רק ב-
  `billing.env`, ולכן ה-build לא רואה אותו. המשמעות ל-UI: הטקסט "השגיאה דווחה" במסך השגיאה הכללי לא
  מגובה היום בדיווח מהדפדפן. הפעלת Sentry בדפדפן היא החלטה נפרדת.
- **כלל לקוד חדש:** לא להוסיף ל-`env` שב-`next.config.ts` משתנה שהשרת קורא. `env` מטמיע את הערך גם
  בקוד השרת, ו-build בלי הערך מוחק את הקוד שתלוי בו (כך נעלם בלוק ה-init עד 07/10/2026). השומרים:
  `tests/sentry-runtime.test.ts` ו-`npm run check:sentry-build` (ב-CI, אחרי ה-build).

---

## 40. עדכוני תלויות — Renovate (07/10/2026)

אין כאן רכיב UI. הסעיף קיים כי עדכון של ספריית UI יכול לשנות את המראה גם כשאף שורה בקוד שלנו לא השתנתה,
וה-CI לא תופס שינוי ויזואלי.

- **מ-07/10/2026 עדכוני התלויות מגיעים כ-PRs של Renovate** (`renovate.json`): פעם בשבוע, ראשון לפנות בוקר
  (שעון ישראל). PR מקובץ אחד לכל ה-minor/patch, PR נפרד לכל major, רענון lockfile שבועי, תווית `dependencies`.
  עדכוני אבטחה נפתחים מיד. **אין automerge** — כל PR ממוזג ידנית.
- **לפני מיזוג PR שנוגע בספריית UI** (`shadcn`, `tailwindcss`, `tw-animate-css`, `tailwind-merge`,
  `@base-ui/react`, `lucide-react`, `recharts`, `sonner`) — בדיקה ויזואלית מול המסמך הזה. `globals.css`
  מייבא את `shadcn/tailwind.css`, ושדרוג minor של `shadcn` (4.4.0 → 4.21.1) כבר הוסיף פעם כללי CSS
  גלובליים ונדחה (04/10/2026).

### מצב תחזוקה שוטפת — הבדיקה הוויזואלית בקבוצת ה-non-major (07/10/2026)

מ-07/10/2026 billing במצב תחזוקה שוטפת: אין פיצ'ר פתוח, ושינויים בקוד מגיעים בעיקר מ-PRs של Renovate (סעיף 40
למעלה). ה-PR המקובץ של ה-minor/patch נפתח בראשון לפנות בוקר, ובראשון 11/10/2026 הוא צפוי לכלול את
`shadcn` 4.4.0 → 4.21.x. **לפני מיזוג PR כזה:**

1. **diff של ה-CSS ש-`globals.css` מייבא** (`shadcn/tailwind.css` = `dist/tailwind.css` בחבילה), בתיקיית עבודה
   מחוץ לריפו: `npm pack shadcn@<ישן> shadcn@<חדש>` ואז `diff` בין שני ה-`package/dist/tailwind.css`. מסווגים כל
   בלוק עליון: `@utility` / `@custom-variant` / `@theme inline` נכנסים ל-CSS רק כשמחלקה משתמשת בהם; `@property`
   וכלל לא משוכב (`.x {…}` מחוץ ל-`@utility`) — גלובליים.
2. **חיפוש בקוד של כל שם מחלקה חדש** (`grep -rn` ב-`src`). שם שכבר בשימוש אצלנו = התנגשות.
   **המדידה של 07/10/2026 (4.4.0 → 4.21.4):** +542 שורות — 24 `@utility` (`no-scrollbar`, `scroll-fade-*`,
   `shimmer-*`), 8 `@property` (`--scroll-fade-*`), שני בלוקי `@theme inline` נוספים וכלל לא משוכב אחד
   (`@media (prefers-reduced-motion) { .shimmer {…} }`). **אף אחד מהשמות לא בשימוש ב-`src`.** הצפי: אין שינוי
   נראה — אבל זה צפי, לא בדיקה.
3. **צילומי לפני/אחרי** של build של ענף ה-PR ב-sandbox (לא בתיקיית הפרודקשן) מול הפרודקשן: `/login`,
   `/dashboard` (KPI + טבלה), פאנל צד (`Sheet`) עם `Field`/`Select`, `/portal`, `/finance?view=resident`.
   הצילומים רק ב-`/var/billing-proof/renovate-<תאריך>/` (כלל ברזל 13).
4. **הבדל נראה כלשהו — לא ממזגים.** מדווחים לרונן עם הצילומים; ההחלטה שלו.

## 41. תקלות ומשימות — שני מסכים, עיצוב משותף (12/10/2026)

`/issues` ו-`/tasks` — שני מסכים נפרדים (ישויות נפרדות, אפס ערבוב נתונים; Decisions Log 12/10/2026
"עיצוב משותף, ישויות נפרדות" מבטל את האיחוד ל-`/work` מ-11/10/2026) שחולקים קומפוננטה אחת
(`WorkEntityScreen`) ועיצוב אחד — **שכפול פיקסל-מדויק של `ref/issues-board.html`** (צילומים:
`ref/issues-board.png` קנבן, `ref/issues-board-list.png` רשימה). הרפרנס גובר; הטוקנים שלו שונים
ממוסכמות ה-Tailwind הרגילות של הפרויקט (§2) בכוונה — **חריג מוצהר**.

**צבע הכרטיס/השורה שייך לדחיפות בלבד — אין צ'יפ סטטוס ואין תגית סוג (תקלה/משימה) על הכרטיס בכלל.**
סגירה היא פעולת hover יחידה ("סמן כבוצע"), לא קידום צ'יפ.

| דחיפות | כרטיס/שורה | hover |
|---|---|---|
| דחופה (`urgent`) | מסגרת `#F8D2D3` + רקע `#FFF6F6` | `#FFEEEE` |
| גבוהה (`high`) | מסגרת `#FBE4B5` + רקע `#FFFBEE` | `#FFF6DC` |
| רגילה (`normal`) | כרטיס לבן רגיל (`border-line`) | `row-hover` (טוקן הקיים) |

- **ידית גרירה + קו הפרדה** — עמודת נקודות אפורות (`radial-gradient`, `#C9CEDB`) בצד ימין + קו 1px
  `rgba(20,28,50,.08)`, ב-15px מהקצה בכרטיס (46px גובה) וב-13px ברשימה (28px גובה) — מחוץ ל-Tailwind
  utilities (desenho radial), ולכן שתי מחלקות `@layer utilities` קטנות ב-`src/app/styles/work-items.css`
  (`.wb-handle`/`.wb-handle-row`), לא inline ולא קובץ מחוץ ל-layer (כלל 1, dev-discipline).
- **"חדש"** — פריט שנוצר בתוך 24 שעות וטרם שויך (ראשי): `bg-brand text-white`.
- **"תקוע"** (`blocked`) — `bg-red-100 text-red-700`, עם הסיבה אם קיימת. פעולת hover ייעודית
  ("סמן כתקוע") — **חריג מוצהר מעבר לרפרנס**: ללוח המקור אין את התגית הזו, ונשארה כי לפאנל המלא
  אין שדה "תקוע" — זו הדרך היחידה להפוך אותה דלוקה.
- **מקור דייר** — ירוק `#0C7A37` (לא `teal`), "נוצר ע״י דייר — דירה X" בשורת התחתית; לא תגית נפרדת.
- **מחזורית** (משימות בלבד) — תגית אפורה `bg-line-soft text-ink-2`; מושהית מוסיפה "· מושהה" לאותה
  תגית. **"פעיל/מושהה"** בטאב "מחזוריות" עצמו הוא `Switch`.
- **אווטאר שיוך** — צבע קבוע לפי hash של ה-id (`avatarColorFor`, פלטת 7 צבעים), לא `bg-blue-100`
  אחיד — כל עובד מקבל צבע עקבי בלוח, ברשימה ובערימת האווטרים. ספק = `#16A34A` קבוע.
  **ערימת שיוך מרובה** (`AssigneeAvatarStack`, חריג מוצהר מעבר לרפרנס) — 21px, חפיפה -7px, border
  לבן 2px, tooltip שמות; המשויך הראשי מוצג בנפרד (שם/אווטאר), הערימה = שאר המשויכים בלבד.
- **הלוח (`WorkItemsBoard`) — lanes לפי שיוך ראשי, לא לפי סטטוס.** עמודה לכל עובד (`#EEF0F7`, רדיוס
  14px, רוחב 255px) + עמודת "ספקים" אחת (ברירת מחדל: רק כשיש לה פריט פתוח, בקצה הלוח — כמו עובד; ניתנת
  לקיבוע תמיד-מוצגת או הסתרה-תמיד, גם ריקה, דרך "התאמת לוח" — 14/10/2026, ראה למטה). רצועת "ממתינים לשיבוץ" — **block** (19/10/2026): שורת כותרת (`UserPlus` 16px +
  "ממתינים לשיבוץ" 14px/700 `#945700` + מונה pill לבן + תג "N דחופות" `#B01B20` על `#FEEFEF`, מסגרת
  `#F8D2D3`, `whitespace-nowrap`) ומתחתיה שורת הכרטיסים ברוחב מלא (`flex-wrap gap-[9px]`); מסגרת
  מקווקוות `#FBE4B5` רקע `#FFFDF6` רדיוס 14 padding `12px 16px 14px`; כרטיס ממתין לפי דחיפות. גרירה פעילה
  מעל עמודה/רצועה: `ring-2 ring-brand/40`. קטע "נסגרו לאחרונה (7 ימים)" בתחתית עמודה — מכווץ כברירת
  מחדל, הכרטיסים בתוכו ב-`opacity-70`.
  **גובה הלוח — 80vh קבוע (19/10/2026, `ref/Kanva-issue`; מחליף את חריג 13/10 "ממלא את שאר ה-viewport"):**
  קונטיינר העמודות (`data-board-lanes`) הוא `h-[80vh] flex-none items-stretch overflow-x-auto pb-2.5`
  (לא `flex-1`, לא `calc`, ללא מדידה ב-JS); עמודה בלי גובה משלה — `min-h-[340px]` והיא נמתחת מה-stretch;
  גוף העמודה (`wb-cbody`) `overflow-y-auto`, scrollbar 8px עם thumb `#D9DDEA` מעוגל
  (`src/app/styles/work-items.css`). הגלילה פנימית בעמודה; הדף עצמו יכול להיגלל (הלוח + מה שמעליו
  גבוהים מ-viewport) — האינווריאנט הקודם "הדף לא נגלל במצב לוח" בוטל במכוון. נעול ב-
  `e2e/kanban-board-update.spec.ts` + `e2e/work-items-board-order.spec.ts`.
  **כפתור "+" בכותרת כל עמודה (19/10/2026):** 26×26, רדיוס 7, אייקון plus 15px stroke 2.2 `#8A92A6`; hover
  רקע לבן + `#3D5AFE` + צל `0 1px 3px rgba(20,28,50,.08)`; ב-RTL מימין למונה (אווטאר → שם → + → מונה);
  tooltip "הוסף משימה/תקלה ל{שם}"; קיים גם בעמודה ריקה ובעמודת הספקים. לחיצה פותחת את טופס היצירה של המסך
  עם האחראי ממולא **ונעול** (עמודת עובד: שני הבוררים נעולים; עמודת ספקים: נעול רק בורר העובדים, בחירת הספק
  פתוחה) — `BoardLaneTarget`, `AssigneeSplitFields.lockedKinds`. הפריט נוצר ישירות בעמודה כי יצירה עם
  אחראי יחיד כותבת גם את האחראי הראשי (Decisions Log 19/10/2026).
  **"התאמת לוח" (decision 2; הורחב 14/10/2026 — "התאמת לוח — ספקים + בחירה מפורשת גוברת"):** כפתור
  בסרגל (רק בתצוגת קנבן, `lg`+) פותח פופאובר (`BoardOrderPopover`, לא Sheet — זו העדפת תצוגה אישית,
  לא עריכת ישות) עם רשימת העובדים בסקופ **ועוד שורה אחת קבועה — "ספקים"** (מפתח מיוחד,
  `SUPPLIERS_LANE_ID`, לא uuid של עובד), כל שורה עם תיבת סימון להצגה/הסתרה וגרירה לסדר (native drag,
  דסקטופ בלבד — אותה אריתמטיקה כמו גרירת כרטיס). **כלל אחיד לכל השורות, עובד או ספקים כאחד — בחירה
  מפורשת גוברת על ברירת המחדל:** עמודה שסומנה ב"התאמת לוח" מוצגת תמיד, גם ריקה; עמודה שהוסרה —
  מוסתרת תמיד, גם עם פריטים פתוחים; עמודה ללא שום העדפה שמורה — ברירת המחדל הקיימת: רק עם פריט פתוח
  בסקופ הצופה, עובדים לפי מספר פתוחות יורד ואז א"ב, ספקים בקצה (`src/lib/workItems/boardOrder.ts`,
  `defaultBoardLaneOrder`/`effectiveBoardLaneIds`). גרירת כותרת עמודה (ידית = הכותרת עצמה, לא
  הכרטיסים) משנה את הסדר השמור מיידית, כולל מיקום עמודת "ספקים" — ערוץ גרירה נפרד מגרירת כרטיסים
  (`data-lane-handle`, MIME type משלו), כדי שגרירת כרטיס לא תזוז עמודות ולהפך. **"ממתינים לשיבוץ"**
  אינה שורה בפופאובר (ציר נפרד מרשימת הלוח) ו**אינה מוצגת כלל כשהיא ריקה** (19/10/2026,
  `ref/Kanva-issue`; מחליף את "תמיד מוצגת" מ-14/10) — חוזרת מעצמה (poll/refocus/יצירה) ברגע שיש פריט
  ללא שיוך. נשמר
  פר-משתמש ופר-מודול (`public.user_work_board_order` — `employee_ids` הוא `text[]`, לא `uuid[]`, כדי
  שיוכל להכיל גם את מחרוזת ה-sentinel `'suppliers'` לצד uuid-ים אמיתיים). **גרירת כרטיס לעמודת "ספקים"
  עצמה** (לא הכותרת — שיוך הכרטיס) **נשארה כפי שהייתה** — שולחת `assignee:null` (מבטלת שיוך), לא
  בוחרת ספק ספציפי ולא נדחית; זה לא תוקן (Decisions Log 12/10/2026 ו-14/10/2026).
- **הרשימה (`WorkListTable`, מתג `.vt`/תצוגת מובייל)** — grid `1fr/230px/200px` (כותרת/נוצר/אחראי),
  פריטים ללא שיוך בראש עם כפתור מקווקו "+ ללא שיוך", הרחבה בלחיצה (תיאור + צ'יפ מיקום/דחיפות +
  thumbnails 74px לתמונות תקלה), שברון מסתובב 180°. **ידית הגרירה פעילה (13/10/2026, decision 6):**
  עכבר — native HTML5 drag; מגע — לחיצה ארוכה (~500ms), אותו `useLongPressDrag` כמו רשימת התזכורות.
  גרירה בתוך אותה קבוצת שיוך+דחיפות בלבד (אותו endpoint כמו הלוח, `PATCH .../move`) — שחרור מחוץ
  לטווח נדחה בשרת ולא מתעדכן אופטימית, כך שהכרטיס "קופץ בחזרה" למקומו בלי קוד נוסף. קליק נשאר קליק
  (הרחבת שורה) — גרירה לעולם לא פותחת/מרחיבה.
- **אסור**: gradients זוהרים, אימוג'ים, אייקונים שאינם lucide — עקבי עם כלל הפרויקט.

קבצי מקור: `src/lib/constants/workItems.ts` (מקור-האמת היחיד לקבועי הצבע של המודול — אין כפילות
inline), `src/app/styles/work-items.css`, `src/components/work-items/*`.

---

## 42. רכש — בקשות להצעת מחיר והזמנות רכש (21/10/2026)

`/purchasing` — שני מסמכים (בקשה להצעת מחיר, הזמנת רכש) בשני טאבים; כל מסך עבודה נבנה מקומפוננטות הפאנל
המשותפות (`Section`, `Field`, `PanelFooter`) ולפי §6/§8/§9/§12 — **ללא ref/ ייעודי וללא חריגי עיצוב**
(חוץ מהמפורט בסוף). מודול `purchasing` = סופר אדמין בלבד (§25).

- **רשימה (עיצוב מחדש 27/10/2026):** כותרת `text-2xl font-extrabold` + שורת תיאור (`text-sm text-muted-foreground`);
  בקצה ה-end: אייקון הגדרות (`<Button variant="outline" size="icon">`, `Settings`, פותח את פאנל "נייר מכתבים" — לא טאב
  בהגדרות הכלליות) וכפתור "בקשה חדשה"/"הזמנה חדשה" — `<Button>` ראשי של המערכת השטוחה (§ כפתורים), **לא**
  `bg-blue-600`. טאבים (`role="tablist"`, `border-b-2` מותג לפעיל, `cursor-pointer`) עם מונה pill
  (`bg-blue-100 text-blue-700` בפעיל, `bg-slate-100 text-slate-600` בלא-פעיל) — **סך הטאב**, לא השורות המסוננות.
  **שורת סינון** (`ListFilters`, בשני הטאבים, המצב משותף ביניהם): חיפוש לפי ספק / נושא / מספר (§6 "Clearable
  search input") + טווח תאריכי המסמך — כפתור "מתאריך — עד תאריך" (אייקון `Calendar`) שפותח את `DateRangePicker`
  (חריג מוצהר מ-§6, ראו "חריגים מוצהרים" — פופאובר בדסקטופ, ובטלפון אותו פופאובר ב-`layout="stacked"` עם דריסת CSS לטלפון), ולצדו כפתור `X` לניקוי הטווח
  (`data-filter-range-clear`, 44×44, רק כשיש טווח). **טבלה** (`DocumentsTable`): כרטיס `relative overflow-x-auto rounded-xl border-line`
  (`min-w-[900px]` בקשה, `min-w-[820px]` הזמנה (12/11/2026, אחרי תפריט הרייל: הכרטיס ~918px ב-1280, ~904px עם פס גלילה קלאסי — ראו §9 "טבלה בתוך כרטיס גולל"); pill ההצעות `whitespace-nowrap`), כותרות `bg-slate-50 text-sm font-semibold text-slate-500`, תאים
  `px-4 py-5`; מיון: טיוטות ראשונות, אחריהן מספר יורד. **בקשה:** מספר · תאריך (`dir="ltr"`) · נושא (שורה שנייה:
  הספקים הנמענים, מופרדים ב-" · ") · יעד להגשה (+ pill "נסגרה") · הצעות · זוכה (או "—") · פעולות. **pill ההצעות**
  "X מתוך Y" — Y = הספקים שנשלח אליהם (לא פחות מ-X): `emerald` כשכולם הגישו (Y>0), `slate` כשאין אף הצעה, `amber`
  כשחלקי; **נקודת `bg-brand` לידו = יש הצעה שטרם נצפתה** (נעלמת כשפותחים את הבקשה). **הזמנה:** מספר · תאריך · ספק ·
  תיאור · סה"כ לתשלום (`dir="ltr"`, `₪1,250.00`) · פעולות. **פעולות בשורה** (`RowActions`, 44×44, `text-slate-400`):
  הורדה · הדפסה · שליחה · מפריד דק · מחיקה, כל אחד עם `Tooltip` (§5 "Icon buttons"); בבקשה עם כמה ספקים הורדה/הדפסה
  פותחות תפריט ספקים (Popover). **מחיקה** תמיד דרך `AlertDialog` (§12, `DeleteDocumentDialog`): טיוטה — לצמיתות;
  מסמך שהופק — נסגר, המספר לא ישוחזר, ובבקשה הקישורים האישיים לספקים מפסיקים לעבוד. שורה לחיצה (`tabIndex=0`,
  Enter/Space) פותחת את פאנל הפירוט; שורת טיוטה: ראו "תצוגה מקדימה וטיוטה".
- **אינווריאנט טלפון — הטבלה לא מזיזה את העמוד (27/10/2026):** כרטיס הטבלה חייב להיות `relative`. צאצא
  `position:absolute` (למשל `sr-only`) שאב-ההפניה הממוקם שלו אינו הכרטיס **בורח** מחיתוך ה-`overflow-x-auto`; ב-Chrome
  לאנדרואיד ה-layout viewport מתרחב אז לרוחב הטבלה והעמוד כולו "בורח" הצידה (מסך לבן, שחזור: 360/390, `isMobile`).
  לכן אין `sr-only` בתוך הטבלה (כותרת "פעולות" גלויה), והבדיקה `e2e/purchasing-list.spec.ts` ("phone 360/390") בודקת
  בהקשר `isMobile` ש-`window.innerWidth` נשאר רוחב המסך וש-`scrollWidth` לא עולה על `clientWidth` — בשני הטאבים.
- **כל יצירה/עריכה — Sheet `side="left"`** (§12, אותו סולם רוחב): `CompanySheet` (אשף חד-פעמי + עריכה),
  `DocumentFormSheet` (בקשה/הזמנה — טופס אחד, ראו "הטופס"), `SendSheet` (שליחה). אין "הצעה מחוץ למערכת" (הוסר
  22/10/2026). פאנל
  הפירוט (`DocumentDetailSheet`) הוא Sheet קריאה עם פעולות; מחיקה = `window.confirm` (תקדים
  `/decisions`). **Sheet-בתוך-Sheet:** כשפאנל בן פתוח, Escape/backdrop שייכים לו בלבד
  (`onOpenChange` של האב מתעלם) — אחרת מקש אחד סוגר את שניהם.
- **הטופס (`DocumentFormSheet`, 22/10/2026) — זהה לדוגמת "יצירת הזמנת רכש" של Invoice Maven, ושום דבר מעבר.**
  אותו טופס לבקשה ולהזמנה, בסדר: כותרת Sheet "<מסמך> מספר N" (`data-form-heading`; N = המספר הבא בפועל,
  `data-doc-number`; במסמך הראשון מכל סדרה `Input` "מספר התחלתי" בתוך הכותרת, `bg-white/10`) → "פרטי המסמך":
  תאריך מסמך * (`type=date`, `h-10`) · תאריך יעד להגשה * (בקשה בלבד) · **ספק * (`SupplierField`)** · תיאור →
  "פירוטים" (`LinesEditor`) → "הערות" (`Textarea`, מודפס בתחתית). **ספק:** `Input` אחד עם `listbox` מוחלט
  (פריטים `min-h-11`) לחיפוש ברשימה, או הקלדה חופשית; בחירה קובעת `supplierId`, עריכת הטקסט אחריה מאפסת אותה.
  ספק שהוקלד → מתחתיו `Field` טלפון / מייל / כתובת (לא חובה, נשמרים על המסמך בלבד). פוטר מותאם (לא `PanelFooter`,
  כי יש בו ארבע פעולות): מימין **ביטול** · **שמור טיוטה** (רק ביצירה), משמאל **תצוגה מקדימה** · **הפק את המסמך**
  (בעריכה: "שמור שינויים"); בטלפון הכפתורים נערמים (`flex-col-reverse`, `h-11`). **אסור להוסיף לטופס:** קבצים
  מצורפים, תגיות, פרטי בנק, הערות למייל, מחיר כולל/לא כולל מע"מ, מסמך ללא מע"מ, מטבע, הנחה, עיגול, מסמך באנגלית,
  הוספה מרובה, הגדרות מסמך.
- **שורות (`LinesEditor`):** פירוט · כמות (ברירת מחדל 1) · מחיר · סה"כ · מחיקה; כפתור "+ הוסף" (`h-11`); בלי מק"ט
  ובלי תקרה. grid `md:grid-cols-[…]`; **בטלפון כל שורה היא כרטיס** (`border border-line p-3`) עם תוויות גלויות.
  שדות `h-10`, מספרים `dir="ltr" tabular-nums`, מחיר/כמות `inputMode="decimal"`. מחיר בבקשה — אופציונלי, בהזמנה —
  חובה. השלמה אוטומטית של "פירוט" = `listbox` מוחלט מתחת לשדה (`role="option"`, פריטים `min-h-11`), debounce
  180ms, מהשורות שהוזנו בעבר. סיכום (`data-totals`, שלוש שורות בלבד): **סה"כ לפני מע"מ** · **מע"מ X%** ·
  **סה"כ לתשלום** מודגש — בכרטיס `max-w-xs` בקצה ה-end.
- **מספר ותאריך:** המספר הבא בפועל מוצג בכותרת (אין שדה "מספר" נפרד ואין "יוקצה בשמירה"); ההקצאה האטומית בשרת,
  ואם המספר נתפס בינתיים — toast "המספר N נתפס בינתיים — המסמך הופק כמספר M". תאריך המסמך ניתן לעריכה (ברירת מחדל: היום).
- **תצוגה מקדימה וטיוטה (22/10/2026):** תצוגה מקדימה = PDF של הטופס הנוכחי בלשונית חדשה, בלי לשמור ובלי לתפוס
  מספר (עובדת גם מטיוטה). **טיוטה נשמרת בשרת** (`status='draft'`, "שמור טיוטה" → `POST/PATCH …?mode=draft`) — לא
  תופסת מספר, מותרת עם מילוי חלקי (דורשת רק ספק / תיאור / שורה כלשהם), זמינה מכל מכשיר; **אין localStorage**. ברשימה
  של אותו טאב היא מופיעה **ראשונה**, עם pill `bg-amber-100 text-amber-800` "טיוטה" **במקום המספר**; לחיצה פותחת
  אותה ישר בטופס (לא בפאנל הפירוט) והכותרת מציגה את המספר שתקבל, עם "טיוטה שמורה — המספר יוקצה בהפקה"; כפתור
  הפח בקצה השורה (44×44, `confirm`) מוחק טיוטה לצמיתות. "הפק את המסמך" על טיוטה = `?mode=issue` (ולידציה מלאה +
  הקצאת המספר האטומית + חתימת המע"מ). לטיוטה אין PDF להורדה (409) ואי אפשר לשלוח אותה (409).
- **ספק שהוקלד ידנית — אותו טיפול כמו ספק מהרשימה (22/10/2026):** ב-`SendSheet` הוא שורה משלו בראש הרשימה
  (pill `bg-slate-100` "ספק שהוקלד", מייל/טלפון מהמסמך). בקשה: לינק אישי (שורת נמען עם `supplier_id` null ופרטי
  הספק), הגשה, השוואה (עמודה משלו), בחירה כזוכה → "פתח הזמנת רכש" עם אותם פרטים; הזמנה: ה-PDF למייל/WhatsApp לפי
  פרטי המסמך. מפתח הצד ב-API ובמסכים: uuid של ספק רשימה או `'manual'`. **ערוץ בלי פרט מושבת:** מייל חסר /
  טלפון חסר לספק הידני → `amber` "לספק … אין מייל על המסמך — הוסיפו בעריכת המסמך או בטלו את הערוץ" וכפתור "שלח"
  מושבת; גם ב-API כל ערוץ נכשל בנפרד עם הסיבה בעברית (לא 500). הספק לא נוסף ל-`suppliers` בשום שלב.
- **השוואה (`QuotesSection`):** טבלה — שורה לכל פריט, עמודה לכל ספק (מחיר ליחידה מודגש + סה"כ לשורה
  קטן), שורת "סה"כ (לפני מע"מ)" + "כולל מע"מ". **הזול ביותר:** תא עם `bg-emerald-100` + pill
  `bg-emerald-600 text-white`; הזול לפי שורה `bg-emerald-50`. הצעה בלי שורות — "סכום כולל, ללא שורות"
  בשורת הסה"כ בלבד. זוכה: `bg-violet-100 text-violet-700` + רצועה `border-violet-200 bg-violet-50` עם
  "נבחר ע״י … · תאריך" ו"פתח הזמנת רכש".
- **תיבות סימון בשורה לחיצה (`SendSheet` → `CheckRow`):** `div` ולא `label` — `<label>` סביב ה-`Checkbox`
  של Base UI הופך קליק אחד לשני toggle-ים (שורה שנראית "לא נבחרה"); הקליק על הקופסה עצמה/על ה-input
  הנסתר מתעלם בשורה.
- **דף הספק הציבורי (`/quote/<token>`):** מחוץ ל-`(app)` — בלי shell, בלי ניווט; `max-w-3xl`, כרטיסים
  `Card p-4`, כפתור ראשי `h-12` ברוחב מלא בטלפון. פריט = כרטיס עם שדה מחיר (`h-10`, `dir="ltr"`). אחרי תאריך
  היעד: באנר `amber` "נעול לעריכה" והשדות `disabled`. **חריגים מוצהרים:** (1) הדף הציבורי אינו מסך צוות — לא
  Sheet ולא `PanelFooter`; (2) טבלת הרשימה גוללת אופקית בטלפון (כמו `/decisions`) ולא הופכת לכרטיסים.
- **PDF (`src/lib/purchasing/pdf.ts`):** A4, jsPDF + Heebo 400 (`pdf-heebo.ts`) + **Heebo 700 אמיתי**
  (`pdf-heebo-bold.ts` — עד כה `bold` היה כינוי ל-400). RTL אמיתי: `bidi.ts` מסדר טקסט לוגי לסדר חזותי
  (מספרים/אנגלית/מייל נשארים קריאים, סוגריים הפוכים), ו-`doc.text(..., { isInputVisual: true,
  isOutputVisual: true })` — **חובה**, אחרת מנוע ה-bidi של jsPDF הופך את הספרות פעם שנייה. פריסה: שם החברה
  מודגש + כתובת/טל׳/ח.פ./אתר/מייל מימין, לוגו משמאל, קו; "לכבוד:" + ספק (מהרשימה או שהוקלד) מימין ותאריך
  משמאל; כותרת "… מספר N" + "מקור"; "הנדון" = התיאור (אם יש); טבלה בגוון מתחלף (בבקשה — עמודות מחיר/סה"כ
  וקופסת הסיכום רק כשהוזן מחיר); סיכומים בפינה השמאלית; הערות; "חתימה:" + החתימה הסרוקה.


- **פאנל המסמך — כפתורים וטאבים (22/10/2026):** הכפתורים יושבים **בכותרת הכהה** של הפאנל, מתחת לשם המסמך
  (אין יותר `footer`). שורה אחת, `justify-between`, `h-11`, עוטפת בטלפון. **ימין: "מחיקה" לבד** (`rose` שקוף
  על הרקע הכהה). **שמאל, מימין לשמאל: "צפייה ב-PDF" · "הורדת PDF" · "הדפס" · "עריכה" · "שליחה"** — "שליחה"
  הכי שמאלי והיחיד המלא (`bg-white text-blue-950`); האחרים `border-white/25 bg-white/5`. מסמך במצב טיוטה:
  שלושת כפתורי ה-PDF והשליחה מושבתים (`aria-disabled`/`disabled`) — לטיוטה אין PDF (בפועל טיוטה נפתחת בטופס,
  לא בפאנל). **הדפס** (`printPdf`, `src/lib/purchasing/printPdf.ts`): טוען את אותו PDF (אותו URL, same-origin —
  ה-CSP מתיר רק פריימים מאותו מקור, ולכן לא `blob:`) ב-`iframe` נסתר ומפעיל את חלון ההדפסה של הדפדפן — בלי הורדה
  ובלי טאב; ה-iframe מוסר ב-`afterprint`.
  **בטלפון** (`pointer: coarse` + `hover: none`) דפדפן לא מדפיס PDF מתוך iframe, ולכן ה-PDF נפתח בצופה של
  הדפדפן (`window.open` ישירות מהלחיצה) ומשם מדפיסים.
  **טאבים** מתחת לכפתורים, בתוך הכותרת (`role="tablist"`, `border-b-2` לבן לפעיל, `overflow-x-auto`, שורה אחת
  גם ב-390px): **"מסמך"** (ברירת מחדל: פרטים, שורות, סיכום, קבצים, ובבקשה — "ספקים והצעות" עם הלינקים האישיים) ·
  **"השוואת הצעות"** (בבקשה בלבד: ההשוואה, הרצועה "נבחר ע״י …" ו"פתח הזמנת רכש"; בלי הצעות — "עדיין לא
  התקבלו הצעות להשוואה.") · **"יומן שליחות"** (תמיד; ריק — "המסמך טרם נשלח."). כל מסמך נפתח על "מסמך".

---

## 43. בחירת שורות בטבלת החייבים — פס פעולות ועדכון סטטוס משפטי מרוכז (26/10/2026)

`DebtorsTable` (`/dashboard`, כל ששת הטאבים) — **עמודת תיבות סימון אחת ופס פעולות אחד** שמשרתים שתי פעולות
מרוכזות: שליחת WhatsApp ועדכון סטטוס משפטי. אין עמודה שנייה ואין פס שני.

- **העמודה** מוצגת למי שיש לו לפחות אחת מהפעולות: `whatsapp:edit` (שליחת WhatsApp) או `canBulkChangeLegalStatus`
  (`check.ts` — אדמין / סופר אדמין **לפי תפקיד**, לא מטריצה; מנהל שומר `status_management:edit` לשינוי דירה בודדת
  אבל לא רואה את הבאלק). תיבה בכל שורה (`aria-label="בחר דירה N"`), ותיבה בכותרת "בחר הכל" שבוחרת/מנקה את **כל השורות
  המוצגות בעמוד** (עד 50) — לא את כל תוצאות הסינון. במובייל אין כותרת טבלה, ולכן שורה נפרדת "בחר הכל (N)"
  (`rounded-xl border-line bg-surface-2`, `min-h-11`) מעל הכרטיסים. **הבחירה מתאפסת** בהחלפת עמוד, מיון, טאב ושדה חיפוש
  (מספר דירה / שם בעלים) — לעולם לא פועלים על שורות שהמסך כבר לא מציג.
- **הפס** (`DebtorsSelectionBar`, `role="region"`, `aria-label="פעולות על הדירות שנבחרו"`) — **מ-`md` ומעלה דביק בתחתית הטבלה**
  (`sticky bottom-3 z-30`), `rounded-xl border-brand-border bg-brand-soft p-3 shadow-soft-md`, מופיע רק כשיש שורה מסומנת.
  **בטלפון (מתחת ל-`md`) הוא קבוע לתחתית המסך** — ראה "הפס בטלפון" למטה.
  סדר (מימין לשמאל): "נבחרו N דירות" (`text-sm font-semibold text-brand-text`; אחת — "נבחרה דירה אחת") · בורר סטטוס ·
  "עדכן סטטוס" (primary) · "שליחת WhatsApp" (`approve`, רק עם `whatsapp:edit`) · "נקה בחירה" (`ghost`, בקצה — במובייל
  בשורה הראשונה ליד הספירה). כל בקרה 44px (כפתורים `size=default`, טריגר הבורר `h-11`); במובייל כל אחת בשורה משלה.
  **ריפוד שמאלי פיזי `pl-14`** — כפתור "עוזר אישי" (`AgentFab`) קבוע `fixed bottom-6 left-6` וגובל ב-80px מקצה המסך;
  בלי הריפוד הוא יושב על קצה הפס. ה-e2e מודד חפיפה (דסקטופ ומובייל). בדסקטופ הפס יושב בתוך תיבת הטבלה, ולכן **נראה כל זמן ששורה
  כלשהי מהטבלה על המסך** (ראשונה / אמצעית / אחרונה); מעל הטבלה, בלי שורה בתצוגה — אינו נראה, וזה מכוון.
- **הפס בטלפון (27/10/2026)** — מתחת ל-`md` (שם אין סרגל צד) הפס `fixed inset-x-0 bottom-0 z-40` ברוחב מלא: מעל התוכן ומתחת
  לכל דיאלוג (z-50), `border-t border-brand-border bg-brand-soft`, ריפוד `pt-4` + `pb-[max(1rem,env(safe-area-inset-bottom))]` +
  `pl/pr-[max(1rem,env(safe-area-inset-*))]`, צל כלפי מעלה `shadow-[0_-4px_16px_rgba(15,23,42,0.08)]` — דפוס הבאנר של §34, בלי
  אנימציית כניסה (הוא צריך להיות במקומו מיד). **למה לא sticky:** אלמנט sticky לא יכול לצאת מתיבת ההורה, כלומר לעולם לא עולה
  מעל הקצה העליון של הטבלה. בטלפון הפס גבוה (≈250px — כל בקרה בשורה משלה), ולכן כששורת "בחר הכל" הייתה בחלק התחתון של
  המסך הוא נדחק מתחת לקצה (למשל top 812, bottom 1052 במסך של 844) — מי שלא גלל לא ידע שהוא קיים. הפס מפרסם את הגובה האמיתי שלו
  כ-`--selection-bar-h` על `<html>` (ו-`ResizeObserver` מעדכן אותו), ורק כל עוד הוא על המסך: **(1)** שורש `DebtorsTable` מרפד
  את עצמו ב-`pb-[var(--selection-bar-h,0px)] md:pb-0`, כך שהכרטיס האחרון והדפדוף אף פעם לא מוסתרים; **(2)** ה-FAB של העוזר
  (`bottom-[calc(1.5rem+var(--selection-bar-h,0px))] md:bottom-6`) והפאנל הפתוח שלו מרחפים מעליו — אסורה חפיפה עם בקרה בפס; **(3)** באנר
  ההתקנה (§34) נסתר כל עוד הפס על המסך (`body:has([data-selection-bar]) [data-install-banner]`, בתוך `@layer utilities` ב-
  responsive.css) וחוזר אחרי הניקוי. מ-`md` ומעלה אין שינוי: הפס דביק, וה-`pl-14` ממשיך לפנות את הפינה ל-FAB. פער ידוע: טלפון
  בלנדסקייפ (רחב מ-768 אבל לא `roomy`) מציג כרטיסים וגם את סרגל הצד, ולכן שם הפס נשאר דביק (שורה אחת, ≈70px — הבעיה מצומצמת).
- **הבורר** — `LegalStatusSelect` (`src/components/common`): §6 Select — `data-[size=default]:h-10` בפאנל, `h-11` בפס,
  `SelectValue` עם children-function (הפריטים הם JSX: נקודת צבע `h-2.5 w-2.5 rounded-full ring-1 ring-slate-900/10` +
  שם; הפונקציה מציירת גם את ה-placeholder), `side="top"` בפס כי הוא יושב בתחתית המסך. אותו רכיב משמש את כרטיס
  "ניהול משפטי" בפאנל הדייר (`LegalManagementCard`). הרשימה מ-`GET /api/statuses` — פעילים בלבד, בסדר המסך
  `/statuses`.
- **האישור** — `AlertDialog` (§12; לא Sheet — זה אישור, לא יצירה/עריכה): "לעדכן סטטוס משפטי ל-N דירות?" · "הסטטוס החדש:"
  + נקודת צבע ושם · "הדירות שנבחרו:" כצ'יפים (`rounded-md border-line bg-white px-2 py-0.5 text-xs font-bold`, `max-h-40`
  עם גלילה, סדר מספרי) · "N מהן כבר בסטטוס הזה ולא תשתנה" (רק כשיש) · "אם הוגדרו לסטטוס נמעני התראה, יישלח אליהם מייל
  מרוכז אחד." כפתור האישור primary ("עדכן סטטוס"), "ביטול" outline — רק אישור מפורש מבצע; ביטול משאיר את הבחירה.
- **התוצאה** — `toast.success("עודכן סטטוס משפטי ל-N דירות")` (אחת — "לדירה אחת"; ועם דילוג: " · N כבר היו בסטטוס
  הזה"), ניקוי הבחירה ו-`router.refresh()`. אם כל הדירות כבר בסטטוס — `toast.info`. כשל מייל — `toast.warning` נפרד
  (העדכון נשאר). כשל שרת — `toast.error` שאומר שלא עודכנה אף דירה, והבחירה נשארת לניסיון חוזר.
- **מייל** — תבנית `legal-status-bulk-change` (§24): מייל **אחד** לכל הפעולה, לא מייל לכל דירה — טבלה (דירה · בעלים ·
  סטטוס קודם ← חדש) בשפת התבנית היחידנית; נושא "עדכון סטטוס משפטי — N דירות".

---

## 44. סריקת כניסה — מסך השומר (`/visitors`, 08/11/2026)

המסך היחיד של תפקיד „שומר” (§25), ויומן שגם האדמינים קוראים — **שלושת התפקידים האלה בלבד** (מ-09/11/2026). **Mobile first** — מכשיר היעד הוא אייפון בשער.

- **כותרת:** `h1` „סריקת כניסה" (`text-2xl font-extrabold`) + שורת הסבר. כפתור ראשי **„סרוק תעודה"** (`size=lg`, 52px, ברוחב מלא בטלפון)
  פותח `<input type="file" accept="image/*" capture="environment">` מוסתר (`sr-only`): בטלפון — המצלמה האחורית (iOS עשוי להציע גם
  גלריה, וזה תקין). ל-`accept="image/*"` iOS ממיר HEIC ל-JPEG בעצמו; HEIC שמגיע בכל זאת מפוענח בשרת. לשומר בלבד: כפתור
  „שינוי סיסמה" (`outline`, אותו גודל).
- **סינון:** שדה חיפוש (§6 „Clearable search input", `h-11`) — שם פרטי / משפחה **בכל סדר**, או חלק ממספר טלפון (מ-3 ספרות, בלי
  תלות בפורמט) · **שני שדות תאריך מקומיים** „מתאריך / עד תאריך" (`<Input type="date">` + `showPicker()`, §6 „Date Input", `h-11`) · „נקה סינון".
  **אין כאן `DateRangePicker`:** החריג המוצהר (§6, `ListFilters`) הוא לרשימות הרכש בלבד, ובאייפון שדה התאריך המקומי הוא הגלגל של
  המערכת — האמין ביותר. הטווח כולל בשני הקצוות ונספר **בשעון ישראל**.
- **הרשימה:** מתחת ל-`md` — **כרטיסים** (§9b: שם מלא ושעה בשורה ראשונה, „סוג · מספר מסמך", ואז טלפון / חדר / צ׳יפ); מ-`md` — **טבלה** (§9:
  תאריך ושעה · שם מלא · מסמך · טלפון · חדר · צ׳יפ · נסרק ע״י). הכי חדש למעלה; 25 בעמוד עם „הקודם / הבא" ו„עמוד X מתוך Y". לחיצה על
  שורה (או Enter / Space) פותחת את פאנל הפרטים. מצבים: טעינה, ריק (שונה כשיש סינון), שגיאה עם „נסה שוב".
- **סריקה = Sheet** (§12; יצירה — לעולם לא Dialog): `ScanSheet`. שלבים: **חיתוך** (`CropEditor`, ראה למטה) → „קורא את התעודה…" → הצילום החתוך + טופס
  **מלא מהמסמך, כל שדה ניתן לעריכה** → „שמור". שדה שה-OCR לא היה בטוח בו (`confidence < 0.7`) מסומן **בענבר** (`border-amber-400 bg-amber-50`) עם „נקרא
  בביטחון נמוך — בדוק מול התעודה". כשה-OCR נכשל / לא קרא — באנר ענבר „לא הצלחנו לקרוא… מלא ידנית", הטופס ריק והצילום נשאר. סוג
  המסמך — שלושה כפתורי רדיו (`min-h-11`), לא Select. יציאה אחרי שהתעודה נקראה מבקשת אישור (`AlertDialog`, §12). הצילום נשמר ל-Storage
  **רק ב„שמור"**. **אין שדה לאום** — לא בטופס, לא בטבלה ולא בפרטים (09/11/2026): הערך שה-OCR קרא נשמר בשקט והעמודה נשארת, אבל אין לו ממשק, ולכן גם
  סימון „ביטחון נמוך" לא חל עליו.
- **חיתוך (`CropEditor`, 09/11/2026) — רכיב אחד לשני השימושים** (השומר לפני ה-OCR; אדמין על צילום שמור): תמונה על רקע כהה (`bg-slate-900`) עם **מסגרת**
  (`border-2 border-white`, מחוץ לה האפלה `rgba(15,23,42,.58)`) ו-**8 ידיות** — ארבע פינות (עיגול 20px) וארבעה צדדים (גלולה 8×32px), כל אחת **אזור לחיצה
  44×44px** ממורכז על הקצה. גרירת פינה/צד משנה את הקצוות שלה בלבד; גרירה מבפנים מזיזה; **צביטה בשתי אצבעות מגדילה את התמונה** (עד פי 8; המסגרת נשארת
  במערכת הצירים של התמונה ולכן לא זזה), גרירה מחוץ למסגרת מזיזה תמונה מוגדלת. בדסקטופ: גלגלת העכבר + שלושה כפתורי אייקון 44px (הקטן / הגדל /
  אפס מסגרת). כל המחוות הן Pointer Events על משטח אחד עם `touch-action: none` (הדפדפן לא גולל ולא מגדיל את הדף מתחת לאצבע); שוליים של 16px סביב
  התמונה כדי שידית על הקצה לא תיחתך. **ברירת המחדל:** זיהוי אוטומטי של התעודה, ואם לא בטוח — **85% במרכז**; בחיתוך מחדש — התמונה כולה. טקסט עזר מתחת
  ("זיהינו את התעודה…" / "גרור את הפינות…"). פעולות בתחתית (כמו `PanelFooter`): **„המשך"** (ראשי) ו**„צלם שוב"** (`outline`, פותח שוב את המצלמה); בחיתוך מחדש
  „החלף תמונה" / „ביטול". בטלפון המשטח תופס את רוב הגובה (`flex-1`, מינימום 240px), בלי גלילה אופקית.
- **פרטים = Sheet:** בדסקטופ (`lg`) הפרטים **מימין** והצילום **משמאל**; בטלפון הצילום **מתחת**. מנהל (אדמין / סופר אדמין) — טופס מלא
  (`VisitorForm`, אותו רכיב של הסריקה) + „שמור שינויים" + „מחק סריקה" (`AlertDialog`; הרשומה והצילום נמחקים). שומר — פרטים לקריאה בלבד +
  שדה הערות עם „שמור הערות" משלו. **„חתוך מחדש"** (אדמין / סופר אדמין בלבד, ליד „מסך מלא"): `RecropDialog` — `Dialog` במסך מלא **מקונן בתוך ה-Sheet** (כמו `ImageViewer`;
  עריכת פריט בודד — התמונה — ו-Sheet מודאלי הופך כל מה שמחוצה לו ל-inert), אותו `CropEditor`, ו-`AlertDialog` אישור לפני ההחלפה ("מה שנחתך לא יישמר, אי אפשר לשחזר").
  **הצילום** נטען דרך `/api/files/visitor-ids/…` (סשן + תפקיד +
  audit `file_viewed`), ו**„הורד תמונה"** (09/11/2026) — כפתור `outline` רגיל (`<a href="…?download=1" download>`, אייקון `Download`, 44px, ברוחב מלא בטלפון ו-`sm:w-auto` מעליו)
  **מתחת לצילום**, לא בכותרת הסקציה (ב-390px שלושה כפתורים לא נכנסים בה): שם הקובץ `{שם_משפחה}_{שם_פרטי}_{YYYY-MM-DD}.jpg`, ורישום `file_downloaded` ב-audit (נפרד מ-`file_viewed`).
  ולחיצה על התמונה / „מסך מלא" פותחת `ImageViewer` — `Dialog` (מידע סטטי, §12) **מקונן בתוך ה-Sheet**: Sheet מודאלי הופך כל מה
  שמחוצה לו ל-inert, ושכבה קבועה לצדו לא הייתה ניתנת ללחיצה. לחיצה על התמונה מגדילה לגודל טבעי (גלילה), צביטה עובדת (`touch-action: pinch-zoom`).
- **שינוי סיסמה = Sheet** (`ChangePasswordSheet`): סיסמה נוכחית · חדשה (עם `PasswordRequirements`) · אימות. מכשירים אחרים של המשתמש מתנתקים.
- **מגע וגלישה:** כל בקרה ≥ 44px; ללא גלילה אופקית ב-390px (נאכף ב-e2e, יחד עם ריפוד צדדי > 0 — לקח `.safe-px` מ-10/10/2026);
  ה-Sheet הוא מסך מלא בטלפון; `viewport-fit=cover`, `manifest.webmanifest` ו-`apple-mobile-web-app-capable` הם של ה-layout הכללי (התקנה ב„הוסף למסך הבית").
- **צבע התפקיד:** `teal` (`ROLE_STYLES.guard`); אייקון `ScanLine`.

---

## 45. מסירת צ׳יפים — מסך השומר (`/chip-pickup`, 25/11/2026)

המסך השני של תפקיד „שומר” (§25, §44), וגם של אדמין וסופר אדמין — **שלושת התפקידים האלה בלבד** (`CHIP_PICKUP_ROLES`). דיירים אוספים את הצ׳יפים מהשומר בלובי, מול תעודה מזהה של אחד מהאנשים שבהזמנה. **Mobile first** — טלפון או טאבלט בעמדה. המסך בשפה הכללית של המערכת (כמו §44: slate, `Button`, `Input`), **לא** במעטפת `.chips-skin` — הוא אינו חלק ממסכי ההנהלה של הצ׳יפים, והשומר אינו רואה אותם.

- **מה מוצג — ורק זה:** הזמנות שהסטטוס שלהן „מוכן לאיסוף”. לכל הזמנה: מספר הזמנה, דירה או דירות, האנשים שבהזמנה עם הכמות ומספרי הצ׳יפים של כל אחד, והכמות הכוללת, **ומ-27/11/2026 גם „הערת המזמין” ו„הערה לשומר”, במלואן**. **אין במסך מחיר, סכום, תשלום, זיכוי, מייל, טלפון, כתובת, חוזה או ההערה הפנימית של הצוות — והשרת אינו שולח אותם** (`GET /api/chip-pickup`; פירוט ב-`docs/chip-orders.md`, „סבב שישי” ו„שלוש הערות להזמנה”). אין סימן ₪ בשום מקום במסך.
- **הערות על הכרטיס (27/11/2026):** בין רשימת האנשים לכפתור, קופסה לכל הערה (`ChipNoteBlock`): `rounded-lg border border-amber-200 bg-amber-50 p-3`. התווית ב-13/700 `text-amber-900` („הערת המזמין” / „הערה לשומר”), והטקסט ב-14/500 `text-slate-800`, `whitespace-pre-wrap`, נשבר בכל מקום. אותה קופסה משמשת בחלון ההזמנה, בחלון הקבלה ובחלון האייקון שבטבלה.
- **כותרת:** `h1` „מסירת צ׳יפים” (`text-2xl font-extrabold`) ושורת הסבר; כפתור „רענון” (`outline`, `size=lg` — 52px, ברוחב מלא בטלפון, אייקון `RefreshCw` שמסתובב בזמן הטעינה). הרשימה מתרעננת לבד כל דקה כשהלשונית בחזית, ולא מתחת לחלון אישור פתוח.
- **חיפוש:** שדה אחד (§6 „Clearable search input”, `h-11`, `text-base` — 16px, כדי ש-iOS לא יגדיל את הדף) — „חיפוש לפי מספר דירה או שם…”. מסנן את הרשימה שכבר נטענה; אין בקשה לשרת.
- **שורת מניין** מתחת לחיפוש: „N הזמנות מוכנות לאיסוף” / „הזמנה אחת מוכנה לאיסוף” / בזמן חיפוש „K מתוך N…”.
- **כרטיס הזמנה** (`article`, §9b: `rounded-lg border border-slate-200 bg-white p-4`, רווח פנימי 16px בין החלקים): שורת ראש — „הזמנה N” (`text-lg font-extrabold`, המספר LTR טבלאי) · תג הדירות (`bg-slate-100`, „דירה 12” / „דירות 12, 14”) · „בדיקה” (סגול רך) בהזמנת בדיקה · „סה״כ K צ׳יפים” בקצה. מתחתיה **רשימת האנשים** — לכל אדם קופסה (`bg-slate-50 rounded-lg p-3`): השם (16/700, נשבר לשורות), „דירה N” כשיש כמה דירות, הכמות בקצה („2 צ׳יפים” / „צ׳יפ אחד” / „אין צ׳יפים”), ומתחת **מספרי הצ׳יפים** כגלולות (`font-mono`, LTR, גבול 1, נשברות לשורות — `flex-wrap`; מספר ארוך נשבר באמצע, `break-all`); צ׳יפ מסוג אפליקציה הוא גלולה שכתוב בה רק „אפליקציה” עם אייקון טלפון — **בלי מספר** (אין כרטיס למסור, והשרת אינו שולח את המספר). ובתחתית הכרטיס — **פעולה אחת: „נמסר”** (`Button` ראשי, `size=lg` — 52px, ברוחב הכרטיס, אייקון ✓). **הזמנה שאין לה אף צ׳יפ פעיל:** מעל הכפתור שורת אזהרה ענברית (`border-amber-200 bg-amber-50 text-amber-800`, `p-3`) „להזמנה אין צ׳יפים פעילים למסירה — יש לפנות להנהלה.”, והכפתור כבוי.
- **פריסה:** עמודה אחת עד 1024px, שתי עמודות מ-`lg`. בלי טבלה בשום רוחב — כרטיסים גם במחשב (המידע היררכי: הזמנה ← אנשים ← צ׳יפים).
- **„נמסר” — אישור קצר (`AlertDialog`, §12; `p-6`, גולל בתוך המסך: `max-h-[calc(100dvh-2rem)] overflow-y-auto`):** „מסירת הזמנה N”, „מי הציג תעודה מזהה? בוחרים את האדם מתוך האנשים שבהזמנה. יימסרו K צ׳יפים.”. **מ-27/11/2026** אחר כך מוצגת קופסת סיכום (`bg-slate-50 rounded-lg p-3`): הדירה או הדירות, ולכל אדם עם צ׳יפים — השם ומספרי הכרטיסים (מונו, LTR). אחריה `CollectorPicker` („מודול צ׳יפים”, (ח)) — **חובה, בלי ברירת מחדל**. אחריו **„הערת מסירה (לא חובה)”** (`DeliveryNoteField`: `Textarea` בן 3 שורות, `text-base` בטלפון, עד 500 תווים עם מונה). „אישור מסירה” כבוי עד שנבחר אדם. „ביטול” סוגר בלי לשנות דבר. אחרי אישור — toast „הזמנה N נמסרה”, והכרטיס יוצא מהרשימה מיד. **אותו אישור (הסיכום והערת המסירה, ו„מי אסף” כרשות) מופיע ב„נאסף” של הצוות** — בשורה בלשונית „הזמנות” ובחלון ההזמנה — והכפתור שם נקרא גם הוא „אישור מסירה”.
- **מצבים:** טעינה (כרטיס עם ספינר ו„טוען…”); ריק — „אין כרגע הזמנות שמוכנות לאיסוף” עם הסבר מתי הזמנה מופיעה; חיפוש בלי תוצאה — „לא נמצאה הזמנה מוכנה עבור „…”” עם הסבר שהזמנה שעוד לא סומנה מוכנה לא מופיעה; שגיאה — באנר אדום עם „נסה שוב”; **אין הרשאה** (401/403 — הסשן פג, התפקיד שונה, החשבון הושבת) — הרשימה נמחקת מהמסך מיד, הבאנר אומר „אין הרשאה למסך הזה — יש להתחבר מחדש”, והדף נטען מחדש כדי שהשער שלו ישלח את המשתמש למקומו. מסירה שנדחתה כי ההזמנה כבר אינה מוכנה סוגרת את חלון האישור.
- **מגע וגלישה:** כל פקד ≥ 44px (הכפתורים 52px, שורות הבחירה 48px, שדה החיפוש 44px); **אין גלילה אופקית מ-320px**; הכרטיס שומר ריפוד צדדי. נאכף ב-`e2e/chip-pickup.spec.ts` ב-320 / 390 / 768 / 1024 (כולל חלון האישור).
- **אייקון התפריט:** `ItemHandover` (יד מושיטה). צבע התפקיד — `teal`, כמו ב-§44.
