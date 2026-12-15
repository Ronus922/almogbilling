import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/auth/actor';
import { canCreateChipOrder, canViewChipOrders, hasPermission } from '@/lib/permissions/check';
import { isElevatedRole } from '@/lib/permissions/constants';
import { ChipsPageClient } from '@/components/chips/ChipsPageClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function ChipsPage() {
  const actor = await getCurrentActor();
  if (!actor) redirect('/login');
  const canViewChips = hasPermission(actor.role, actor.permissions, 'chips', 'view');
  // The Orders list (15/12/2026): chips_orders_manage:view as before, or the
  // clerk's narrower chips_orders_create:view — who sees only that list.
  const canSeeOrders = canViewChipOrders(actor.role, actor.permissions);
  if (!canViewChips && !canSeeOrders) {
    redirect('/dashboard');
  }

  const canEdit = hasPermission(actor.role, actor.permissions, 'chips', 'edit');
  // Chip orders (12/11/2026) — the "הזמנות" view, admin / super admin by default.
  const canManageOrders = hasPermission(actor.role, actor.permissions, 'chips_orders_manage', 'view');
  const canEditOrders = hasPermission(actor.role, actor.permissions, 'chips_orders_manage', 'edit');
  // "הזמנה חדשה" (15/12/2026): chips_orders_manage:edit or chips_orders_create:edit.
  const canCreateOrders = canCreateChipOrder(actor.role, actor.permissions);

  const canWriteContacts = hasPermission(actor.role, actor.permissions, 'contacts', 'edit');
  // "בטל הזמנת קבלה", "זיכוי" (26/11/2026) and "הפק חשבונית שוב" — admin and
  // super admin, by ROLE (each route asks again: requireAdmin). A manager who
  // may record a payment may not undo or refund it.
  const canAdminOrders = isElevatedRole(actor.role);
  // "סגירה ידנית" of a stuck "ביטול וזיכוי" (27/11/2026) — super admin only,
  // by role (the route asks again).
  const canCloseByHand = actor.role === 'super_admin';

  return (
    <ChipsPageClient
      canViewChips={canViewChips}
      canEdit={canEdit}
      canSeeOrders={canSeeOrders}
      canManageOrders={canManageOrders}
      canEditOrders={canEditOrders}
      canCreateOrders={canCreateOrders}
      canWriteContacts={canWriteContacts}
      canAdminOrders={canAdminOrders}
      canCloseByHand={canCloseByHand}
    />
  );
}
