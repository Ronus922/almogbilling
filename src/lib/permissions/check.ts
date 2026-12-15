import {
  type Action,
  type ModulePermission,
  type Role,
  ASSISTANT_ROLES,
  CHIP_PICKUP_ROLES,
  REPORTER_PHONE_PERMISSION,
  ROLE_DEFAULTS,
  isElevatedRole,
  isGuardRole,
  MATRIX_MANAGEMENT_MODULES,
  SUPER_ADMIN_ONLY,
  USER_DELETE_ROLES,
  VISITOR_CREATE_ROLES,
  VISITOR_MANAGE_ROLES,
  VISITOR_VIEW_ROLES,
} from './constants';

export function hasPermission(
  role: Role,
  permissions: ModulePermission[],
  module: string,
  action: Action,
): boolean {
  if (role === 'super_admin') return true;
  if (role === 'admin') return !SUPER_ADMIN_ONLY.includes(module);
  // The guard holds no module whatever rows are handed in (defence in depth: it is not a
  // matrix role, so none are ever loaded for it — see getCurrentActor).
  if (isGuardRole(role)) return false;

  const p = permissions.find((x) => x.module === module);
  if (!p) return false;
  if (action === 'view') return p.canView;
  if (action === 'edit') return p.canEdit;
  return false;
}

/**
 * Can `actorRole` perform lifecycle management (create / change-role / disable /
 * delete) on a user whose role is `targetRole`?
 *
 *  - super_admin manages everyone. The super_admin-vs-super_admin business rules
 *    (self-protection, last-admin guard, no demoting/disabling another
 *    super_admin) are enforced separately in the route handlers.
 *  - admin manages only manager / viewer. An admin may never create, edit the
 *    role of, disable, or delete another admin or a super_admin.
 */
export function canManageRole(actorRole: Role, targetRole: Role): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') return !isElevatedRole(targetRole);
  return false;
}

/**
 * May `actorRole` open the users screen (/settings/users) and see it in the
 * nav? By ROLE — admin and super_admin — never through the matrix: the
 * `users_management` module stays super-admin-only in hasPermission, so no
 * user_permissions row opens it (decision 07/10/2026). Who may be touched on
 * that screen is canManageRole's business.
 */
export function canOpenUsersScreen(actorRole: Role): boolean {
  return isElevatedRole(actorRole);
}

/**
 * May `actorRole` set `module` in another user's permission matrix (grant OR
 * revoke)? super_admin: every module. admin: every module except the
 * management tier (MATRIX_MANAGEMENT_MODULES — users, permissions, settings).
 * Nobody else edits a matrix at all.
 */
export function canGrantModule(actorRole: Role, module: string): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') return !MATRIX_MANAGEMENT_MODULES.includes(module);
  return false;
}

/** Seed matrix for a matrix-managed role; null for roles that bypass the matrix. */
export function getDefaultPermissions(role: Role): ModulePermission[] | null {
  const defaults = ROLE_DEFAULTS[role];
  return defaults ? defaults.map((p) => ({ ...p })) : null;
}

/**
 * Does the actor have access to ANYTHING? Admin tiers always do; every other
 * role only if some permission row grants view or edit. Used solely to route
 * the zero-permissions case to /no-access — never for per-module gating.
 */
export function hasAnyAccess(role: Role, permissions: ModulePermission[]): boolean {
  if (role === 'super_admin' || role === 'admin') return true;
  // The guard holds no matrix row by design; its one screen is a role grant.
  if (isGuardRole(role)) return true;
  return permissions.some((p) => p.canView || p.canEdit);
}

/**
 * May this role use the notification bell and /notifications? Every role except
 * the two that are scoped to a single screen: the read-only `viewer` (debtors
 * screen) and the `guard` (visitor scan). One predicate for the three layers —
 * the bell in the Header, the /notifications page and requireNotificationsAccess
 * (the /api/notifications/* routes) — so they cannot drift apart.
 */
export function canUseNotifications(role: Role): boolean {
  return role !== 'viewer' && !isGuardRole(role);
}

// ── Visitor scan ("סריקת כניסה", 08/11/2026) ─────────────────────────────────
// By ROLE, never the matrix (see VISITOR_*_ROLES) — the screen has no module row,
// so a matrix grant can neither open it nor close it. Four questions, four
// predicates; the routes' require* guards, the page and the UI all call these.

/** Open the screen, read the rows, open the photo of a document (guard, admin, super admin). */
export function canViewVisitors(role: Role): boolean {
  return VISITOR_VIEW_ROLES.includes(role);
}

/** Scan a document (create a row). */
export function canCreateVisitorScan(role: Role): boolean {
  return VISITOR_CREATE_ROLES.includes(role);
}

/** Write the notes of any row — the one field a guard may change afterwards. */
export function canEditVisitorNotes(role: Role): boolean {
  return VISITOR_CREATE_ROLES.includes(role);
}

