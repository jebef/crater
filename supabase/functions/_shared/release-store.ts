/**
 * Combines permanent dump text (release_facts) with temporary API data
 * (release_cache) and refreshes whatever has expired.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { ReleaseGroup } from "../../../utils/types.ts";
import { fetchImages, fetchRelease } from "./discogs.ts";

// Discogs forbids showing API data more than 6 hours old. Refreshing at 5 leaves a margin.
export const MAX_AGE_MS = 5 * 60 * 60 * 1000;
const CONCURRENCY = 4;

export type Entry = { discogs_ref: string | null; mbid: string | null; fallback: Partial<ReleaseGroup> | null };
type Facts = {
    discogs_ref: string; title: string; artists: ReleaseGroup["artists"]; year: string; type: string;
    tracks: ReleaseGroup["tracks"] | null; labels: ReleaseGroup["labels"] | null;
};
type Cached = { discogs_ref: string; data: Partial<ReleaseGroup>; fetched_at: string };

const EMPTY = {
    title: "temporarily unavailable", type: "", coverUrl: "", thumbUrl: "", artists: [],
    firstReleaseYear: "", tracks: [], labels: [], hasDetails: false,
};

const fromFacts = (f: Facts): Partial<ReleaseGroup> => ({
    title: f.title, artists: f.artists, firstReleaseYear: f.year, type: f.type,
    tracks: f.tracks ?? [], labels: f.labels ?? [], hasDetails: f.tracks !== null,
});

/** Always returns one release per entry, in order, however much of Discogs is down. */
export async function loadReleases(db: SupabaseClient, entries: Entry[]): Promise<ReleaseGroup[]> {
    const refs = [...new Set(entries.flatMap((e) => e.discogs_ref ?? []))];
    const cutoff = new Date(Date.now() - MAX_AGE_MS).toISOString();

    const [factsRes, cacheRes] = refs.length === 0 ? [{ data: [] }, { data: [] }] : await Promise.all([
        db.from("release_facts").select("*").in("discogs_ref", refs),
        db.from("release_cache").select("*").in("discogs_ref", refs).gt("fetched_at", cutoff),
    ]);
    const facts = new Map(((factsRes.data ?? []) as Facts[]).map((f) => [f.discogs_ref, f]));
    const live = new Map(((cacheRes.data ?? []) as Cached[]).map((c) => [c.discogs_ref, c.data]));

    const stale = refs.filter((ref) => !live.has(ref));
    const fresh: { discogs_ref: string; data: Partial<ReleaseGroup>; fetched_at: string }[] = [];
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
        for (let ref = stale.shift(); ref; ref = stale.shift()) {
            try {
                const fetched_at = new Date().toISOString();
                const data = facts.get(ref)?.tracks ? await fetchImages(ref) : await fetchRelease(ref);
                live.set(ref, data);
                fresh.push({ discogs_ref: ref, data, fetched_at });
            } catch (err) {
                console.error(`Could not refresh ${ref}:`, err);
            }
        }
    }));

    if (fresh.length > 0) {
        const { error } = await db.from("release_cache").upsert(fresh);
        if (error) console.error("Could not save cache:", error.message);
    }

    return entries.map((entry) => {
        const ref = entry.discogs_ref;
        const known = ref ? facts.get(ref) : undefined;
        const api = ref ? live.get(ref) : undefined;
        // Complete dump text wins over API text; partial dump text only fills in for it.
        const layers = known?.tracks ? [api, fromFacts(known)] : [known && fromFacts(known), api];
        return Object.assign({}, EMPTY, entry.fallback, ...layers, { id: ref ?? `mb:${entry.mbid}` });
    });
}
