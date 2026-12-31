import { createClient, FunctionsHttpError, SupabaseClient } from "@supabase/supabase-js";
import type { Artist, ArtistReleasesPage, Crate, SupaCrate, ReleaseGroup } from "../../utils/types.ts";

const GENERIC_ERROR = "Could not reach the server. Please try again.";

class SupaAPI {
    client: SupabaseClient;

    constructor() {
        this.client = createClient(
            import.meta.env.VITE_SUPABASE_URL,
            import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
        );
    }

    // Throws an Error whose message is safe to show to the user
    private async invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
        const { data, error } = await this.client.functions.invoke(name, { body });
        if (!error) return data;

        console.error(`${name} failed:`, error);
        let message = GENERIC_ERROR;
        if (error instanceof FunctionsHttpError) {
            const details = await error.context.json().catch(() => null);
            if (typeof details?.error === "string") message = details.error;
        }
        throw new Error(message);
    }

    async searchArtists(query: string): Promise<Artist[]> {
        return (await this.invoke<{ results: Artist[] }>("discogs-search", { query, type: "artist" })).results;
    }

    async searchReleases(query: string): Promise<ReleaseGroup[]> {
        return (await this.invoke<{ results: ReleaseGroup[] }>("discogs-search", { query, type: "release" })).results;
    }

    async getArtistReleases(artistId: number, name: string, cursor?: string): Promise<ArtistReleasesPage> {
        return this.invoke("discogs-artist-releases", { artistId, name, cursor });
    }

    async getRelease(id: string): Promise<ReleaseGroup> {
        return (await this.invoke<{ result: ReleaseGroup }>("discogs-release", { id })).result;
    }

    async getCrate(key: string): Promise<{ crate: SupaCrate, releases: ReleaseGroup[] }> {
        return this.invoke("get-crate", { key });
    }

    // Saves the crate and its releases together, returning the new crate's key
    async newCrate(crate: Crate): Promise<string> {
        const { data, error } = await this.client.rpc("create_crate", {
            p_title: crate.title,
            p_to_name: crate.toName,
            p_from_name: crate.fromName,
            p_description: crate.description,
            p_releases: crate.releaseGroups.map(r => r.id)
        });

        if (error) {
            console.error("Error saving crate:", error.message);
            throw new Error("Could not save your crate. Please try again.");
        }
        return data;
    }
}

export const supabase = new SupaAPI();
