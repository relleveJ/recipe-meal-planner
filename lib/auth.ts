import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Checks the session and returns the authenticated user and supabase client.
 * Returns null when there is no valid session. Every member endpoint uses this.
 */
export async function requireUser(): Promise<{
  user: User;
  supabase: SupabaseClient;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return { user, supabase };
}
