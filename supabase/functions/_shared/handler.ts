import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { DiscogsError } from "./discogs.ts";
import { corsPreflightResponse, jsonResponse } from "./json-response.ts";

/** Supabase provides its publishable and secret keys as JSON: { "<key name>": "<key>" }. */
function projectKeys(variable: string): Record<string, string> {
    return JSON.parse(Deno.env.get(variable) ?? "{}");
}

/** Wraps an endpoint with CORS, an API key check, JSON parsing and consistent errors. */
export function handler(run: (body: Record<string, unknown>) => Promise<Response>) {
    return async (req: Request): Promise<Response> => {
        if (req.method === "OPTIONS") return corsPreflightResponse();
        // Supabase's own check (verify_jwt) only understands legacy keys, so it is off for these functions.
        const apiKey = req.headers.get("apikey");
        if (!apiKey || !Object.values(projectKeys("SUPABASE_PUBLISHABLE_KEYS")).includes(apiKey)) {
            return jsonResponse({ error: "Invalid API key" }, 401);
        }
        let body: Record<string, unknown>;
        try {
            body = await req.json();
            if (body === null || typeof body !== "object") throw new Error("not an object");
        } catch {
            return badRequest("Request body must be a JSON object");
        }
        try {
            return await run(body);
        } catch (err) {
            console.error(err);
            if (err instanceof DiscogsError && err.status === 429) {
                return jsonResponse({ error: "Discogs is busy. Please try again in a minute." }, 503);
            }
            if (err instanceof DiscogsError && err.status === 404) {
                return jsonResponse({ error: "Not found on Discogs." }, 404);
            }
            return jsonResponse({ error: "Something went wrong. Please try again." }, 502);
        }
    };
}

export const badRequest = (message: string) => jsonResponse({ error: message }, 400);

export function serviceClient(): SupabaseClient {
    const keys = projectKeys("SUPABASE_SECRET_KEYS");
    return createClient(Deno.env.get("SUPABASE_URL")!, keys.default ?? Object.values(keys)[0], {
        auth: { persistSession: false },
    });
}
