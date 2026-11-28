-- migrate:up
-- The email a chip holder gave in the order reaches the chips issued to them
-- (28/11/2026, Ronen). Until today the order window's save
-- (saveChipOrderWindow) issued a holder's chips without their email, so the
-- chip held none: the issue window opened from the chips tab, and the holder
-- panel, showed an empty "מייל" although the order had one. From this release
-- the save copies it; this fills the chips that exist now, from their own
-- holder line (chip_order_holders.email — the first row's is the orderer's
-- email when the public form said the details are the same; no other email is
-- invented). Only chips with no email of their own are touched.
-- Data only; no schema change. No chip event is written (the issue window's
-- own edits keep writing theirs).
update public.chips c
   set holder_email = h.email
  from public.chip_order_holders h
 where c.order_holder_id = h.id
   and c.holder_email is null
   and h.email is not null
   and btrim(h.email) <> '';

-- migrate:down
-- Nothing to undo: an email filled here cannot be told apart from one typed
-- in the issue window afterwards, and the older code reads the column as it
-- always did. Clearing it would lose data.
select 1;