/** Edit every field of a row, and delete it with its photo. */
export function canManageVisitorScans(role: Role): boolean {
  return VISITOR_MANAGE_ROLES.includes(role);
}

// ── The guard's pickup screen ("מסירת צ׳יפים", 25/11/2026) ───────────────────
/** Open /chip-pickup, read the orders that are ready for pickup and mark one
 *  handed over (guard, admin, super admin — CHIP_PICKUP_ROLES). One predicate
 *  for the nav item, the page and requireChipPickup() of the two routes. */
export function canHandOverChips(role: Role): boolean {
  return CHIP_PICKUP_ROLES.includes(role);
}

// ── Chip orders placed in the office ("הזמנה חדשה", 15/12/2026) ─────────────
/** Create a chip order (section B): whoever handles the orders — the existing
 *  chips_orders_manage:edit, unchanged (P1) — or a clerk holding the narrower
 *  chips_orders_create:edit (P2). The ONE list for the route
 *  (POST /api/chip-orders and the form's data route, through
 *  requireAnyPermission) and for the page / button (canCreateChipOrder). */
export const CHIP_ORDER_CREATE_PERMISSIONS: ReadonlyArray<{ module: string; action: Action }> = [
  { module: 'chips_orders_manage', action: 'edit' },
  { module: 'chips_orders_create', action: 'edit' },
];

/** See the Orders list of /chips: chips_orders_manage:view (as before), or the
 *  clerk's chips_orders_create:view (P2). The list only — opening an order,
 *  entering chip numbers, "מוכן לאיסוף" and "נאסף" keep their own guards. */
export const CHIP_ORDER_LIST_PERMISSIONS: ReadonlyArray<{ module: string; action: Action }> = [
  { module: 'chips_orders_manage', action: 'view' },
  { module: 'chips_orders_create', action: 'view' },
];

export function canCreateChipOrder(role: Role, permissions: ModulePermission[]): boolean {
  return CHIP_ORDER_CREATE_PERMISSIONS.some((c) => hasPermission(role, permissions, c.module, c.action));
}

export function canViewChipOrders(role: Role, permissions: ModulePermission[]): boolean {
  return CHIP_ORDER_LIST_PERMISSIONS.some((c) => hasPermission(role, permissions, c.module, c.action));
}

/**
 * May this actor use the personal assistant (/api/agent/*, the floating bot)?
 * Two gates, BOTH required:
 *   1. the role is on the staff allowlist (ASSISTANT_ROLES) — a resident, or any
 *      role added later, is denied here no matter what its matrix rows say;
 *   2. the permission gate the assistant always had — the same one as the
 *      debtors screen (dashboard:view OR contacts:view) — so a staff user keeps
 *      exactly the access they have today.
 * One predicate for both layers: requireAssistantAccess() (server) and
 * AgentFab (UI) call this, so they cannot drift apart.
 */
export function canUseAssistant(role: Role, permissions: ModulePermission[]): boolean {
  if (!ASSISTANT_ROLES.includes(role)) return false;
  return (
    hasPermission(role, permissions, 'dashboard', 'view') ||
    hasPermission(role, permissions, 'contacts', 'view')
  );
}

/**
 * May `role` delete a staff user permanently (DELETE /api/users/[id])?
 * The USER_DELETE_ROLES allowlist and nothing else — the matrix is not
 * consulted, so no user_permissions row can ever grant it. Who may be
 * deleted (never yourself, never the last active super admin, never the
 * nominal owner of the WhatsApp instance) is the route's business.
 */
export function canDeleteUsers(role: Role): boolean {
  return USER_DELETE_ROLES.includes(role);
}

/**
 * May `role` change the legal status of many apartments in one action
 * (PUT /api/debtors/legal-status/bulk, the debtors table's checkbox bar)? By
 * ROLE — admin and super_admin — never through the matrix: it is deliberately
 * narrower than `status_management:edit`, which a manager holds and which still
 * lets them change ONE apartment's status. The route's guard is requireAdmin()
 * (the same two roles); the dashboard page passes this predicate to the table.
 */
export function canBulkChangeLegalStatus(role: Role): boolean {
  return isElevatedRole(role);
}

/**
 * May this actor see the phone of a resident who reported a fault from the
 * owners portal? The tenants-list permission (REPORTER_PHONE_PERMISSION,
 * contacts:view) — the one that already governs owners' contact details. Used
 * by GET /api/issues/[id] (the only route that ever sends the phone) and by
 * /issues for the panel, so the two cannot drift apart.
 */
export function canSeeReporterPhone(role: Role, permissions: ModulePermission[]): boolean {
  return hasPermission(role, permissions, REPORTER_PHONE_PERMISSION.module, REPORTER_PHONE_PERMISSION.action);
}
