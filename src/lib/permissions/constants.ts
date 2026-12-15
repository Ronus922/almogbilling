export type Role = 'super_admin' | 'admin' | 'manager' | 'viewer' | 'cleaner' | 'maintenance' | 'guard';
export type Action = 'view' | 'edit';

export interface ModulePermission {
  module: string;
  canView: boolean;
  canEdit: boolean;
}

export interface RoleMeta {
  value: Role;
  label: string;
  description: string;
  level: number;
}

// `level` is presentational (ordering/hierarchy hint) — no code branches on it.
// The field-worker roles share the lowest tier with viewer: they are narrow, not
// senior. They differ from viewer in shape, not rank — a viewer reads the
// debtors screen, a worker edits their own tasks/issues and nothing else.
export const ROLES: RoleMeta[] = [
  { value: 'super_admin', label: 'סופר אדמין',  description: 'גישה מלאה לכל המערכת',                     level: 4 },
  { value: 'admin',       label: 'אדמין',       description: 'גישה לכל המודולים; מנהל רק משתמשים בתפקידים שמתחתיו', level: 3 },
  { value: 'manager',     label: 'מנהל',        description: 'הרשאות לפי מטריצה — ערוך מודולים תפעוליים', level: 2 },
  { value: 'viewer',      label: 'צופה',        description: 'הרשאות לפי מטריצה — צפייה בלבד',           level: 1 },
  { value: 'cleaner',     label: 'עובד ניקיון', description: 'עובד שטח — משימות ותקלות בלבד',            level: 1 },
  { value: 'maintenance', label: 'עובד אחזקה',  description: 'עובד שטח — משימות ותקלות בלבד',            level: 1 },
  // The lowest rank (08/11/2026): below viewer. Not a matrix role and not an
  // elevated one — see GUARD_ROLE below.
  { value: 'guard',       label: 'שומר',        description: 'מסכי „סריקת כניסה” ו„מסירת צ׳יפים” בלבד — אין הרשאות נוספות', level: 0 },
];

/** Every role value, in ROLES order. Derive from here — never re-list the union. */
export const ROLE_VALUES: readonly Role[] = ROLES.map((r) => r.value);

/**
 * Single source of truth for a role's Hebrew display label. Use everywhere a
 * role name is shown (tabs, cards, panels, emails) so labels never drift.
 */
export function roleLabel(role: Role): string {
  return ROLES.find((r) => r.value === role)?.label ?? role;
}

export const ROLE_STYLES: Record<Role, { bg: string; fg: string; ring: string }> = {
  super_admin: { bg: 'bg-violet-50',  fg: 'text-violet-700',  ring: 'ring-violet-200'  },
  admin:       { bg: 'bg-blue-50',    fg: 'text-blue-700',    ring: 'ring-blue-200'    },
  manager:     { bg: 'bg-emerald-50', fg: 'text-emerald-700', ring: 'ring-emerald-200' },
  viewer:      { bg: 'bg-slate-100',  fg: 'text-slate-600',   ring: 'ring-slate-200'   },
  cleaner:     { bg: 'bg-sky-50',     fg: 'text-sky-700',     ring: 'ring-sky-200'     },
  maintenance: { bg: 'bg-amber-50',   fg: 'text-amber-700',   ring: 'ring-amber-200'   },
  guard:       { bg: 'bg-teal-50',    fg: 'text-teal-700',    ring: 'ring-teal-200'    },
};

export interface ModuleMeta {
  key: string;
  label: string;
  group: 'main' | 'admin';
}

