import { errorResponse } from "@/lib/api";

// FR-12 (add: export const runtime = "nodejs"; use lib/services/gmail.ts and lib/email/plan-email.ts) - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function POST() {
  return errorResponse(501, "NOT_IMPLEMENTED", "POST /api/v1/emails/send-plan is not implemented yet.");
}
