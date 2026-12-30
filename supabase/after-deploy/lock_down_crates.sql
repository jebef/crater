-- RUN ONLY AFTER THE DISCOGS VERSION OF THE SITE IS LIVE.
-- The MusicBrainz version reads these tables directly from the browser and will
-- stop working. It sits outside migrations/ so `supabase db push` can't apply it early.
--
-- Afterwards a crate can only be opened with its key (get-crate function) and
-- only be created through create_crate().
begin;

do $$
declare p record;
begin
    for p in
        select policyname, tablename from pg_policies
        where schemaname = 'public' and tablename in ('crates', 'release_groups', 'notes')
    loop
        execute format('drop policy %I on public.%I', p.policyname, p.tablename);
    end loop;
end $$;

alter table public.crates enable row level security;
alter table public.release_groups enable row level security;
alter table public.notes enable row level security;
revoke all on public.crates, public.release_groups, public.notes from anon, authenticated;

commit;
