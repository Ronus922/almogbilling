-- migrate:up
-- Every failed card attempt of a chip order, with its real reason (02/12/2026,
-- Ronen, after residents' cards were refused live): until now an order kept
-- only the LAST refusal (chip_orders.card_failure_reason), overwritten by the
-- next one and by every hourly reconcile, and the office could not see it at
-- all — an order waiting for payment is in no staff list.
--
-- One row per attempt PayPlus reported (the signed callback, or our own lookup
-- of the order's payment windows — the same transaction twice is one row: the
-- unique index on its PayPlus uid), and per failure of our own server while
-- opening a payment window (source 'server', no transaction). What is kept is
-- what the office needs to answer a resident who calls: when, PayPlus's status
-- code and text, which company issued the card, whether 3-D Secure took part.
-- Nothing of the card itself (number, expiry, holder, ID) is ever written.
--
-- The rows go with their order (on delete cascade): the hourly purge of unpaid
-- orders deletes an order's attempts with it. Additive: an older build never
-- names the table.

create table public.chip_order_card_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.chip_orders(id) on delete cascade,
  source text not null check (source in ('payplus', 'server')),
  kind text not null check (kind in ('declined', 'technical')),
  status_code text check (status_code is null or length(status_code) between 1 and 20),
  reason text not null check (length(reason) between 1 and 300),
  issuer text check (issuer is null or length(issuer) between 1 and 40),
  secure3d boolean,
  transaction_uid text check (transaction_uid is null or length(transaction_uid) between 8 and 80),
  page_request_uid text check (page_request_uid is null or length(page_request_uid) between 8 and 80),
  env text not null check (env in ('sandbox', 'production')),
  attempted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

comment on table public.chip_order_card_attempts is
  'Every failed card attempt of a chip order (02/12/2026): what PayPlus reported, or our server failing to open a payment window. Shown to staff; never card data.';

create unique index chip_order_card_attempts_tx_uniq
  on public.chip_order_card_attempts (transaction_uid) where transaction_uid is not null;
create index chip_order_card_attempts_order_idx
  on public.chip_order_card_attempts (order_id, attempted_at);

-- migrate:down
drop table public.chip_order_card_attempts;
