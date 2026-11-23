import { errorResponse } from "@/lib/api";

// FR-11 - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function GET() {
  return errorResponse(501, "NOT_IMPLEMENTED", "GET /api/v1/pantry is not implemented yet.");
}

export async function POST() {
  return errorResponse(501, "NOT_IMPLEMENTED", "POST /api/v1/pantry is not implemented yet.");
}
