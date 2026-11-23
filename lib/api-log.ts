import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Logs an external API call to the api_call_log table via the database RPC function.
 * Best effort: failures are caught and logged to console without interrupting requests.
 */
export async function logApiCall(provider: string): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.rpc("log_api_call", { p_provider: provider });
  } catch (err) {
    // Telemetry is non-blocking
    console.error(`[logApiCall] Failed to record API call for ${provider}:`, err);
  }
}
