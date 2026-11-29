-- migrate:up
-- The lease of a chip order reaches the chips issued for it (29/11/2026,
-- Ronen — order 1042, apartment 646). A renter who orders on the public page
-- uploads the lease and gives its end date there; both are stored on the
-- order's holder line (chip_order_holders). Until today the order window's
-- save issued that holder's chips without them, so the chips had no lease and
-- no end date and the chips tab said "חסר תאריך" although the order held the
-- date. From this release the chips module copies them at issuance
-- (issueChipGroupsInTx); this fills the chips that exist now, each from its
-- own holder line — or, when that line only holds the person's paid extras
-- (extra_of_holder_id), from the person's own line.
-- A chip keeps what it already has: the end date is filled only where the chip
-- has none, and the file (its four fields, always from one row) only where the
-- chip has no file. Data only; no schema change. No chip event is written
-- (the issue window's own edits keep writing theirs).
update public.chips c
   set lease_end_date  = coalesce(c.lease_end_date, s.lease_end_date),
       lease_file_key  = case when c.lease_file_key is null then s.lease_file_key  else c.lease_file_key  end,
       lease_file_name = case when c.lease_file_key is null then s.lease_file_name else c.lease_file_name end,
       lease_file_mime = case when c.lease_file_key is null then s.lease_file_mime else c.lease_file_mime end,
       lease_file_size = case when c.lease_file_key is null then s.lease_file_size else c.lease_file_size end,
       updated_at      = now()
  from (
    select h.id as holder_id,
           coalesce(h.lease_end_date, p.lease_end_date) as lease_end_date,
           case when h.lease_file_key is not null and h.lease_file_name is not null then h.lease_file_key  else p.lease_file_key  end as lease_file_key,
           case when h.lease_file_key is not null and h.lease_file_name is not null then h.lease_file_name else p.lease_file_name end as lease_file_name,
           case when h.lease_file_key is not null and h.lease_file_name is not null then h.lease_file_mime else p.lease_file_mime end as lease_file_mime,
           case when h.lease_file_key is not null and h.lease_file_name is not null then h.lease_file_size else p.lease_file_size end as lease_file_size
      from public.chip_order_holders h
      left join public.chip_order_holders p on p.id = h.extra_of_holder_id
  ) s
 where c.order_holder_id = s.holder_id
   and (   (c.lease_end_date is null and s.lease_end_date is not null)
        or (c.lease_file_key is null and s.lease_file_key is not null and s.lease_file_name is not null));

-- migrate:down
-- Nothing to undo: a lease filled here cannot be told apart from one attached
-- in the issue window afterwards, and the older code reads the columns as it
-- always did. Clearing them would lose data.
select 1;
