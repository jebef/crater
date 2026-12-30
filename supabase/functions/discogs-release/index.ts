import { fetchRelease, parseRef } from "../_shared/discogs.ts";
import { badRequest, handler } from "../_shared/handler.ts";
import { jsonResponse } from "../_shared/json-response.ts";

Deno.serve(handler(async ({ id }) => {
    if (!parseRef(id)) return badRequest("Invalid release id");
    return jsonResponse({ result: await fetchRelease(id as string) });
}));
