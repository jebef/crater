import { artistReleases } from "../_shared/discogs.ts";
import { badRequest, handler } from "../_shared/handler.ts";
import { jsonResponse } from "../_shared/json-response.ts";

Deno.serve(handler(async ({ artistId, name, cursor = "search:1" }) => {
    if (!Number.isSafeInteger(artistId) || (artistId as number) < 1) return badRequest("Invalid artist");
    if (typeof name !== "string" || !name || name.length > 300) return badRequest("Invalid artist name");
    if (typeof cursor !== "string" || !/^(search|all):[1-9]\d{0,4}$/.test(cursor)) return badRequest("Invalid page");
    return jsonResponse(await artistReleases(artistId as number, name, cursor));
}));