export const MODULES: ModuleMeta[] = [
  // Main (14)
  { key: 'analytics',          label: 'אנליטיקה',           group: 'main' },
  { key: 'dashboard',          label: 'ניהול חיובים',       group: 'main' },
  { key: 'contacts',           label: 'רשימת דיירים',       group: 'main' },
  { key: 'suppliers',          label: 'ספקים',              group: 'main' },
  { key: 'chips',              label: 'צ׳יפים',             group: 'main' },
  { key: 'parking',            label: 'חניות ומחסנים',      group: 'main' },
  { key: 'whatsapp',           label: 'שליחת ווטסאפ',       group: 'main' },
  { key: 'tasks',              label: 'משימות',             group: 'main' },
  { key: 'issues',             label: 'תקלות',              group: 'main' },
  { key: 'calendar',           label: 'יומן',               group: 'main' },
  { key: 'documents',          label: 'מסמכים',             group: 'main' },
  { key: 'whatsapp_chat',      label: 'צ׳אט ווטסאפ',        group: 'main' },
  { key: 'internal_chat',      label: 'צ׳אט פנימי',         group: 'main' },
  { key: 'user_reminders',     label: 'תזכורות',            group: 'main' },
  // Admin (8)
  { key: 'import',             label: 'ייבוא נתונים',       group: 'admin' },
  { key: 'export',             label: 'ייצוא נתונים',       group: 'admin' },
  { key: 'status_management',  label: 'ניהול סטטוס חיובים', group: 'admin' },
  { key: 'whatsapp_templates', label: 'תבניות ווטסאפ',      group: 'admin' },
  { key: 'rooms_areas',        label: 'ניהול אזורים',       group: 'admin' },
  { key: 'roles_management',   label: 'הרשאות',             group: 'admin' },
  { key: 'users_management',   label: 'ניהול משתמשים',      group: 'admin' },
  { key: 'settings',           label: 'הגדרות',             group: 'admin' },
  // Finance transparency ("שקיפות כספית") — admin / super_admin only in slice A.
  // Deny by default for every matrix role (no row = denied, fail-closed), so no
  // user_permissions re-seed is needed; an admin may grant it later per user.
  { key: 'finance',            label: 'שקיפות כספית',       group: 'admin' },
  // Owners portal ("פורטל בעלי דירות") — managing the owner-phone roster, the
  // login log and manual unlocks. Admin / super_admin only, exactly like
  // `finance`: deny by default for every matrix role (no row = denied), so no
  // user_permissions re-seed is needed and an admin may grant it per user later.
  { key: 'portal_manage',      label: 'פורטל בעלי דירות',   group: 'admin' },
  // Decisions, protocols & balances ("החלטות, פרוטוקולים ומאזנים", /decisions,
  // extended to balances 14/10/2026) — uploading the PDFs the owners portal
  // publishes, across its "החלטות" and "מאזנים" tabs. Admin / super_admin
  // only, exactly like `finance` and `portal_manage`: deny by default for
  // every matrix role (no row = denied), so no user_permissions re-seed is
  // needed.
  { key: 'portal_decisions',   label: 'החלטות, פרוטוקולים ומאזנים', group: 'admin' },
  // Purchasing ("רכש", 21/10/2026; opened to admins and split in two 24/10/2026) —
  // requests for quotation and purchase orders each have their OWN key, with a
  // view / edit level per user. super_admin and admin bypass the matrix (full
  // access to both, like every module that is not SUPER_ADMIN_ONLY); a manager /
  // viewer / field worker has no row = denied until a per-user grant (an admin
  // may grant it, like `finance`). No re-seed migration: absence of a row IS the
  // default. The module's settings (letterhead, numbering) are by ROLE: admin
  // and up (canPurchasingSettings), never a matrix level.
  { key: 'purchasing_requests', label: 'בקשות להצעות מחיר', group: 'admin' },
  { key: 'purchasing_orders',   label: 'הזמנות רכש',        group: 'admin' },
  // Chip orders ("הזמנות צ׳יפים", 12/11/2026) — handling the orders residents
  // place on the public page /chip-order, inside /chips: viewing the order and
  // its lease, approving (which writes to the tenants list), issuing the chips,
  // rejecting with a refund. admin and super_admin hold it through the matrix
  // bypass (hasPermission); every matrix role is denied by default (no row =
  // denied), exactly like `finance` / `portal_*`, so no user_permissions rows
  // are seeded. An admin may grant it per user later.
  { key: 'chips_orders_manage', label: 'הזמנות צ׳יפים',     group: 'admin' },
  // Chip orders — create only ("הזמנת משרד", 15/12/2026, Ronen P2): the
  // narrower permission of a clerk who takes a resident's payment (cash, or a
  // Bllink payment the resident already made) and leaves the order for a
  // manager. `view` = the Orders list of /chips; `edit` = "הזמנה חדשה". It
  // grants NOTHING else: no chip numbers, no issuing, no "מוכן לאיסוף" / "נאסף"
  // — every one of those routes keeps its own guard (chips:edit /
  // chips_orders_manage:edit / the pickup roles), which this key never passes.
  // Denied by default for every matrix role (no row = denied); NOT granted to
  // any user or role here — the owner grants it per user (P3), in the
  // permission matrix of /settings/users.
  { key: 'chips_orders_create', label: 'יצירת הזמנות צ׳יפים', group: 'admin' },
];

