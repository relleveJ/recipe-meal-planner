import { errorResponse } from "@/lib/api";

// FR-08 - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function POST() {
  return errorResponse(501, "NOT_IMPLEMENTED", "POST /api/v1/meal-plans/items is not implemented yet.");
}
