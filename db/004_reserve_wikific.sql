-- Wikific schema, migration 004: reserve the new brand name.
-- The app was renamed from Forte to Wikific. Migration 001 reserved 'forte';
-- this reserves 'wikific' so no one can claim wikific.com/wikific.
--
-- Safe to run more than once: names that already exist are left as they are.

insert into ft_handles (handle, status) values
  ('wikific', 'reserved')
on conflict (handle) do nothing;
