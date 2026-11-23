import { createAdminClient } from "@/lib/supabase/admin";

// api_cache helper (SRS NFR-02: repeated searches are served from the cache).
// If Supabase is not configured yet, the cache is skipped so the app still works.
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
): Promise<T> {
  let db: ReturnType<typeof createAdminClient> | null = null;
  try {
    db = createAdminClient();
    const { data } = await db
      .from("api_cache")
      .select("payload, expires_at")
      .eq("cache_key", key)
      .maybeSingle();
    if (data && new Date(data.expires_at).getTime() > Date.now()) {
      return data.payload as T;
    }
  } catch {
    db = null;
  }

  const fresh = await load();

  if (db) {
    try {
      await db.from("api_cache").upsert({
        cache_key: key,
        payload: fresh,
        expires_at: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
      });
    } catch {
      /* caching is best effort */
    }
  }
  return fresh;
}