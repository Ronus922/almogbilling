-- migrate:up
-- Keep an unpaid order past the hourly purge (02/12/2026, Ronen): while every
-- MAX-issued card is refused at the PayPlus terminal, residents whose payment
-- failed are not to be lost — the office calls them. An unpaid order is purged
-- 48 hours after it was created (UNPAID_ORDER_TTL_HOURS), and not before this
-- moment when it is set. NULL = the regular rule. Set by hand, per order, for
-- the orders Ronen names; nothing in the app writes it.
--
-- Additive: an older build never names the column (it purges by created_at
-- alone — a rollback of the code drops the hold, not the column).

alter table public.chip_orders add column purge_hold_until timestamptz;

comment on column public.chip_orders.purge_hold_until is
  'An unpaid order is not purged before this moment (02/12/2026); NULL = 48 hours after created_at only.';

-- migrate:down
alter table public.chip_orders drop column purge_hold_until;
