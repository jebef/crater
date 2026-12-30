/**
 * Discogs API client and conversion into the app's types.
 */
import type { Artist, ArtistReleasesPage, Label, ReleaseGroup, Track } from "../../../utils/types.ts";

const API = "https://api.discogs.com";
const USER_AGENT = "Crater/2.0 +https://crater-lite.vercel.app";
const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 2_000;
const SEARCH_LIMIT = 25;

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

export class DiscogsError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

async function discogs(path: string, retry = true): Promise<Json> {
    const key = Deno.env.get("DISCOGS_CONSUMER_KEY");
    const secret = Deno.env.get("DISCOGS_CONSUMER_SECRET");
    if (!key || !secret) throw new DiscogsError(500, "Discogs credentials are not configured");

    const res = await fetch(`${API}${path}`, {
        headers: { "User-Agent": USER_AGENT, "Authorization": `Discogs key=${key}, secret=${secret}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return res.json();

    await res.body?.cancel();
    if (retry && (res.status === 429 || res.status >= 500)) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        return discogs(path, false);
    }
    throw new DiscogsError(res.status, `Discogs returned ${res.status}`);
}

/* ---------- conversion ---------- */

/** Discogs marks same-named artists "Ride (2)" and name variations "Ride*". */
export function cleanName(name: string): string {
    return name.replace(/\s\(\d+\)$/, "").replace(/\*$/, "").trim();
}

/** The same markers inside a joined credit: "Doom* & Paul Chambers (3), ...". */
const cleanCredit = (credit: string) => credit.replace(/\s\(\d+\)(?=$|\W)/g, "").replace(/\*/g, "").trim();

export function releaseType(descriptions: string[]): string {
    const has = (...names: string[]) => names.some((n) => descriptions.includes(n));
    if (has("EP")) return "EP";
    if (has("Album", "Mini-Album", "LP")) return "Album";
    if (has("Single", "Maxi-Single")) return "Single";
    return "";
}

const year = (value: unknown) => /^[1-9]\d{3}/.exec(String(value ?? ""))?.[0] ?? "";

const toArtists = (artists: Json[] = []): Artist[] =>
    artists.map((a) => ({ id: a.id ?? 0, name: cleanName(a.anv || a.name) }));

function toLabels(labels: Json[] = []): Label[] {
    return [...new Set(labels.map((l) => cleanName(l.name)))].map((name) => ({ name }));
}

function toTracks(tracklist: Json[] = []): Track[] {
    return tracklist.flatMap((t) => {
        if (t.type_ === "heading") return [];
        if (t.type_ === "index" && t.sub_tracks?.length) return toTracks(t.sub_tracks);
        return [{ position: t.position ?? "", title: t.title ?? "", duration: t.duration ?? "" }];
    });
}

function toImages(images: Json[] = []): { coverUrl: string; thumbUrl: string } {
    const image = images.find((i) => i.type === "primary") ?? images[0];
    return { coverUrl: image?.uri ?? "", thumbUrl: image?.uri150 ?? "" };
}

/** Discogs serves a blank "spacer" picture when an entry has no image. */
const realImage = (url?: string) => (url && !url.includes("spacer.gif") ? url : "");

function fromSearch(r: Json): ReleaseGroup {
    // search titles look like "Artist - Title"
    const split = r.title.indexOf(" - ");
    const artist = split > 0 ? r.title.slice(0, split) : "";
    return {
        id: `${r.type}:${r.id}`,
        title: split > 0 ? r.title.slice(split + 3) : r.title,
        type: releaseType(r.format ?? []),
        coverUrl: realImage(r.cover_image),
        thumbUrl: realImage(r.thumb),
        artists: artist ? [{ id: 0, name: cleanCredit(artist) }] : [],
        firstReleaseYear: year(r.year),
        tracks: [],
        labels: [],
        hasDetails: false,
    };
}

/* ---------- endpoints ---------- */

export async function searchReleases(query: string): Promise<ReleaseGroup[]> {
    const search = (type: string) =>
        discogs(`/database/search?${new URLSearchParams({ q: query, type, per_page: String(SEARCH_LIMIT) })}`);

    const masters = (await search("master")).results;
    if (masters.length >= 5) return masters.map(fromSearch);

    // A release with only one pressing may have no master, so check those too.
    const releases = (await search("release")).results.filter((r: Json) => !r.master_id);
    return [...masters, ...releases].map(fromSearch);
}

export async function searchArtists(query: string): Promise<Artist[]> {
    const params = new URLSearchParams({ q: query, type: "artist", per_page: String(SEARCH_LIMIT) });
    const { results } = await discogs(`/database/search?${params}`);
    // Keep the "(2)" here: it is the only thing telling same-named artists apart.
    return results.map((r: Json) => ({ id: r.id, name: r.title, imageUrl: realImage(r.cover_image || r.thumb) }));
}

/**
 * One page of an artist's releases, plus a cursor for the next.
 *
 * Searching masters by name gives a clean discography, best known first. It can't
 * target names Discogs numbers, like "Nirvana (2)", or artists with no masters.
 * Those use the complete list by id, which is longer and sorted by year.
 */
export async function artistReleases(artistId: number, name: string, cursor: string): Promise<ArtistReleasesPage> {
    const [source, pageText] = cursor.split(":");
    const page = Number(pageText);

    if (source === "search" && !/\(\d+\)$/.test(name)) {
        const params = new URLSearchParams({ artist: name, type: "master", per_page: "100", page: String(page) });
        const data = await discogs(`/database/search?${params}`);
        const results = data.results
            .filter((r: Json) => r.title.split(" - ")[0].replace(/\*$/, "") === name)
            .filter((r: Json) => !r.format?.includes("Unofficial Release"))
            .map(fromSearch);
        if (results.length > 0 || page > 1) {
            return { results, next: page < data.pagination.pages ? `search:${page + 1}` : null };
        }
        return artistReleases(artistId, name, "all:1");
    }

    const allPage = source === "all" ? page : 1;
    const data = await discogs(`/artists/${artistId}/releases?sort=year&sort_order=asc&per_page=100&page=${allPage}`);
    const results = data.releases
        .filter((r: Json) => r.role === "Main" && !/unofficial/i.test(r.format ?? ""))
        .map((r: Json): ReleaseGroup => ({
            id: `${r.type}:${r.id}`,
            title: r.title,
            type: releaseType((r.format ?? "").split(", ")),
            coverUrl: realImage(r.thumb),
            thumbUrl: realImage(r.thumb),
            artists: r.artist ? [{ id: 0, name: cleanCredit(r.artist) }] : [],
            firstReleaseYear: year(r.year),
            tracks: [],
            labels: [],
            hasDetails: false,
        }));
    return { results, next: allPage < data.pagination.pages ? `all:${allPage + 1}` : null };
}

export function parseRef(ref: unknown): { kind: "master" | "release"; id: number } | null {
    const match = typeof ref === "string" ? /^(master|release):([1-9]\d{0,11})$/.exec(ref) : null;
    return match ? { kind: match[1] as "master" | "release", id: Number(match[2]) } : null;
}

/** Everything the app shows for one release: 1 call for a release, 2 for a master. */
export async function fetchRelease(ref: string): Promise<ReleaseGroup> {
    const parsed = parseRef(ref);
    if (!parsed) throw new DiscogsError(400, `Invalid release id: ${ref}`);

    const main = await discogs(`/${parsed.kind}s/${parsed.id}`);
    // Masters carry no labels or formats, so those come from the main pressing.
    const pressing = parsed.kind === "master" ? await discogs(`/releases/${main.main_release}`) : main;
    const images = toImages(main.images?.length ? main.images : pressing.images);

    return {
        id: ref,
        title: main.title,
        type: releaseType((pressing.formats ?? []).flatMap((f: Json) => f.descriptions ?? [])),
        ...images,
        artists: toArtists(main.artists),
        firstReleaseYear: year(main.year),
        tracks: toTracks(main.tracklist?.length ? main.tracklist : pressing.tracklist),
        labels: toLabels(pressing.labels),
        hasDetails: true,
    };
}

/** Just the pictures, for releases whose text we already hold: always 1 call. */
export async function fetchImages(ref: string): Promise<{ coverUrl: string; thumbUrl: string }> {
    const parsed = parseRef(ref);
    if (!parsed) throw new DiscogsError(400, `Invalid release id: ${ref}`);
    return toImages((await discogs(`/${parsed.kind}s/${parsed.id}`)).images);
}