export const SUPER_ADMIN_ONLY: readonly string[] = ['users_management', 'roles_management'];

// ── The management tier of the permission matrix (decision 07/10/2026) ──────
// Users, permissions and settings are decided by ROLE, not handed out per
// user. An admin may not grant (or revoke) them in a manager's / viewer's
// matrix — neither in the side panel (PUT /api/users/[id]/permissions) nor
// with an invite (POST /api/users `permissions`); a super admin may.
// finance / portal_* stay grantable by an admin (Ronen, 07/10/2026).
// One predicate, canGrantModule() (check.ts), for the routes and the
// matrix's locked rows, so the two layers cannot drift apart.
export const MATRIX_MANAGEMENT_MODULES: readonly string[] = ['users_management', 'roles_management', 'settings'];

// ── Personal assistant ("עוזר אישי", the floating bot) ───────────────────────
// ALLOWLIST of the staff roles that may use it. The assistant answers with other
// residents' debts, so it is staff-only by design: a role that is NOT listed
// here — including any future resident / owners-portal role — gets 403 from
// /api/agent/* (requireAssistantAccess) and never sees the button (AgentFab).
// Allowlist, not blocklist: a role added later is denied until someone adds it
// here on purpose. The permission gate (dashboard:view OR contacts:view) still
// applies on top — see canUseAssistant() — so no staff user gains or loses
// anything they have today.
export const ASSISTANT_ROLES: readonly Role[] = ['super_admin', 'admin', 'manager', 'viewer'];

// ── Permanent deletion of a staff user ("מחק לצמיתות", /settings/users) ──────
// ALLOWLIST: the super admin only (decision 06/10/2026). Disabling a user
// follows canManageRole (an admin may disable a manager / viewer); deleting the
// account for good — sessions, permissions, the row itself, with everything
// the user wrote left behind under their name — is one step above that and
// stays with the super admin. Allowlist, not a matrix module: a
// user_permissions row can never grant it. The route guard
// (requireUserDeleteAccess), the panel's "מחיקה לצמיתות" section and
// check:rbac all read this one list.
export const USER_DELETE_ROLES: readonly Role[] = ['super_admin'];

// ── Phone of a resident who reported a fault from the owners portal ──────────
// A portal report carries the reporter's phone. It is an apartment owner's
// contact detail, so it follows the permission that already governs those —
// the tenants list ("רשימת דיירים", contacts:view) — not a new module
// (decision 03/10/2026). Without it the issue still shows name + apartment,
// and the phone is never put in the API response at all. Today: super_admin,
// admin and manager (default matrix) see it; cleaner / maintenance do not.
// One predicate for the three layers: canSeeReporterPhone() (check.ts) in
// GET /api/issues/[id] and on /issues for the panel.
export const REPORTER_PHONE_PERMISSION = { module: 'contacts', action: 'view' } as const satisfies {
  module: string;
  action: Action;
};

function noPerm(module: string): ModulePermission {
  return { module, canView: false, canEdit: false };
}
function perm(module: string, view: boolean, edit: boolean): ModulePermission {
  return { module, canView: view, canEdit: edit };
}

