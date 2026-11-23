import { createClient } from "@supabase/supabase-js";

// Service-role client: server only. Bypasses Row Level Security.
// Use it for the cache and for deleting an account (FR-04). NEVER import it in client code.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase environment variables are not set");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}