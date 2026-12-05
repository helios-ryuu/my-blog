import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { fetchWithJwtClockSkewRetry } from "./fetch-retry";

let cached: SupabaseClient | null = null;

export function createSupabaseAdminClient(): SupabaseClient {
    if (cached) return cached;

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
    if (!url || !secretKey) {
        throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required for CMS operations");
    }

    cached = createClient(
        url,
        secretKey,
        {
            global: {
                fetch: fetchWithJwtClockSkewRetry,
            },
            auth: {
                persistSession: false,
                autoRefreshToken: false,
            },
        },
    );

    return cached;
}
