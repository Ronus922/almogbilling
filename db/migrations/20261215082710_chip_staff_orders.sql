-- migrate:up
-- Chip orders placed in the office (15/12/2026, Ronen — section B): a staff
-- member records an order that a resident ALREADY paid — in cash, or in Bllink
-- (the building's external payment service; a marking only: nothing is sent
-- to Bllink and nothing is checked with it) — and a manager issues its chips
-- later, in the order's own window. Such an order is a reception order
-- (source 'reception': no email, address or mobile is required, and who
-- recorded the payment is) that waits in `paid` for its chips, as a paid web
-- order does. `staff_order` says it was placed that way; nothing else sets it.
--
-- Additive only: one column with a constant default (no table rewrite, no
-- existing row is changed or back-filled) and the payment-method CHECK widened
-- by one value. An older build never names the column and never writes
-- 'bllink' (a code rollback leaves office orders waiting in `paid`).

alter table public.chip_orders add column staff_order boolean not null default false;

comment on column public.chip_orders.staff_order is
  'Placed in the office by staff, chips issued later (15/12/2026): a reception order paid in cash or marked paid in Bllink.';

alter table public.chip_orders drop constraint chip_orders_payment_method_check;
alter table public.chip_orders add constraint chip_orders_payment_method_check
  check (payment_method is null or payment_method = any (array['cash_transfer', 'cash', 'bank_transfer', 'card', 'bllink']));

-- An office order is a real reception order, paid in cash or in Bllink; and
-- 'bllink' is only ever the marking of such an order.
alter table public.chip_orders add constraint chip_orders_staff_order_check
  check (not staff_order or (source = 'reception' and not is_test and payment_method in ('cash', 'bllink')));
alter table public.chip_orders add constraint chip_orders_bllink_check
  check (payment_method is distinct from 'bllink' or staff_order);

-- migrate:down
-- Fails while an office order paid in Bllink exists (the old CHECK has no
-- such value): such rows are real payments and are never deleted here.
alter table public.chip_orders drop constraint chip_orders_bllink_check;
alter table public.chip_orders drop constraint chip_orders_staff_order_check;
alter table public.chip_orders drop constraint chip_orders_payment_method_check;
alter table public.chip_orders add constraint chip_orders_payment_method_check
  check (payment_method is null or payment_method = any (array['cash_transfer', 'cash', 'bank_transfer', 'card']));
alter table public.chip_orders drop column staff_order;
