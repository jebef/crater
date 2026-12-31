-- Delete expired Discogs API data every 15 minutes.
create extension if not exists pg_cron;

select cron.schedule(
    'delete-expired-discogs-cache',
    '*/15 * * * *',
    $$delete from public.release_cache where fetched_at < now() - interval '5 hours'$$
);
