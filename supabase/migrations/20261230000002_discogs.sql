-- Additive: the MusicBrainz version of the site keeps working after this runs.

-- 1. Crate entries can point at Discogs ('master:123' or 'release:456').
--    mbid stays for existing rows so the migration can be rolled back.
--    fallback holds CC0 ListenBrainz text for older entries.
alter table public.release_groups
    alter column mbid drop not null,
    add column if not exists discogs_ref text
        check (discogs_ref ~ '^(master|release):[1-9][0-9]{0,11}$'),
    add column if not exists fallback jsonb;

alter table public.release_groups
    add constraint release_groups_has_source check (mbid is not null or discogs_ref is not null);

create index if not exists release_groups_crate_id_idx on public.release_groups (crate_id);

-- 2. Permanent text from the CC0 Discogs data dumps. Never write API data here.
create table public.release_facts (
    discogs_ref text primary key check (discogs_ref ~ '^(master|release):[1-9][0-9]{0,11}$'),
    title text not null,
    artists jsonb not null,
    year text not null default '',
    type text not null default '',
    main_release_id bigint,
    tracks jsonb,               -- null until the releases dump has been scanned
    labels jsonb,
    dump_date date not null,
    updated_at timestamptz not null default now()
);

-- 3. Temporary Discogs API data. Must not be shown once it is 6 hours old.
create table public.release_cache (
    discogs_ref text primary key check (discogs_ref ~ '^(master|release):[1-9][0-9]{0,11}$'),
    data jsonb not null,
    fetched_at timestamptz not null default now()
);
create index release_cache_fetched_at_idx on public.release_cache (fetched_at);

-- Only the edge functions and import scripts (service role) touch these.
alter table public.release_facts enable row level security;
alter table public.release_cache enable row level security;
revoke all on public.release_facts, public.release_cache from anon, authenticated;
grant select, insert, update, delete on public.release_facts, public.release_cache to service_role;

-- 4. Save a crate and its releases together, or not at all. Returns the new key.
create function public.create_crate(
    p_title text,
    p_to_name text,
    p_from_name text,
    p_description text,
    p_releases text[]
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_id public.crates.id%type;
    v_key text := gen_random_uuid()::text;
begin
    if coalesce(trim(p_title), '') = '' or coalesce(trim(p_to_name), '') = ''
        or coalesce(trim(p_from_name), '') = '' or coalesce(trim(p_description), '') = '' then
        raise exception 'All crate fields are required' using errcode = '22023';
    end if;
    if length(p_title) > 500 or length(p_to_name) > 500 or length(p_from_name) > 500
        or length(p_description) > 10000 then
        raise exception 'Crate text is too long' using errcode = '22023';
    end if;
    if coalesce(cardinality(p_releases), 0) not between 1 and 100 then
        raise exception 'A crate needs between 1 and 100 releases' using errcode = '22023';
    end if;

    insert into public.crates (key, title, to_name, from_name, description)
    values (v_key, p_title, p_to_name, p_from_name, p_description)
    returning id into v_id;

    insert into public.release_groups (crate_id, discogs_ref, index)
    select v_id, r.ref, r.position - 1
    from unnest(p_releases) with ordinality as r (ref, position);

    return v_key;
end;
$$;

revoke all on function public.create_crate(text, text, text, text, text[]) from public;
grant execute on function public.create_crate(text, text, text, text, text[]) to anon, authenticated, service_role;