// Manager defaults — full operational access: view+edit on EVERY module except
// settings / users_management / roles_management (admin-only — the line that
// separates manager from admin). "edit" covers all mutations within the module
// (delete, export, send-message, sync, status change, etc).
export const DEFAULT_MANAGER: ModulePermission[] = [
  perm('analytics',     true,  true),
  perm('dashboard',     true,  true),
  perm('contacts',      true,  true),
  perm('suppliers',     true,  true),
  perm('chips',         true,  true),
  perm('parking',       true,  true),
  perm('whatsapp',      true,  true),
  perm('tasks',         true,  true),
  perm('issues',        true,  true),
  perm('calendar',      true,  true),
  perm('documents',     true,  true),
  perm('whatsapp_chat', true,  true),
  perm('internal_chat', true,  true),
  perm('user_reminders', true,  true),
  perm('import',            true,  true),
  perm('export',            true,  true),
  perm('status_management', true,  true),
  perm('whatsapp_templates', true, true),
  perm('rooms_areas',       true,  true),
  noPerm('roles_management'),
  noPerm('users_management'),
  noPerm('settings'),
  noPerm('finance'),
  noPerm('portal_manage'),
  noPerm('portal_decisions'),
  noPerm('purchasing_requests'),
  noPerm('purchasing_orders'),
  noPerm('chips_orders_manage'),
  noPerm('chips_orders_create'),
];

// Viewer defaults — read-only access to the DEBTORS SCREEN (dashboard) ONLY.
// Every other module is fully off (no view, no edit). The debtors screen lives
// at /dashboard ("ניהול חיובים"): the table, KPIs, status tabs (warning / legal /
// actions / archived) and the per-debtor detail panel (detail, comments,
// history, completed-actions, status display). Those panel reads are granted to
// a viewer via the `dashboard` permission in their route guards — see
// requireAnyPermission() in /api/debtors/* and /api/statuses — so a viewer can
// read the whole debtors screen WITHOUT holding `contacts` or `status_management`
// (which would otherwise expose the standalone tenants list / status-admin
// screens). Export/print is intentionally withheld (no `export`) → read-only.
export const DEFAULT_VIEWER: ModulePermission[] = [
  noPerm('analytics'),
  perm('dashboard', true, false),
  noPerm('contacts'),
  noPerm('suppliers'),
  noPerm('chips'),
  noPerm('parking'),
  noPerm('whatsapp'),
  noPerm('tasks'),
  noPerm('issues'),
  noPerm('calendar'),
  noPerm('documents'),
  noPerm('whatsapp_chat'),
  noPerm('internal_chat'),
  noPerm('user_reminders'),
  noPerm('import'),
  noPerm('export'),
  noPerm('status_management'),
  noPerm('whatsapp_templates'),
  noPerm('rooms_areas'),
  noPerm('roles_management'),
  noPerm('users_management'),
  noPerm('settings'),
  noPerm('finance'),
  noPerm('portal_manage'),
  noPerm('portal_decisions'),
  noPerm('purchasing_requests'),
  noPerm('purchasing_orders'),
  noPerm('chips_orders_manage'),
  noPerm('chips_orders_create'),
];

// Field-worker defaults (cleaner + maintenance) — tasks + issues only, view+edit.
// `edit` is what lets a worker actually work: POST /api/tasks and every status
// PATCH are guarded on it. (POST /api/issues needs only `view` — reporting a
// fault is deliberately open — but starting/completing one is an edit.)
// Everything else is off: no debtors, no contacts, no suppliers, no settings.
//
// ponytail: one array, two roles. The roles differ in *what gets assigned to
// them*, not in what they may do. Split into DEFAULT_CLEANER / DEFAULT_MAINTENANCE
// the day their permissions actually diverge — not before.
export const DEFAULT_WORKER: ModulePermission[] = [
  noPerm('analytics'),
  noPerm('dashboard'),
  noPerm('contacts'),
  noPerm('suppliers'),
  noPerm('chips'),
  noPerm('parking'),
  noPerm('whatsapp'),
  perm('tasks',  true, true),
  perm('issues', true, true),
  noPerm('calendar'),
  noPerm('documents'),
  noPerm('whatsapp_chat'),
  noPerm('internal_chat'),
  noPerm('user_reminders'),
  noPerm('import'),
  noPerm('export'),
  noPerm('status_management'),
  noPerm('whatsapp_templates'),
  noPerm('rooms_areas'),
  noPerm('roles_management'),
  noPerm('users_management'),
  noPerm('settings'),
  noPerm('finance'),
  noPerm('portal_manage'),
  noPerm('portal_decisions'),
  noPerm('purchasing_requests'),
  noPerm('purchasing_orders'),
  noPerm('chips_orders_manage'),
  noPerm('chips_orders_create'),
];

