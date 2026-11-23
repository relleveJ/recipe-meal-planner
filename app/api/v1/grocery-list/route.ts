import { errorResponse } from "@/lib/api";

// FR-10 - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function GET() {
  return errorResponse(501, "NOT_IMPLEMENTED", "GET /api/v1/grocery-list is not implemented yet.");
}
