import { errorResponse } from "@/lib/api";

// FR-11 - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function PATCH() {
  return errorResponse(501, "NOT_IMPLEMENTED", "PATCH /api/v1/pantry/[id] is not implemented yet.");
}

export async function DELETE() {
  return errorResponse(501, "NOT_IMPLEMENTED", "DELETE /api/v1/pantry/[id] is not implemented yet.");
}