// ── Role classification ──────────────────────────────────────────────────────
// Single source of truth for "where do this role's permissions come from".
//
// ROLE_DEFAULTS holds the seed matrix of every role whose permissions live as
// per-user rows in public.user_permissions. A role is matrix-managed IFF it has
// an entry here — isMatrixRole() reads these keys rather than repeating the role
// list, so the seed table and the "does this role have a matrix" test cannot
// drift apart. Adding a matrix-managed role = one entry here.
//
// super_admin / admin are absent by design: they bypass the matrix entirely
// (see hasPermission) and never own user_permissions rows.
export const ROLE_DEFAULTS: Partial<Record<Role, ModulePermission[]>> = {
  manager: DEFAULT_MANAGER,
  viewer: DEFAULT_VIEWER,
  cleaner: DEFAULT_WORKER,
  maintenance: DEFAULT_WORKER,
};

/** True for a field-worker role — drives the worker-first mobile view on /issues. */
export function isWorkerRole(role: Role): boolean {
  return role === 'cleaner' || role === 'maintenance';
}

/** True when this role's permissions are read from the user_permissions matrix. */
export function isMatrixRole(role: Role): boolean {
  return ROLE_DEFAULTS[role] !== undefined;
}

/**
 * Roles that bypass the permission matrix. Kept separate from isMatrixRole()
 * on purpose: "has a permission matrix" and "may an admin manage this user" are
 * two different questions, and fusing them would turn a future role addition
 * into a silent privilege escalation.
 */
export function isElevatedRole(role: Role): boolean {
  return role === 'super_admin' || role === 'admin';
}

// ── The guard ("שומר", 08/11/2026) and the visitor-scan screen ───────────────
// `guard` is deliberately NEITHER a matrix role (no ROLE_DEFAULTS entry, so no
// user_permissions rows exist or can ever take effect: getCurrentActor loads
// none, hasPermission denies every module) NOR an elevated one. Everything it
// may do is an ALLOWLIST of ROLES below — the same shape as ASSISTANT_ROLES and
// USER_DELETE_ROLES — so a role added later is denied until someone lists it
// here on purpose. canManageRole() needs no change: an admin manages any
// non-elevated role, a guard included.

/** True for the guard — drives the one-screen landing, the nav and the 403s. */
export function isGuardRole(role: Role): boolean {
  return role === 'guard';
}

// Who may OPEN the visitor-scan screen, see its rows and the photo of the
// document — and so who may scan. Three roles, listed by name (Ronen, 09/11/2026:
// "רואים וסורקים רק: guard, admin, super_admin"; it was every role on 08/11).
// manager, viewer, cleaner and maintenance have no access at all: no menu item,
// /visitors sends them home, every /api/visitors/* and /api/files/visitor-ids/*
// answers 403. The list is the decision, in one place.
export const VISITOR_VIEW_ROLES: readonly Role[] = ['super_admin', 'admin', 'guard'];

// Who may scan (create a row) and, afterwards, write the NOTES of any row. Kept as
// its own list: seeing the log and writing to it are two questions, and widening
// the first must never widen the second.
export const VISITOR_CREATE_ROLES: readonly Role[] = ['super_admin', 'admin', 'guard'];

// Who may edit EVERY field of a row and delete it (the photo goes with it).
export const VISITOR_MANAGE_ROLES: readonly Role[] = ['super_admin', 'admin'];

// ── The guard's pickup screen ("מסירת צ׳יפים", 25/11/2026) ───────────────────
// Residents collect their chips from the guard in the lobby, against an ID
// that matches one of the people of the order. Who may open that screen, read
// the orders that are READY for pickup (nothing else of an order — see
// src/lib/db/chipPickup.ts) and mark one handed over: the guard, and the two
// roles that already handle the orders. By ROLE, never the matrix, exactly
// like the visitor scan — the guard holds no module, so it reaches /chips, the
// issue window and every other chip endpoint no more than it did before.
export const CHIP_PICKUP_ROLES: readonly Role[] = ['super_admin', 'admin', 'guard'];
