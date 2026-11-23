import { errorResponse } from "@/lib/api";

// FR-08 - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function GET() {
  return errorResponse(501, "NOT_IMPLEMENTED", "GET /api/v1/meal-plans is not implemented yet.");
}
