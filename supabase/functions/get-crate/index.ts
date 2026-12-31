import { badRequest, handler, serviceClient } from "../_shared/handler.ts";
import { jsonResponse } from "../_shared/json-response.ts";
import { loadReleases } from "../_shared/release-store.ts";

Deno.serve(handler(async ({ key }) => {
    if (typeof key !== "string" || !key || key.length > 100) return badRequest("Invalid crate key");

    const db = serviceClient();
    const { data: crate, error } = await db.from("crates")
        .select("id, title, to_name, from_name, description").eq("key", key).maybeSingle();
    if (error) throw error;
    if (!crate) return jsonResponse({ error: "Crate not found. Please check the URL." }, 404);

    const { data: entries, error: entriesError } = await db.from("release_groups")
        .select("discogs_ref, mbid, fallback").eq("crate_id", crate.id).order("index");
    if (entriesError) throw entriesError;

    const { title, to_name, from_name, description } = crate;
    return jsonResponse({ crate: { title, to_name, from_name, description }, releases: await loadReleases(db, entries) });
}));
