-- Forte schema, migration 003: reserve names used by sample content.
-- The homepage's sample story card shows forte.work/meera (a fictional
-- person). Reserving the name stops a real user claiming it, so the sample
-- never points at someone's real profile.
--
-- Safe to run more than once: names that already exist are left as they are.

insert into ft_handles (handle, status) values
  ('meera', 'reserved')
on conflict (handle) do nothing;
