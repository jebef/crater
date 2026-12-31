-- EMERGENCY USE ONLY: undoes lock_down_crates.sql by restoring the access that was
-- live on 2026-12-30. That state had row level security off, no policies, and full
-- public access, so anyone could read, edit and delete every crate.
begin;

alter table public.crates disable row level security;
alter table public.release_groups disable row level security;
alter table public.notes disable row level security;
grant all on public.crates, public.release_groups, public.notes to anon, authenticated;

commit;
