-- migrate:up
-- A short tracking link (29/11/2026, Ronen): the link sent to the resident was
-- https://<site>/chip-order/track/<43 characters> and filled the screen in
-- WhatsApp. Every order now also has a SHORT CODE — 10 characters of letters
-- and digits with no look-alikes (no 0, 1, i, l, o) — and the messages carry
-- https://<site>/t/<code>, which opens the same read-only tracking page. The
-- long links that were already sent keep working (tracking_token is untouched),
-- and the long token stays the only credential of the payment routes.
--
-- The code is made HERE, as the column's default, so every way an order row is
-- written (the public form, the reception, the extras order of the order
-- window, a row seeded by SQL) gets one with no code path to forget:
--   · 31 characters, 10 positions — 31^10 ≈ 8.2 × 10^14 codes;
--   · the randomness is gen_random_uuid()'s (the server's strong generator,
--     core since Postgres 13 — no extension): the bytes of a v4 uuid at
--     offsets 0–5 and 9–15 are all random (6–8 hold the version / variant
--     bits and are skipped);
--   · rejection sampling (a byte of 248 or more is thrown away) so every
--     character is equally likely;
--   · drawn again until no order holds it; the unique index is the backstop.
-- Additive: one function, one column. An older build keeps working on this
-- schema — it never names the column, and its inserts take the default.

create function public.chip_order_new_short_code() returns text
language plpgsql volatile
as $$
declare
  alphabet constant text := '23456789abcdefghjkmnpqrstuvwxyz';
  offsets constant int[] := array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14, 15];
  code text;
  raw bytea;
  b int;
  i int;
begin
  loop
    code := '';
    while length(code) < 10 loop
      raw := uuid_send(gen_random_uuid());
      foreach i in array offsets loop
        b := get_byte(raw, i);
        if b < 248 and length(code) < 10 then
          code := code || substr(alphabet, (b % 31) + 1, 1);
        end if;
      end loop;
    end loop;
    exit when not exists (select 1 from public.chip_orders o where o.short_code = code);
  end loop;
  return code;
end
$$;

comment on function public.chip_order_new_short_code() is
  'A new short tracking code of a chip order (/t/<code>): 10 characters of 23456789abcdefghjkmnpqrstuvwxyz, uniformly random, not held by any order. The default of chip_orders.short_code.';

alter table public.chip_orders add column short_code text;

-- The orders that exist now.
update public.chip_orders set short_code = public.chip_order_new_short_code() where short_code is null;

alter table public.chip_orders alter column short_code set default public.chip_order_new_short_code();
alter table public.chip_orders alter column short_code set not null;
alter table public.chip_orders
  add constraint chip_orders_short_code_format check (short_code ~ '^[23456789abcdefghjkmnpqrstuvwxyz]{10}$');
create unique index chip_orders_short_code_uniq on public.chip_orders (short_code);

comment on column public.chip_orders.short_code is
  'The short tracking code (29/11/2026): https://<site>/t/<short_code> opens the public tracking page, read only. 10 characters, no look-alikes, unique, made by chip_order_new_short_code() as the default. Not a payment credential — the payment routes take tracking_token only.';

-- migrate:down
-- The short links that were sent stop working (the long ones never did);
-- nothing else reads the column.
drop index public.chip_orders_short_code_uniq;
alter table public.chip_orders drop constraint chip_orders_short_code_format;
alter table public.chip_orders drop column short_code;
drop function public.chip_order_new_short_code();
