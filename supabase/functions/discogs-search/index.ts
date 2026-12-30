import { searchArtists, searchReleases } from "../_shared/discogs.ts";
import { badRequest, handler } from "../_shared/handler.ts";
import { jsonResponse } from "../_shared/json-response.ts";

Deno.serve(handler(async ({ query, type }) => {
    if (typeof query !== "string" || !query.trim() || query.length > 200) {
        return badRequest("Please enter a search of up to 200 characters");
    }
    const results = type === "artist" ? await searchArtists(query.trim()) : await searchReleases(query.trim());
    return jsonResponse({ results });
}));
