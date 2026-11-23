import { errorResponse } from "@/lib/api";

// FR-10 - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function PATCH() {
  return errorResponse(501, "NOT_IMPLEMENTED", "PATCH /api/v1/grocery-list/items/[id] is not implemented yet.");
}
