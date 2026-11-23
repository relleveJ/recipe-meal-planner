import { errorResponse } from "@/lib/api";

// FR-07 - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function DELETE() {
  return errorResponse(501, "NOT_IMPLEMENTED", "DELETE /api/v1/favorites/[recipeId] is not implemented yet.");
}
