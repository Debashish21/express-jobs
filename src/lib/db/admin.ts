import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client with the secret key: bypasses row-level security, so it can write.
 * Server and scripts only. Never import this from a client component.
 */
export function createAdminClient(env: NodeJS.ProcessEnv = process.env): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient must never run in the browser");
  }
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example)");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
