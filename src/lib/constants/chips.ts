// Chip label maps + enum value arrays. Client-safe (no server imports) — the
// arrays are the validation whitelists for API routes, the label maps are the
// Hebrew display vocabulary for the UI.
import type {
  ChipType,
  ChipStatus,
  ChipResidentRole,
  ChipDeactivationReason,
  ChipTab,
  AppPlatform,
  AppInviteStatus,
} from '@/lib/types/chips';

// ── Enum value arrays (validation) ─────────────────────────────────────────

export const CHIP_TYPES: readonly ChipType[] = ['physical', 'app'];

export const CHIP_STATUSES: readonly ChipStatus[] = ['active', 'inactive'];

export const CHIP_RESIDENT_ROLES: readonly ChipResidentRole[] = [
  'owner',
  'tenant',
  'operator',
  'staff',
  'other',
];

export const CHIP_DEACTIVATION_REASONS: readonly ChipDeactivationReason[] = [
  'lost',
  'stolen',
  'damaged',
  'returned',
  'moved_out',
  'unknown',
];

export const CHIP_TABS: readonly ChipTab[] = ['all', 'active', 'inactive', 'app', 'lease'];

export const APP_PLATFORMS: readonly AppPlatform[] = ['ios', 'android', 'unknown'];

export const APP_INVITE_STATUSES: readonly AppInviteStatus[] = ['pending', 'active', 'expired'];

// ── Hebrew label maps ──────────────────────────────────────────────────────

// The DB value stays 'physical' — only the Hebrew vocabulary changed to "כרטיס".
export const CHIP_TYPE_LABEL: Record<ChipType, string> = {
  physical: 'כרטיס',
  app: 'אפליקציה',
};

export const CHIP_STATUS_LABEL: Record<ChipStatus, string> = {
  active: 'פעיל',
  inactive: 'לא פעיל',
};

// "אורח" is the screen name of the stored role `other` in the whole chips
// module (Ronen, 24/11/2026): a temporary chip that the guard or the
// management issues for a guest. Display text only — the DB value, the API
// and the whitelist above stay `other`.
/** The short role words of the issue window and of the chips table — "סוג
 *  מחזיק" (בעלים / שוכר / מפעיל / אורח). The stored value of a guest stays
 *  `other`. */
export const RESIDENT_ROLE_SHORT: Record<ChipResidentRole, string> = {
  owner: 'בעלים', tenant: 'שוכר', operator: 'מפעיל', other: 'אורח', staff: 'צוות',
};

export const RESIDENT_ROLE_LABEL: Record<ChipResidentRole, string> = {
  owner: 'בעל דירה',
  tenant: 'שוכר',
  operator: 'מפעיל',
  staff: 'צוות',
  other: 'אורח',
};

export const DEACTIVATION_REASON_LABEL: Record<ChipDeactivationReason, string> = {
  lost: 'אבד',
  stolen: 'נגנב',
  damaged: 'ניזוק',
  returned: 'הוחזר',
  moved_out: 'עזב את הדירה',
  unknown: 'לא ידוע',
};

/** contacts.unit_type (071) display labels — the registry's unit taxonomy. */
export const UNIT_TYPE_LABEL: Record<string, string> = {
  apartment: 'דירה',
  storage: 'מחסן',
  parking: 'חניה',
  common: 'שטח משותף',
  staff: 'עובד',
  other: 'אחר',
};
